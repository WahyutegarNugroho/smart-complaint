import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkRateLimit } from '@/lib/rate-limit'

describe('checkRateLimit store eviction (M-02)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-05T10:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('enforces limits, resets after window expires, and survives high key churn without failure', async () => {
    const prefix = 'churn-test'

    for (let i = 0; i < 3; i++) {
      const res = await checkRateLimit('203.0.113.1', { keyPrefix: prefix, max: 3, windowMs: 1000 })
      expect(res.allowed).toBe(true)
    }

    const blocked = await checkRateLimit('203.0.113.1', { keyPrefix: prefix, max: 3, windowMs: 1000 })
    expect(blocked.allowed).toBe(false)

    // Advance past window to let entries expire
    vi.advanceTimersByTime(1500)

    // Simulate > 5000 unique identifiers triggering pruneRateLimitStore
    for (let i = 0; i < 5100; i++) {
      const res = await checkRateLimit(`10.0.${Math.floor(i / 255)}.${i % 255}`, {
        keyPrefix: prefix,
        max: 2,
        windowMs: 1000,
      })
      expect(res.allowed).toBe(true)
    }

    // Previously blocked IP starts clean after window expiry
    const recovered = await checkRateLimit('203.0.113.1', { keyPrefix: prefix, max: 3, windowMs: 1000 })
    expect(recovered.allowed).toBe(true)
  })
})
