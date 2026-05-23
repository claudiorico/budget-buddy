import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { apiGet, apiPost, apiPut, apiPatch } from '../lib/api';
import {
  deriveMasterKey, deriveSubKey, deriveRecoveryKey,
  deriveAuthVerifier, generateDEK, wrapDEK, unwrapDEK,
  generateSalt, generateMnemonicAsync, base64ToBuffer, bufferToBase64
} from '../lib/crypto';

const VaultContext = createContext(null);

export const useVault = () => {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error('useVault must be used inside VaultProvider');
  return ctx;
};

export const VaultProvider = ({ children }) => {
  const { user } = useAuth();
  const [vaultStatus, setVaultStatus] = useState('loading');
  const [vaultDoc, setVaultDoc] = useState(null);
  // DEK lives only in a ref — never in state, localStorage, or sessionStorage
  const dekRef = useRef(null);
  // Version counter forces consumers to re-render when DEK changes
  const [dekVersion, setDekVersion] = useState(0);

  const lockVault = useCallback(() => {
    dekRef.current = null;
    setDekVersion(v => v + 1);
    setVaultStatus(prev => (prev === 'unlocked' ? 'locked' : prev));
  }, []);

  // Fetch vault status whenever the authenticated user changes
  useEffect(() => {
    if (!user) {
      dekRef.current = null;
      setDekVersion(v => v + 1);
      setVaultStatus('loading');
      setVaultDoc(null);
      return;
    }
    (async () => {
      setVaultStatus('loading');
      try {
        const res = await apiGet('/vault/key');
        if (res.status === 404) {
          setVaultStatus('not_setup');
        } else if (res.ok) {
          const doc = await res.json();
          setVaultDoc(doc);
          setVaultStatus('locked');
        } else {
          setVaultStatus('locked');
        }
      } catch {
        setVaultStatus('locked');
      }
    })();
  }, [user]);

  const setupVault = useCallback(async (password) => {
    const saltB64 = generateSalt(32);
    const recoverySaltB64 = generateSalt(32);
    const saltBuf = base64ToBuffer(saltB64);
    const recoverySaltBuf = base64ToBuffer(recoverySaltB64);

    const masterKeyBits = await deriveMasterKey(password, user.user_id, saltBuf);
    const encKeyBits = await deriveSubKey(masterKeyBits, 'encrypt');
    const authVerifier = await deriveAuthVerifier(masterKeyBits);
    const dek = await generateDEK();
    const wrappedDek = await wrapDEK(encKeyBits, dek);
    const { mnemonic } = await generateMnemonicAsync();
    const recoveryKeyBits = await deriveRecoveryKey(mnemonic, user.user_id, recoverySaltBuf);
    const wrappedDekRecovery = await wrapDEK(recoveryKeyBits, dek);

    const res = await apiPost('/vault/setup', {
      salt: saltB64,
      auth_verifier: authVerifier,
      wrapped_dek: wrappedDek,
      recovery_salt: recoverySaltB64,
      wrapped_dek_recovery: wrappedDekRecovery,
    });
    if (!res.ok) throw new Error('Vault setup failed');

    const doc = await res.json();
    dekRef.current = dek;
    setDekVersion(v => v + 1);
    setVaultDoc(doc);
    setVaultStatus('unlocked');
    return mnemonic;
  }, [user]);

  const unlockVault = useCallback(async (password) => {
    if (!vaultDoc) return false;
    try {
      const saltBuf = base64ToBuffer(vaultDoc.salt);
      const masterKeyBits = await deriveMasterKey(password, user.user_id, saltBuf);
      const authVerifier = await deriveAuthVerifier(masterKeyBits);
      if (authVerifier !== vaultDoc.auth_verifier) return false;
      const encKeyBits = await deriveSubKey(masterKeyBits, 'encrypt');
      const dek = await unwrapDEK(encKeyBits, vaultDoc.wrapped_dek);
      dekRef.current = dek;
      setDekVersion(v => v + 1);
      setVaultStatus('unlocked');
      return true;
    } catch {
      return false;
    }
  }, [vaultDoc, user]);

  const recoverVault = useCallback(async (mnemonic, newPassword) => {
    if (!vaultDoc) return false;
    try {
      const recoverySaltBuf = base64ToBuffer(vaultDoc.recovery_salt);
      const recoveryKeyBits = await deriveRecoveryKey(mnemonic, user.user_id, recoverySaltBuf);
      const dek = await unwrapDEK(recoveryKeyBits, vaultDoc.wrapped_dek_recovery);

      const newSaltB64 = generateSalt(32);
      const newSaltBuf = base64ToBuffer(newSaltB64);
      const newMasterKey = await deriveMasterKey(newPassword, user.user_id, newSaltBuf);
      const newEncKey = await deriveSubKey(newMasterKey, 'encrypt');
      const newAuthVerifier = await deriveAuthVerifier(newMasterKey);
      const newWrappedDek = await wrapDEK(newEncKey, dek);

      const res = await apiPut('/vault/recover', {
        new_salt: newSaltB64,
        new_auth_verifier: newAuthVerifier,
        new_wrapped_dek: newWrappedDek,
      });
      if (!res.ok) return false;

      const doc = await res.json();
      dekRef.current = dek;
      setDekVersion(v => v + 1);
      setVaultDoc(doc);
      setVaultStatus('unlocked');
      return true;
    } catch {
      return false;
    }
  }, [vaultDoc, user]);

  const regenerateRecoveryKey = useCallback(async (password) => {
    if (!vaultDoc || !user) return null;
    // Re-derive masterKey to unwrap DEK — confirms password is correct
    const saltBuf = base64ToBuffer(vaultDoc.salt);
    const masterKeyBits = await deriveMasterKey(password, user.user_id, saltBuf);
    const authVerifier = await deriveAuthVerifier(masterKeyBits);
    if (authVerifier !== vaultDoc.auth_verifier) return null;
    const encKeyBits = await deriveSubKey(masterKeyBits, 'encrypt');
    const dek = await unwrapDEK(encKeyBits, vaultDoc.wrapped_dek);

    // Generate new mnemonic and wrap DEK with it
    const { mnemonic } = await generateMnemonicAsync();
    const newRecoverySaltB64 = generateSalt(32);
    const newRecoverySaltBuf = base64ToBuffer(newRecoverySaltB64);
    const newRecoveryKeyBits = await deriveRecoveryKey(mnemonic, user.user_id, newRecoverySaltBuf);
    const newWrappedDekRecovery = await wrapDEK(newRecoveryKeyBits, dek);

    const res = await apiPut('/vault/recovery-key', {
      new_recovery_salt: newRecoverySaltB64,
      new_wrapped_dek_recovery: newWrappedDekRecovery,
    });
    if (!res.ok) return null;
    const doc = await res.json();
    setVaultDoc(doc);
    return mnemonic;
  }, [vaultDoc, user]);

  const markMigrationDone = useCallback(async () => {
    await apiPatch('/vault/migration-done');
    setVaultDoc(prev => prev ? { ...prev, migration_done: true } : prev);
  }, []);

  return (
    <VaultContext.Provider value={{
      vaultStatus,
      vaultDoc,
      // dekVersion dependency forces re-render when DEK changes
      dek: dekRef.current,
      dekVersion,
      setupVault,
      unlockVault,
      lockVault,
      recoverVault,
      regenerateRecoveryKey,
      markMigrationDone,
    }}>
      {children}
    </VaultContext.Provider>
  );
};
