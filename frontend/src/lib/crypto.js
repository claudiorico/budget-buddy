import { WORDLIST } from './bip39-wordlist.js';

// --- Helpers ---

export function bufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function base64ToBuffer(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export function encodeText(str) { return new TextEncoder().encode(str); }
export function decodeText(buffer) { return new TextDecoder().decode(buffer); }

export function generateSalt(byteLength = 32) {
  return bufferToBase64(crypto.getRandomValues(new Uint8Array(byteLength)).buffer);
}

// --- Key derivation ---

export async function deriveMasterKey(password, uid, saltBuffer) {
  const material = await crypto.subtle.importKey(
    'raw', encodeText(password + uid), { name: 'PBKDF2' }, false, ['deriveBits']
  );
  return crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBuffer, iterations: 600_000, hash: 'SHA-256' },
    material, 256
  );
}

export async function deriveRecoveryKey(mnemonic, uid, saltBuffer) {
  const material = await crypto.subtle.importKey(
    'raw', encodeText(mnemonic + uid), { name: 'PBKDF2' }, false, ['deriveBits']
  );
  return crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBuffer, iterations: 600_000, hash: 'SHA-256' },
    material, 256
  );
}

export async function deriveSubKey(masterKeyBits, info) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw', masterKeyBits, { name: 'HKDF' }, false, ['deriveBits']
  );
  return crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: encodeText(info) },
    keyMaterial, 256
  );
}

export async function deriveAuthVerifier(masterKeyBits) {
  const bits = await deriveSubKey(masterKeyBits, 'verify');
  return bufferToBase64(bits);
}

// --- DEK generation & wrapping ---

export async function generateDEK() {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  return crypto.subtle.exportKey('raw', key);
}

export async function aesEncrypt(keyBits, plaintext) {
  const key = await crypto.subtle.importKey('raw', keyBits, { name: 'AES-GCM' }, false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  const combined = new Uint8Array(12 + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), 12);
  return bufferToBase64(combined.buffer);
}

export async function aesDecrypt(keyBits, b64Ciphertext) {
  const key = await crypto.subtle.importKey('raw', keyBits, { name: 'AES-GCM' }, false, ['decrypt']);
  const combined = new Uint8Array(base64ToBuffer(b64Ciphertext));
  const iv = combined.slice(0, 12);
  const data = combined.slice(12);
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
}

export async function wrapDEK(wrapKeyBits, dekBits) {
  return aesEncrypt(wrapKeyBits, new Uint8Array(dekBits));
}

export async function unwrapDEK(wrapKeyBits, wrappedDekB64) {
  return aesDecrypt(wrapKeyBits, wrappedDekB64);
}

// --- Field encryption ---

export async function encryptField(dekBits, value) {
  return aesEncrypt(dekBits, encodeText(String(value)));
}

export async function decryptField(dekBits, b64Ciphertext) {
  const buf = await aesDecrypt(dekBits, b64Ciphertext);
  return decodeText(buf);
}

export async function encryptExpenseFields(dekBits, { description, value_usd, value_brl }) {
  const [description_enc, value_usd_enc, value_brl_enc] = await Promise.all([
    encryptField(dekBits, description),
    encryptField(dekBits, String(value_usd)),
    encryptField(dekBits, String(value_brl)),
  ]);
  return { description_enc, value_usd_enc, value_brl_enc, encrypted: true };
}

export async function decryptExpense(dekBits, expense) {
  if (!expense.encrypted) return expense;
  try {
    const [description, value_usd_str, value_brl_str] = await Promise.all([
      decryptField(dekBits, expense.description_enc),
      decryptField(dekBits, expense.value_usd_enc),
      decryptField(dekBits, expense.value_brl_enc),
    ]);
    return {
      ...expense,
      description,
      value_usd: parseFloat(value_usd_str),
      value_brl: parseFloat(value_brl_str),
    };
  } catch {
    return { ...expense, description: '[Erro de decriptação]', value_usd: 0, value_brl: 0 };
  }
}

export async function decryptExpenses(dekBits, expenses) {
  return Promise.all(expenses.map(e => decryptExpense(dekBits, e)));
}

// --- BIP-39 Mnemonic ---

export async function generateMnemonicAsync() {
  const entropy = crypto.getRandomValues(new Uint8Array(16)); // 128 bits
  const hashBuf = await crypto.subtle.digest('SHA-256', entropy);
  const checkByte = new Uint8Array(hashBuf)[0];

  // Build 132-bit value: 128 bits entropy + top 4 bits of hash as checksum
  let bits = 0n;
  for (const byte of entropy) bits = (bits << 8n) | BigInt(byte);
  bits = (bits << 4n) | BigInt(checkByte >> 4);

  const words = [];
  for (let i = 11; i >= 0; i--) {
    const index = Number((bits >> BigInt(i * 11)) & 0x7FFn);
    words.push(WORDLIST[index]);
  }
  return { mnemonic: words.join(' ') };
}

export function validateMnemonic(mnemonic) {
  const words = mnemonic.trim().toLowerCase().split(/\s+/);
  if (words.length !== 12) return 'Deve conter exatamente 12 palavras';
  for (const word of words) {
    if (!WORDLIST.includes(word)) return `"${word}" não é uma palavra BIP-39 válida`;
  }
  return null;
}
