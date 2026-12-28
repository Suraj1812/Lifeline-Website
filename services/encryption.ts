import aesjs from 'aes-js';

/**
 * Encryption handler for PHI (Protected Health Information) data
 * Uses AES-CTR mode with PKCS7 padding and zero IV
 * DO NOT CHANGE - must match the original encryption format
 */
class EncryptionHandler {
  // Must be the same key as the backend. It comes from the project settings, never from the code.
  static secretKey: string = import.meta.env.VITE_ENCRYPTION_KEY || '';

  /**
   * Encrypt PHI text using AES-CTR with zero IV
   * @param text - Plain text to encrypt
   * @returns Base64 encoded encrypted text
   */
  static encryptPHIText(text: string): string {
    try {
      if (!text || typeof text !== 'string') {
        return '';
      }

      const key = aesjs.utils.utf8.toBytes(this.secretKey);
      const iv = new Uint8Array(16); // Zero IV
      const textBytes = aesjs.utils.utf8.toBytes(text);
      const paddedBytes = aesjs.padding.pkcs7.pad(textBytes);
      const aesCtr = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(iv));
      const encryptedBytes = aesCtr.encrypt(paddedBytes);

      // Convert to base64 using atob/btoa (browser compatible)
      let binaryString = '';
      for (let i = 0; i < encryptedBytes.length; i++) {
        binaryString += String.fromCharCode(encryptedBytes[i]);
      }
      return btoa(binaryString);
    } catch (error) {
      console.error("Encryption failed:", error);
      return '';
    }
  }

  /**
   * Decrypt PHI text that was encrypted with AES-CTR
   * @param base64Text - Base64 encoded encrypted text
   * @returns Decrypted plain text or empty string on failure
   */
  static decryptPHIText(base64Text: string): string {
    try {
      if (!base64Text || typeof base64Text !== 'string') {
        return '';
      }

      // Check if it looks like base64 encoded data (encrypted)
      // If it doesn't look encrypted, return as-is
      // Encrypted values are base64-encoded AES output — always at least 24 chars
      // (16-byte AES block → 24 base64 chars) and length is a multiple of 4
      if (!base64Text.match(/^[A-Za-z0-9+/]+=*$/) || base64Text.length < 24 || base64Text.length % 4 !== 0) {
        return base64Text;
      }

      const key = aesjs.utils.utf8.toBytes(this.secretKey);
      const iv = new Uint8Array(16); // Zero IV - matches original format

      // Decode base64 to bytes
      const binaryString = atob(base64Text);
      const encryptedBytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        encryptedBytes[i] = binaryString.charCodeAt(i);
      }

      const aesCtr = new aesjs.ModeOfOperation.ctr(key, new aesjs.Counter(iv));
      const decryptedBytes = aesCtr.decrypt(encryptedBytes);
      const unpaddedBytes = aesjs.padding.pkcs7.strip(decryptedBytes);
      return aesjs.utils.utf8.fromBytes(unpaddedBytes).trim();
    } catch (error) {
      console.error("Decryption failed:", error);
      return '';
    }
  }
}

/**
 * Decrypt user name - convenience function
 * Returns decrypted name or fallback if decryption fails
 */
export function decryptName(encryptedName: string | undefined | null, fallback: string = ''): string {
  if (!encryptedName) return fallback;
  const decrypted = EncryptionHandler.decryptPHIText(encryptedName);
  return decrypted || fallback;
}

/**
 * Decrypt email - convenience function
 */
export function decryptEmail(encryptedEmail: string | undefined | null, fallback: string = ''): string {
  if (!encryptedEmail) return fallback;
  const decrypted = EncryptionHandler.decryptPHIText(encryptedEmail);
  return decrypted || fallback;
}

/**
 * Decrypt phone - convenience function
 */
export function decryptPhone(encryptedPhone: string | undefined | null, fallback: string = ''): string {
  if (!encryptedPhone) return fallback;
  const decrypted = EncryptionHandler.decryptPHIText(encryptedPhone);
  return decrypted || fallback;
}

export { EncryptionHandler };
export default EncryptionHandler;
