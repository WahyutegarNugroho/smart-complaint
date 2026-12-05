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
  mockRevalidatePath,
  mockGetAuthenticatedUser,
  mockPrisma,
} = vi.hoisted(() => ({
  mockRedirect: vi.fn((url: string) => {
    throw new MockRedirectError(url)
  }),
  mockRevalidatePath: vi.fn(),
  mockGetAuthenticatedUser: vi.fn(),
  mockPrisma: {
    profile: {
      findUnique: vi.fn(),
    },
    complaint: {
      findUnique: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}))

vi.mock('next/navigation', () => ({
  redirect: (url: string) => mockRedirect(url),
}))

vi.mock('next/cache', () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}))

vi.mock('@/lib/auth', () => ({
  getAuthenticatedUser: () => mockGetAuthenticatedUser(),
  getAuthenticatedProfile: vi.fn(),
}))

vi.mock('@/lib/upload', () => ({
  uploadImage: vi.fn(),
  UPLOAD_ERROR_MAP: {},
}))

vi.mock('@/lib/prisma', () => ({
  default: mockPrisma,
}))

import { deleteComplaint } from '@/app/dashboard/actions/complaints.crud'

function createDeleteFormData(id: string) {
  const formData = new FormData()
  formData.set('id', id)
  return formData
}

describe('deleteComplaint authorization & status guard (H-03)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetAuthenticatedUser.mockResolvedValue({ user: { id: 'auth-user-1' } })
  })

  it('blocks MASYARAKAT owner from deleting a PROCESSING complaint', async () => {
    mockPrisma.profile.findUnique.mockResolvedValue({ id: 'prof-warga', role: 'MASYARAKAT' })
    mockPrisma.complaint.findUnique.mockResolvedValue({
      id: 'cmp-1',
      authorId: 'prof-warga',
      status: 'PROCESSING',
    })

    await expect(deleteComplaint(createDeleteFormData('cmp-1'))).rejects.toMatchObject({
      digest: expect.stringContaining('/dashboard/complaint/cmp-1?error=already_processed'),
    })

    expect(mockPrisma.complaint.deleteMany).not.toHaveBeenCalled()
    expect(mockPrisma.complaint.delete).not.toHaveBeenCalled()
  })

  it('blocks MASYARAKAT owner from deleting a COMPLETED complaint', async () => {
    mockPrisma.profile.findUnique.mockResolvedValue({ id: 'prof-warga', role: 'MASYARAKAT' })
    mockPrisma.complaint.findUnique.mockResolvedValue({
      id: 'cmp-2',
      authorId: 'prof-warga',
      status: 'COMPLETED',
    })

    await expect(deleteComplaint(createDeleteFormData('cmp-2'))).rejects.toMatchObject({
      digest: expect.stringContaining('/dashboard/complaint/cmp-2?error=already_processed'),
    })

    expect(mockPrisma.complaint.deleteMany).not.toHaveBeenCalled()
  })

  it('guards against TOCTOU race when staff changes status before deleteMany executes', async () => {
    mockPrisma.profile.findUnique.mockResolvedValue({ id: 'prof-warga', role: 'MASYARAKAT' })
    mockPrisma.complaint.findUnique.mockResolvedValue({
      id: 'cmp-race',
      authorId: 'prof-warga',
      status: 'PENDING',
    })
    mockPrisma.complaint.deleteMany.mockResolvedValue({ count: 0 })

    await expect(deleteComplaint(createDeleteFormData('cmp-race'))).rejects.toMatchObject({
      digest: expect.stringContaining('/dashboard/complaint/cmp-race?error=already_processed'),
    })
  })

  it('allows MASYARAKAT owner to delete own PENDING complaint atomically', async () => {
    mockPrisma.profile.findUnique.mockResolvedValue({ id: 'prof-warga', role: 'MASYARAKAT' })
    mockPrisma.complaint.findUnique.mockResolvedValue({
      id: 'cmp-ok',
      authorId: 'prof-warga',
      status: 'PENDING',
    })
    mockPrisma.complaint.deleteMany.mockResolvedValue({ count: 1 })

    await expect(deleteComplaint(createDeleteFormData('cmp-ok'))).rejects.toMatchObject({
      digest: expect.stringContaining('/dashboard?message='),
    })

    expect(mockPrisma.complaint.deleteMany).toHaveBeenCalledWith({
      where: { id: 'cmp-ok', authorId: 'prof-warga', status: 'PENDING' },
    })
  })

  it('rejects non-owner non-admin delete requests with forbidden', async () => {
    mockPrisma.profile.findUnique.mockResolvedValue({ id: 'prof-other', role: 'MASYARAKAT' })
    mockPrisma.complaint.findUnique.mockResolvedValue({
      id: 'cmp-other',
      authorId: 'prof-warga',
      status: 'PENDING',
    })

    await expect(deleteComplaint(createDeleteFormData('cmp-other'))).rejects.toMatchObject({
      digest: expect.stringContaining('/dashboard?error=forbidden'),
    })
  })

  it('allows ADMIN to delete complaints regardless of status', async () => {
    mockPrisma.profile.findUnique.mockResolvedValue({ id: 'prof-admin', role: 'ADMIN' })
    mockPrisma.complaint.findUnique.mockResolvedValue({
      id: 'cmp-admin',
      authorId: 'prof-warga',
      status: 'COMPLETED',
    })
    mockPrisma.complaint.delete.mockResolvedValue({ id: 'cmp-admin' })

    await expect(deleteComplaint(createDeleteFormData('cmp-admin'))).rejects.toMatchObject({
      digest: expect.stringContaining('/dashboard?message='),
    })

    expect(mockPrisma.complaint.delete).toHaveBeenCalledWith({ where: { id: 'cmp-admin' } })
  })
})
