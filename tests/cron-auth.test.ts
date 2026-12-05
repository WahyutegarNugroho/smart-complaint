import { describe, expect, it } from 'vitest'
import { verifyBearerSecret } from '@/lib/cron-auth'

describe('verifyBearerSecret (M-05 timingSafeEqual)', () => {
  it('returns true when Authorization header matches Bearer secret', () => {
    expect(verifyBearerSecret('Bearer super-secret-token', 'super-secret-token')).toBe(true)
  })

  it('returns false on wrong token of identical length', () => {
    expect(verifyBearerSecret('Bearer super-secret-tokex', 'super-secret-token')).toBe(false)
  })

  it('returns false on wrong token length or scheme', () => {
    expect(verifyBearerSecret('Basic super-secret-token', 'super-secret-token')).toBe(false)
    expect(verifyBearerSecret('Bearer short', 'super-secret-token')).toBe(false)
  })

  it('returns false when header or secret is missing', () => {
    expect(verifyBearerSecret(null, 'super-secret-token')).toBe(false)
    expect(verifyBearerSecret('Bearer anything', undefined)).toBe(false)
    expect(verifyBearerSecret('Bearer ', '')).toBe(false)
  })
})
