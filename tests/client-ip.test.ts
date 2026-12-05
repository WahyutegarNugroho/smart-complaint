import { afterEach, describe, expect, it } from 'vitest'
import { extractClientIp } from '@/lib/client-ip'

function createHeaders(values: Record<string, string | undefined>) {
  const normalized = new Map<string, string>()
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined) {
      normalized.set(key.toLowerCase(), value)
    }
  }

  return {
    get: (name: string) => normalized.get(name.toLowerCase()) ?? null,
  }
}

describe('extractClientIp (H-01 spoofing mitigation)', () => {
  const originalTrustedHops = process.env.TRUSTED_PROXY_HOPS

  afterEach(() => {
    if (originalTrustedHops === undefined) {
      delete process.env.TRUSTED_PROXY_HOPS
    } else {
      process.env.TRUSTED_PROXY_HOPS = originalTrustedHops
    }
  })

  it('prefers trusted infrastructure edge headers over x-forwarded-for and x-real-ip', () => {
    const headers = createHeaders({
      'x-vercel-forwarded-for': '198.51.100.10',
      'cf-connecting-ip': '198.51.100.20',
      'x-forwarded-for': '1.2.3.4, 203.0.113.50',
      'x-real-ip': '203.0.113.99',
    })

    expect(extractClientIp(headers)).toBe('198.51.100.10')
  })

  it('takes the rightmost proxy-appended IP in x-forwarded-for, ignoring spoofed leftmost entries', () => {
    const headers = createHeaders({
      'x-forwarded-for': '127.0.0.1, 8.8.8.8, 203.0.113.42',
      'x-real-ip': '127.0.0.1',
    })

    expect(extractClientIp(headers)).toBe('203.0.113.42')
  })

  it('respects TRUSTED_PROXY_HOPS when multiple internal proxies append hops', () => {
    process.env.TRUSTED_PROXY_HOPS = '2'
    const headers = createHeaders({
      'x-forwarded-for': '1.1.1.1, 203.0.113.77, 10.0.0.5',
    })

    expect(extractClientIp(headers)).toBe('203.0.113.77')
  })

  it('normalizes IPv4:port and bracketed [IPv6]:port values', () => {
    expect(
      extractClientIp(createHeaders({ 'x-real-ip': '192.0.2.15:54321' }))
    ).toBe('192.0.2.15')

    expect(
      extractClientIp(createHeaders({ 'cf-connecting-ip': '[2001:db8::1]:443' }))
    ).toBe('2001:db8::1')
  })

  it('rejects malformed or oversized IP headers and falls back to unknown', () => {
    const headers = createHeaders({
      'x-forwarded-for': 'not an ip; drop table',
      'x-real-ip': 'a'.repeat(120),
    })

    expect(extractClientIp(headers)).toBe('unknown')
  })
})
