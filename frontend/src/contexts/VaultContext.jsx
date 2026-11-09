import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';
import * as drive from '../lib/drive';
import {
  deriveMasterKey, deriveSubKey, deriveRecoveryKey,
  deriveAuthVerifier, generateDEK, wrapDEK, unwrapDEK,
  generateSalt, generateMnemonicAsync, base64ToBuffer,
  validateMnemonic,
} from '../lib/crypto';

const VaultContext = createContext(null);

export const useVault = () => {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error('useVault must be inside VaultProvider');
  return ctx;
};

export const VaultProvider = ({ children }) => {
  const { user, getAccessToken } = useAuth();
  const [status, setStatus] = useState('loading');
  const [vaultDoc, setVaultDoc] = useState(null);
  // DEK lives only in a ref — never in state, localStorage, or sessionStorage
  const dekRef = useRef(null);
  const [dekVersion, setDekVersion] = useState(0);

  const bumpDek = () => setDekVersion(v => v + 1);

  const lockVault = useCallback(() => {
    dekRef.current = null;
    bumpDek();
    setStatus(prev => (prev === 'unlocked' ? 'locked' : prev));
  }, []);

  // On user change: check Drive for vault.json
  useEffect(() => {
    if (!user) {
      dekRef.current = null;
      bumpDek();
      setStatus('loading');
      setVaultDoc(null);
      return;
    }
    (async () => {
      setStatus('loading');
      try {
        const token = await getAccessToken();
        try { await drive.syncFileIds(token); } catch { /* ignore */ }
        const doc = await drive.readFile(token, 'vault.json');
        if (doc) {
          setVaultDoc(doc);
          setStatus('locked');
        } else {
          setStatus('setup_needed');
        }
      } catch {
        setStatus(vaultDoc ? 'locked' : 'setup_needed');
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const setupVault = useCallback(async (password) => {
    if (!user) throw new Error('Not authenticated');

    const token = await getAccessToken();
    const existingVault = await drive.readFile(token, 'vault.json');
    if (existingVault) {
      const error = new Error('Já existe um cofre para esta conta.');
      error.code = 'VAULT_ALREADY_EXISTS';
      throw error;
    }
    if (await drive.hasExpenseFiles(token)) {
      const error = new Error('Já existem gastos, mas o cofre não foi localizado.');
      error.code = 'EXPENSE_DATA_WITHOUT_VAULT';
      throw error;
    }

    const saltB64 = generateSalt(32);
    const recoverySaltB64 = generateSalt(32);
    const saltBuf = base64ToBuffer(saltB64);
    const recoverySaltBuf = base64ToBuffer(recoverySaltB64);

    const masterKeyBits = await deriveMasterKey(password, user.id, saltBuf);
    const encKeyBits = await deriveSubKey(masterKeyBits, 'encrypt');
    const authVerifier = await deriveAuthVerifier(masterKeyBits);
    const dek = await generateDEK();
    const wrappedDek = await wrapDEK(encKeyBits, dek);
    const { mnemonic } = await generateMnemonicAsync();
    const recoveryKeyBits = await deriveRecoveryKey(mnemonic, user.id, recoverySaltBuf);
    const wrappedDekRecovery = await wrapDEK(recoveryKeyBits, dek);

    const doc = {
      salt: saltB64,
      auth_verifier: authVerifier,
      wrapped_dek: wrappedDek,
      recovery_salt: recoverySaltB64,
      wrapped_dek_recovery: wrappedDekRecovery,
      created_at: new Date().toISOString(),
    };

    await drive.writeFile(token, 'vault.json', doc);

    dekRef.current = dek;
    bumpDek();
    setVaultDoc(doc);
    setStatus('unlocked');
    return mnemonic;
  }, [user, getAccessToken]);

  const unlockVault = useCallback(async (password) => {
    if (!vaultDoc || !user) return false;
    try {
      const saltBuf = base64ToBuffer(vaultDoc.salt);
      const masterKeyBits = await deriveMasterKey(password, user.id, saltBuf);
      const authVerifier = await deriveAuthVerifier(masterKeyBits);
      if (authVerifier !== vaultDoc.auth_verifier) return false;
      const encKeyBits = await deriveSubKey(masterKeyBits, 'encrypt');
      const dek = await unwrapDEK(encKeyBits, vaultDoc.wrapped_dek);
      dekRef.current = dek;
      bumpDek();
      setStatus('unlocked');
      return true;
    } catch {
      return false;
    }
  }, [vaultDoc, user]);

  const recoverVault = useCallback(async (mnemonic, newPassword) => {
    if (!vaultDoc || !user) return false;
    try {
      const normalized = mnemonic.trim().toLowerCase().replace(/\s+/g, ' ');
      if (await validateMnemonic(normalized)) return false;

      const recoverySaltBuf = base64ToBuffer(vaultDoc.recovery_salt);
      const recoveryKeyBits = await deriveRecoveryKey(normalized, user.id, recoverySaltBuf);
      const dek = await unwrapDEK(recoveryKeyBits, vaultDoc.wrapped_dek_recovery);

      const newSaltB64 = generateSalt(32);
      const newSaltBuf = base64ToBuffer(newSaltB64);
      const newMasterKey = await deriveMasterKey(newPassword, user.id, newSaltBuf);
      const newEncKey = await deriveSubKey(newMasterKey, 'encrypt');
      const newAuthVerifier = await deriveAuthVerifier(newMasterKey);
      const newWrappedDek = await wrapDEK(newEncKey, dek);

      const updatedDoc = {
        ...vaultDoc,
        salt: newSaltB64,
        auth_verifier: newAuthVerifier,
        wrapped_dek: newWrappedDek,
      };

      const token = await getAccessToken();
      await drive.writeFile(token, 'vault.json', updatedDoc);

      dekRef.current = dek;
      bumpDek();
      setVaultDoc(updatedDoc);
      setStatus('unlocked');
      return true;
    } catch {
      return false;
    }
  }, [vaultDoc, user, getAccessToken]);

  const regenerateRecoveryKey = useCallback(async (password) => {
    if (!vaultDoc || !user) return null;
    try {
      const saltBuf = base64ToBuffer(vaultDoc.salt);
      const masterKeyBits = await deriveMasterKey(password, user.id, saltBuf);
      const authVerifier = await deriveAuthVerifier(masterKeyBits);
      if (authVerifier !== vaultDoc.auth_verifier) return null;

      const encKeyBits = await deriveSubKey(masterKeyBits, 'encrypt');
      const dek = await unwrapDEK(encKeyBits, vaultDoc.wrapped_dek);

      const { mnemonic } = await generateMnemonicAsync();
      const newRecoverySaltB64 = generateSalt(32);
      const newRecoverySaltBuf = base64ToBuffer(newRecoverySaltB64);
      const newRecoveryKeyBits = await deriveRecoveryKey(mnemonic, user.id, newRecoverySaltBuf);
      const newWrappedDekRecovery = await wrapDEK(newRecoveryKeyBits, dek);

      const updatedDoc = {
        ...vaultDoc,
        recovery_salt: newRecoverySaltB64,
        wrapped_dek_recovery: newWrappedDekRecovery,
      };

      const token = await getAccessToken();
      await drive.writeFile(token, 'vault.json', updatedDoc);
      setVaultDoc(updatedDoc);
      return mnemonic;
    } catch {
      return null;
    }
  }, [vaultDoc, user, getAccessToken]);

  return (
    <VaultContext.Provider value={{
      status,
      // Legacy alias so App.js and pages that still read vaultStatus keep working
      vaultStatus: status,
      vaultDoc,
      dek: dekRef.current,
      dekVersion,
      setupVault,
      unlockVault,
      lockVault,
      recoverVault,
      regenerateRecoveryKey,
    }}>
      {children}
    </VaultContext.Provider>
  );
};
