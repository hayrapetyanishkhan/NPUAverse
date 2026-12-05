import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex')
  const derived = await scrypt(password, salt, 64)
  return `scrypt:${salt}:${derived.toString('hex')}`
}

export async function verifyPassword(password, stored) {
  const [kind, salt, value] = String(stored).split(':')
  if (kind !== 'scrypt' || !salt || !value || !/^[a-f0-9]{128}$/.test(value)) return false
  const derived = await scrypt(password, salt, 64)
  return timingSafeEqual(derived, Buffer.from(value, 'hex'))
}
