import { NextRequest, NextResponse } from 'next/server'
import { extractClientIp } from '@/lib/client-ip'

// In-memory rate limit store. Note: each serverless instance has its own store.
// For truly distributed rate limiting, use Redis/Vercel KV.
const MAX_RATE_LIMIT_ENTRIES = 5000
const rateLimitStore = new Map<string, { count: number; resetAt: number }>()

function pruneRateLimitStore(now: number): void {
  for (const [entryKey, entry] of rateLimitStore.entries()) {
    if (now > entry.resetAt) {
      rateLimitStore.delete(entryKey)
    }
  }

  while (rateLimitStore.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestKey = rateLimitStore.keys().next().value
    if (oldestKey === undefined) break
    rateLimitStore.delete(oldestKey)
  }
}

// Per-key mutex to prevent race conditions within the same process
const keyLocks = new Map<string, Promise<void>>()

async function waitForTurn(key: string): Promise<() => void> {
  while (true) {
    const prev = keyLocks.get(key)
    if (!prev) break
    await prev
  }
  let release: () => void
  keyLocks.set(key, new Promise((r) => { release = r }))
  return () => { keyLocks.delete(key); release!() }
}

interface RateLimitConfig {
  windowMs: number
  max: number
  keyPrefix: string
}

const DEFAULT_CONFIG: RateLimitConfig = {
  windowMs: 60_000,
  max: 30,
  keyPrefix: 'api',
}

export type RateLimitCheckResult =
  | { allowed: true }
  | { allowed: false; retryAfter: number; limit: number; resetAt: number }

export async function checkRateLimit(
  identifier: string,
  config: Partial<RateLimitConfig> = {}
): Promise<RateLimitCheckResult> {
  const { windowMs, max, keyPrefix } = { ...DEFAULT_CONFIG, ...config }
  const key = `${keyPrefix}:${identifier}`

  const done = await waitForTurn(key)
  try {
    const now = Date.now()
    const record = rateLimitStore.get(key)

    if (!record || now > record.resetAt) {
      if (record) {
        rateLimitStore.delete(key)
      }
      if (rateLimitStore.size >= MAX_RATE_LIMIT_ENTRIES) {
        pruneRateLimitStore(now)
      }
      rateLimitStore.set(key, { count: 1, resetAt: now + windowMs })
      return { allowed: true }
    }

    if (record.count >= max) {
      return {
        allowed: false,
        retryAfter: Math.ceil((record.resetAt - now) / 1000),
        limit: max,
        resetAt: Math.ceil(record.resetAt / 1000),
      }
    }

    record.count++
    return { allowed: true }
  } finally {
    done()
  }
}

export async function rateLimit(
  request: NextRequest,
  config: Partial<RateLimitConfig> = {}
): Promise<NextResponse | null> {
  const ip = extractClientIp(request.headers)
  const result = await checkRateLimit(ip, config)

  if (!result.allowed) {
    return NextResponse.json(
      { error: 'Too Many Requests', message: 'Rate limit exceeded' },
      {
        status: 429,
        headers: {
          'Retry-After': String(result.retryAfter),
          'X-RateLimit-Limit': String(result.limit),
          'X-RateLimit-Remaining': '0',
          'X-RateLimit-Reset': String(result.resetAt),
        },
      }
    )
  }

  return null
}
