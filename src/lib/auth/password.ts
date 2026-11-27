import bcrypt from 'bcryptjs';

const BCRYPT_COST = 10;

/**
 * Hashes a plain-text password with bcrypt (cost 10).
 */
export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, BCRYPT_COST);
}

/**
 * Compares a plain-text password against a bcrypt hash.
 */
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

