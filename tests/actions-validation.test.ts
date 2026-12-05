import { beforeEach, describe, expect, it, vi } from 'vitest'

class MockRedirectError extends Error {
  digest: string
  constructor(url: string) {
    super(`Redirect: ${url}`)
    this.digest = `NEXT_REDIRECT;replace;${url};303;`
  }
}

const {
  mockRedirect,
  mockHeaders,
  mockGetAuthUser,
  mockCreateClient,
  mockPrisma,
} = vi.hoisted(() => ({
  mockRedirect: vi.fn((url: string) => {
    throw new MockRedirectError(url)
  }),
  mockHeaders: vi.fn(),
  mockGetAuthUser: vi.fn(),
  mockCreateClient: vi.fn(),
  mockPrisma: {
    profile: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    announcement: {
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}))

vi.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
}))

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}))

vi.mock('next/headers', () => ({
  headers: () => mockHeaders(),
}))

vi.mock('@/utils/supabase/server', () => ({
  createClient: () => mockCreateClient(),
}))

vi.mock('@/lib/auth', () => ({
  getAuthenticatedUser: () => mockGetAuthUser(),
  getAuthenticatedUserOptional: vi.fn(),
}))

vi.mock('@/lib/audit', () => ({
  createAuditLog: vi.fn(),
}))

vi.mock('@/lib/prisma', () => ({
  default: mockPrisma,
}))

import { updateProfile } from '@/app/dashboard/actions/profile'
import { createAnnouncement } from '@/app/dashboard/actions/announcements'
import { resetPassword } from '@/app/auth/actions'

describe('MEDIUM security input & auth rate-limit guards (M-02 & M-05)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockHeaders.mockResolvedValue({
      get: (name: string) => (name === 'x-real-ip' ? '198.51.100.88' : null),
    })
  })

  it('rejects oversized address (>500 chars) in updateProfile', async () => {
    mockGetAuthUser.mockResolvedValue({ user: { id: 'u1' } })
    mockPrisma.profile.findUnique.mockResolvedValue({ id: 'p1' })

    const formData = new FormData()
    formData.set('name', 'Budi Santoso')
    formData.set('address', 'J'.repeat(501))

    const res = await updateProfile(null, formData)
    expect(res?.error).toContain('500')
    expect(mockPrisma.profile.update).not.toHaveBeenCalled()
  })

  it('rejects invalid announcement category in createAnnouncement', async () => {
    mockGetAuthUser.mockResolvedValue({ user: { id: 'admin-1' } })
    mockPrisma.profile.findUnique.mockResolvedValue({ id: 'p-admin', role: 'ADMIN' })

    const formData = new FormData()
    formData.set('title', 'Pengumuman Penting')
    formData.set('content', 'Detail pengumuman lingkungan RT.')
    formData.set('category', '<script>alert(1)</script>')

    const res = await createAnnouncement(null, formData)
    expect(res?.error).toContain('Kategori')
    expect(mockPrisma.announcement.create).not.toHaveBeenCalled()
  })

  it('rate-limits resetPassword after 3 attempts per IP', async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        resetPasswordForEmail: vi.fn(async () => ({ error: null })),
      },
    })
    process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000'

    const makeForm = () => {
      const fd = new FormData()
      fd.set('email', 'warga@example.com')
      return fd
    }

    for (let i = 0; i < 3; i++) {
      await expect(resetPassword(makeForm())).rejects.toMatchObject({
        digest: expect.stringContaining('/login?message='),
      })
    }

    await expect(resetPassword(makeForm())).rejects.toMatchObject({
      digest: expect.stringContaining('/forgot-password?error='),
    })
  })
})
