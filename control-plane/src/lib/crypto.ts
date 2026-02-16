/**
 * Vaultbrix Migration Encryption Utility
 * =======================================
 * AES-256-GCM encryption for sensitive data like database connection strings.
 */

import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // GCM recommended IV length
const AUTH_TAG_LENGTH = 16;

/**
 * Get encryption key from environment variable.
 * Key must be 32 bytes (64 hex characters).
 */
function getEncryptionKey(): Buffer {
  const keyHex = process.env.MIGRATION_ENCRYPTION_KEY;

  if (!keyHex) {
    throw new Error(
      'MIGRATION_ENCRYPTION_KEY environment variable is required. ' +
      'Generate with: openssl rand -hex 32'
    );
  }

  if (keyHex.length !== 64) {
    throw new Error(
      'MIGRATION_ENCRYPTION_KEY must be 32 bytes (64 hex characters). ' +
      'Generate with: openssl rand -hex 32'
    );
  }

  return Buffer.from(keyHex, 'hex');
}

export const migrationCrypto = {
  /**
   * Encrypt a plaintext string using AES-256-GCM.
   * @param plaintext - The string to encrypt
   * @returns Base64-encoded string containing: IV (12 bytes) + ciphertext + authTag (16 bytes)
   */
  encrypt(plaintext: string): string {
    const key = getEncryptionKey();
    const iv = randomBytes(IV_LENGTH);

    const cipher = createCipheriv(ALGORITHM, key, iv);

    let encrypted = cipher.update(plaintext, 'utf8');
    encrypted = Buffer.concat([encrypted, cipher.final()]);

    const authTag = cipher.getAuthTag();

    // Combine: IV + ciphertext + authTag
    const combined = Buffer.concat([iv, encrypted, authTag]);

    return combined.toString('base64');
  },

  /**
   * Decrypt an encrypted string using AES-256-GCM.
   * @param encrypted - Base64-encoded string from encrypt()
   * @returns Decrypted plaintext string
   * @throws Error if decryption fails (wrong key, corrupted data, tampered)
   */
  decrypt(encrypted: string): string {
    const key = getEncryptionKey();
    const combined = Buffer.from(encrypted, 'base64');

    if (combined.length < IV_LENGTH + AUTH_TAG_LENGTH + 1) {
      throw new Error('Invalid encrypted data: too short');
    }

    // Extract: IV + ciphertext + authTag
    const iv = combined.subarray(0, IV_LENGTH);
    const authTag = combined.subarray(combined.length - AUTH_TAG_LENGTH);
    const ciphertext = combined.subarray(IV_LENGTH, combined.length - AUTH_TAG_LENGTH);

    const decipher = createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    try {
      let decrypted = decipher.update(ciphertext);
      decrypted = Buffer.concat([decrypted, decipher.final()]);
      return decrypted.toString('utf8');
    } catch (error) {
      throw new Error(
        'Decryption failed: data may be corrupted, tampered with, or encrypted with a different key'
      );
    }
  },

  /**
   * Check if encryption key is configured.
   * Useful for startup validation.
   */
  isConfigured(): boolean {
    try {
      getEncryptionKey();
      return true;
    } catch {
      return false;
    }
  },
};
