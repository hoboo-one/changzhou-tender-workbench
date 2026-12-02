import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

/** 生成 `scrypt$salt$hex` 格式的密码哈希 */
export async function hashPassword(plain: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH).toString('hex');
  const derived = await scrypt(plain, salt, KEY_LENGTH);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

/** 校验密码，格式不符或长度不匹配一律视为不通过 */
export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, hex] = parts;
  const expected = Buffer.from(hex, 'hex');
  if (expected.length !== KEY_LENGTH) {
    return false;
  }
  const actual = await scrypt(plain, salt, KEY_LENGTH);
  return timingSafeEqual(expected, actual);
}
