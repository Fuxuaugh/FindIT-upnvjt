import crypto from "node:crypto";

const HASH_PREFIX = "sha256";

/**
 * Menormalkan teks jawaban verifikasi agar perbedaan huruf besar/kecil
 * atau spasi berlebih tidak menyebabkan gagal cocok palsu.
 */
export function normalizeSecretAnswer(plain: string): string {
  return plain.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Menghasilkan hash SHA-256 tersalt untuk `jawaban_rahasia_hash`.
 * Format: `sha256$<saltHex>$<digestHex>`
 */
export function hashSecretAnswer(plain: string, fixedSalt?: string): string {
  const normalized = normalizeSecretAnswer(plain);
  const salt = fixedSalt ?? crypto.randomBytes(16).toString("hex");
  const digest = crypto
    .createHash("sha256")
    .update(`${salt}:${normalized}`)
    .digest("hex");
  return `${HASH_PREFIX}$${salt}$${digest}`;
}

/**
 * Membandingkan jawaban pengklaim dengan hash yang tersimpan di server
 * secara constant-time (tidak pernah mengekspos hash ke klien).
 */
export function verifySecretAnswer(plain: string, storedHash: string): boolean {
  if (!plain || !storedHash) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== HASH_PREFIX) {
    return false;
  }
  const [, salt, expectedDigest] = parts;
  const actualDigest = crypto
    .createHash("sha256")
    .update(`${salt}:${normalizeSecretAnswer(plain)}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedDigest, "hex");
  const actualBuf = Buffer.from(actualDigest, "hex");
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
