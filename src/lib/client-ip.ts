const MAX_IP_LENGTH = 64

/**
 * Normalizes and validates an IP token extracted from proxy headers.
 * Strips optional IPv6 brackets and IPv4 `:port` suffixes while rejecting
 * malformed or excessively long header values.
 */
function sanitizeIpCandidate(raw: string | null | undefined): string | null {
  if (!raw) return null
  let value = raw.trim()
  if (!value || value.length > MAX_IP_LENGTH) return null

  // Handle bracketed IPv6 with optional port: [2001:db8::1]:443
  if (value.startsWith('[')) {
    const closeIdx = value.indexOf(']')
    if (closeIdx <= 1) return null
    value = value.slice(1, closeIdx)
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d{1,5}$/.test(value)) {
    // Strip port from IPv4:port tokens while keeping plain IPv6 colons intact
    value = value.slice(0, value.lastIndexOf(':'))
  }

  if (!/^[0-9a-fA-F:.]{2,64}$/.test(value)) return null
  return value
}

function resolveTrustedHops(totalHops: number): number {
  const rawHops = process.env.TRUSTED_PROXY_HOPS
  const parsed = rawHops ? Number.parseInt(rawHops, 10) : 1
  if (!Number.isFinite(parsed) || parsed < 1) return 1
  return Math.min(parsed, totalHops)
}

function extractRightmostHop(headerValue: string | null, hopsFromRight?: number): string | null {
  if (!headerValue) return null
  const candidates = headerValue
    .split(',')
    .map((part) => sanitizeIpCandidate(part))
    .filter((ip): ip is string => ip !== null)

  if (candidates.length === 0) return null
  const hops = hopsFromRight ?? resolveTrustedHops(candidates.length)
  const index = Math.max(0, candidates.length - hops)
  return candidates[index]
}

/**
 * Extracts the client IP address using infrastructure/edge headers first,
 * then the rightmost proxy-appended hop of `x-forwarded-for` (ignoring
 * client-spoofed leftmost entries), then `x-real-ip`.
 */
export function extractClientIp(headerGetter: Pick<Headers, 'get'>): string {
  const edgeHeaders = ['x-vercel-forwarded-for', 'cf-connecting-ip', 'fly-client-ip']
  for (const headerName of edgeHeaders) {
    const ip = extractRightmostHop(headerGetter.get(headerName), 1)
    if (ip) return ip
  }

  const forwardedIp = extractRightmostHop(headerGetter.get('x-forwarded-for'))
  if (forwardedIp) return forwardedIp

  const realIp = sanitizeIpCandidate(headerGetter.get('x-real-ip'))
  if (realIp) return realIp

  return 'unknown'
}
