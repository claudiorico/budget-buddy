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

// --- Income (mesmo formato do Android: source_enc / value_brl_enc) ---

export async function encryptIncomeFields(dekBits, { source, value_brl }) {
  const [source_enc, value_brl_enc] = await Promise.all([
    encryptField(dekBits, source),
    encryptField(dekBits, String(value_brl)),
  ]);
  return { source_enc, value_brl_enc, encrypted: true };
}

export async function decryptIncome(dekBits, income) {
  if (!income.encrypted) return income;
  try {
    const [source, value_brl_str] = await Promise.all([
      decryptField(dekBits, income.source_enc),
      decryptField(dekBits, income.value_brl_enc),
    ]);
    return { ...income, source, value_brl: parseFloat(value_brl_str) || 0 };
  } catch {
    return { ...income, source: '[Erro de decriptação]', value_brl: 0 };
  }
}

export async function decryptIncomes(dekBits, incomes) {
  return Promise.all(incomes.map(i => decryptIncome(dekBits, i)));
}

// --- BIP-39 Mnemonic (identical implementation to Android lib/crypto.ts) ---

function bytesToBits(bytes) {
  return Array.from(bytes, byte => byte.toString(2).padStart(8, '0')).join('');
}

async function entropyToMnemonic(entropy) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', entropy));
  const entropyBits = bytesToBits(entropy);
  const checksumLength = (entropy.length * 8) / 32;
  const checksumBits = bytesToBits(hash).slice(0, checksumLength);
  const bits = entropyBits + checksumBits;
  const words = [];
  for (let i = 0; i < bits.length; i += 11) {
    words.push(WORDLIST[parseInt(bits.slice(i, i + 11), 2)]);
  }
  return words.join(' ');
}

export async function generateMnemonicAsync() {
  const entropy = crypto.getRandomValues(new Uint8Array(16));
  const mnemonic = await entropyToMnemonic(entropy);
  return { mnemonic };
}

export async function validateMnemonic(mnemonic) {
  const words = mnemonic.trim().toLowerCase().split(/\s+/);
  if (words.length !== 12) return 'Deve conter exatamente 12 palavras';
  const bits = words.map(word => {
    const index = WORDLIST.indexOf(word);
    if (index === -1) return null;
    return index.toString(2).padStart(11, '0');
  });
  if (bits.some(b => b === null)) return 'Contém palavra(s) BIP-39 inválida(s)';
  const joinedBits = bits.join('');
  const entropyBits = joinedBits.slice(0, 128);
  const checksumBits = joinedBits.slice(128);
  const entropy = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    entropy[i] = parseInt(entropyBits.slice(i * 8, i * 8 + 8), 2);
  }
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', entropy));
  const expectedChecksum = bytesToBits(hash).slice(0, 4);
  if (checksumBits !== expectedChecksum) return 'Checksum BIP-39 inválido';
  return null;
}
