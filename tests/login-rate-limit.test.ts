import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface StoredAttempt {
  id: string
  ip: string
  count: number
  resetAt: Date
  updatedAt: Date
}

const store = new Map<string, StoredAttempt>()

const mockTx = {
  loginAttempt: {
    findUnique: vi.fn(async ({ where }: { where: { ip: string } }) => {
      return store.get(where.ip) ?? null
    }),
    create: vi.fn(async ({ data }: { data: { ip: string; count: number; resetAt: Date } }) => {
      const record: StoredAttempt = {
        id: `row-${data.ip}`,
        ip: data.ip,
        count: data.count,
        resetAt: data.resetAt,
        updatedAt: new Date(),
      }
      store.set(data.ip, record)
      return record
    }),
    update: vi.fn(async ({ where, data }: { where: { ip: string }; data: { count: number; resetAt: Date } }) => {
      const existing = store.get(where.ip)
      if (!existing) throw new Error('Not found')
      const updated: StoredAttempt = {
        ...existing,
        count: data.count,
        resetAt: data.resetAt,
        updatedAt: new Date(),
      }
      store.set(where.ip, updated)
      return updated
    }),
  },
}

vi.mock('@/lib/prisma', () => ({
  default: {
    loginAttempt: {
      findMany: vi.fn(async ({ where }: { where: { ip: { in: string[] } } }) => {
        return where.ip.in
          .map((key) => store.get(key))
          .filter((row): row is StoredAttempt => row !== undefined)
      }),
      deleteMany: vi.fn(async ({ where }: { where: { ip: { in: string[] } } }) => {
        let count = 0
        for (const key of where.ip.in) {
          if (store.delete(key)) count++
        }
        return { count }
      }),
    },
    $transaction: vi.fn(async (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx)),
  },
}))

import {
  checkLoginAttempt,
  recordFailedAttempt,
  resetLoginAttempts,
} from '@/lib/login-rate-limit'

describe('login-rate-limit security (H-01 & H-02)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-05T10:00:00Z'))
    store.clear()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('H-02: resets failure counter back to 1 after lockout window expires instead of permanently locking on 1 attempt', async () => {
    const ip = '203.0.113.10'
    const email = 'warga@example.com'

    for (let i = 0; i < 4; i++) {
      const res = await recordFailedAttempt(ip, email)
      expect(res.locked).toBe(false)
      expect(res.remainingAttempts).toBe(4 - i)
    }

    const fifth = await recordFailedAttempt(ip, email)
    expect(fifth.locked).toBe(true)
    expect(fifth.remainingSeconds).toBe(60)

    // Advance past 60s lockout window
    vi.advanceTimersByTime(61_000)

    const statusAfterExpiry = await checkLoginAttempt(ip, email)
    expect(statusAfterExpiry.locked).toBe(false)
    expect(statusAfterExpiry.remainingAttempts).toBe(5)

    // One failure after expiry must start a fresh window (count=1, remaining=4), NOT lock immediately
    const postExpiryFail = await recordFailedAttempt(ip, email)
    expect(postExpiryFail.locked).toBe(false)
    expect(postExpiryFail.remainingAttempts).toBe(4)
  })

  it('H-01: enforces per-account lockout via hashed email key even when attacker rotates IP addresses', async () => {
    const targetEmail = 'Admin@Desa.go.id'

    for (let i = 1; i <= 5; i++) {
      const rotatedIp = `198.51.100.${i}`
      const res = await recordFailedAttempt(rotatedIp, targetEmail)
      if (i < 5) {
        expect(res.locked).toBe(false)
      } else {
        expect(res.locked).toBe(true)
      }
    }

    // Stored keys never contain plaintext email
    const storedKeys = Array.from(store.keys())
    expect(storedKeys.some((k) => k.startsWith('acct:'))).toBe(true)
    expect(storedKeys.some((k) => k.toLowerCase().includes('admin@desa.go.id'))).toBe(false)

    // A brand-new IP trying the same email is immediately blocked
    const checkFromNewIp = await checkLoginAttempt('192.0.2.250', 'admin@desa.go.id')
    expect(checkFromNewIp.locked).toBe(true)
    expect(checkFromNewIp.remainingAttempts).toBe(0)
  })

  it('supports IP-only checkLoginAttempt for /api/login-status and clears both keys on resetLoginAttempts', async () => {
    await recordFailedAttempt('203.0.113.5', 'user@example.com')

    const ipOnlyCheck = await checkLoginAttempt('203.0.113.5')
    expect(ipOnlyCheck.locked).toBe(false)
    expect(ipOnlyCheck.remainingAttempts).toBe(4)

    await resetLoginAttempts('203.0.113.5', 'user@example.com')
    const afterReset = await checkLoginAttempt('203.0.113.5', 'user@example.com')
    expect(afterReset.locked).toBe(false)
    expect(afterReset.remainingAttempts).toBe(5)
    expect(store.size).toBe(0)
  })
})
