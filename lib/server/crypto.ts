import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString('base64url')
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function tokensMatch(token: string, hash: string) {
  const left = Buffer.from(hashToken(token), 'hex')
  const right = Buffer.from(hash, 'hex')
  return left.length === right.length && timingSafeEqual(left, right)
}

function encryptionKey() {
  const value = process.env.DAYMARK_TOKEN_ENCRYPTION_KEY
  if (!value || value.length < 64) throw new Error('DAYMARK_TOKEN_ENCRYPTION_KEY is not configured.')
  return Buffer.from(value.slice(0, 64), 'hex')
}

export function encryptSecret(plain: string) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv)
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`
}

export function decryptSecret(payload: string) {
  const [iv, tag, data] = payload.split('.')
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(iv, 'base64url'))
  decipher.setAuthTag(Buffer.from(tag, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8')
}

export function fingerprint(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}
