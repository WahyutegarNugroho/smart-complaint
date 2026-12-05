import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mockGetAuthOptional = vi.fn()

vi.mock('@/lib/auth', () => ({
  getAuthenticatedUserOptional: () => mockGetAuthOptional(),
}))

import { GET } from '@/app/api/geocode/route'

function makeRequest(query: string, ip: string) {
  return new NextRequest(`http://localhost:3000/api/geocode?${query}`, {
    headers: { 'x-real-ip': ip },
  })
}

describe('GET /api/geocode security (M-01)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns 401 UNAUTHORIZED for unauthenticated requests', async () => {
    mockGetAuthOptional.mockResolvedValue(null)
    const res = await GET(makeRequest('action=search&q=serpong', '198.51.100.1'))
    expect(res.status).toBe(401)
  })

  it('returns 400 VALIDATION_ERROR when search query exceeds 200 characters', async () => {
    mockGetAuthOptional.mockResolvedValue({ user: { id: 'user-1' } })
    const longQuery = 'a'.repeat(201)
    const res = await GET(makeRequest(`action=search&q=${longQuery}`, '198.51.100.2'))
    expect(res.status).toBe(400)
  })
})
