import { timingSafeEqual } from 'node:crypto'

/**
 * Verifies a `Bearer <secret>` Authorization header using constant-time byte comparison.
 */
export function verifyBearerSecret(
  authHeader: string | null,
  expectedSecret: string | undefined
): boolean {
  if (!authHeader || !expectedSecret) return false

  const expectedHeader = `Bearer ${expectedSecret}`
  const actualBuf = Buffer.from(authHeader, 'utf8')
  const expectedBuf = Buffer.from(expectedHeader, 'utf8')

  if (actualBuf.length !== expectedBuf.length) return false
  return timingSafeEqual(actualBuf, expectedBuf)
}
