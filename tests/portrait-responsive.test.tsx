import '@testing-library/jest-dom/vitest'
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string
    children: React.ReactNode
    className?: string
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

vi.mock('@/components/ThemeToggle', () => ({
  default: () => <div data-testid="theme-toggle" />,
}))

vi.mock('@/components/SuccessToast', () => ({
  default: ({ message }: { message: string }) => <div>{message}</div>,
}))

vi.mock('@/components/ErrorToast', () => ({
  default: ({ message }: { message: string }) => <div>{message}</div>,
}))

vi.mock('@/app/dashboard/actions', () => ({
  updateUserRole: vi.fn(),
  toggleUserVerification: vi.fn(),
  deleteUserAccount: vi.fn(),
}))

import UserRow from '@/app/dashboard/admin/users/UserRow'
import AdminDashboardLayout from '@/components/dashboard/AdminDashboardLayout'
import LandingNavbar from '@/components/LandingNavbar'

describe('Portrait Responsive UI Components', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('UserRow renders portrait role/RT summary and exposes role & verification controls in detail modal', async () => {
    const sampleUser = {
      id: 'usr-1',
      name: 'Budi Santoso',
      username: 'budi_s',
      role: 'MASYARAKAT' as const,
      isVerified: false,
      rt: '003',
      rw: '008',
      maskedNik: '3201********0001',
      maskedPhone: '0812****9900',
      address: 'Blok C2 No. 4',
      createdAt: new Date('2026-10-01T00:00:00Z'),
    }

    render(
      <table>
        <tbody>
          <UserRow user={sampleUser} />
        </tbody>
      </table>
    )

    // Allow mount effect so createPortal renders
    await act(async () => {
      vi.runAllTimers()
    })

    // Compact portrait summary visible in cell
    expect(screen.getByText('RT 003/RW 008')).toBeInTheDocument()

    // Open detail modal via row action button
    fireEvent.click(screen.getAllByRole('button', { name: 'Lihat detail Budi Santoso' })[1])

    const dialog = screen.getByRole('dialog')
    expect(dialog).toBeInTheDocument()
    expect(dialog).toHaveTextContent('Kelola Peran & Verifikasi')

    // Role select & verification button inside modal use >= 44px touch target
    const modalSelect = dialog.querySelector('select[name="role"]')
    expect(modalSelect).not.toBeNull()
    expect(modalSelect?.className).toContain('min-h-[44px]')

    const closeBtn = screen.getByRole('button', { name: 'Tutup detail pengguna' })
    expect(closeBtn.className).toContain('min-h-[44px]')
  })

  it('AdminDashboardLayout provides accessible portrait action links including Log Aktivitas', () => {
    render(
      <AdminDashboardLayout profile={{ id: 'admin-1', name: 'Ketua RW', role: 'ADMIN' }}>
        <div>Konten Admin</div>
      </AdminDashboardLayout>
    )

    const auditLink = screen.getByRole('link', { name: /Log Aktivitas/i })
    expect(auditLink).toHaveAttribute('href', '/dashboard/admin/audit-log')
    expect(auditLink.className).toContain('min-h-[44px]')

    const exportLink = screen.getByRole('link', { name: /Ekspor Laporan/i })
    expect(exportLink).toHaveAttribute('href', '/dashboard/admin/export')
    expect(exportLink.className).toContain('min-h-[44px]')
  })

  it('LandingNavbar hamburger toggle meets 44x44px touch target and opens mobile drawer', () => {
    render(<LandingNavbar />)

    const menuButton = screen.getByRole('button', { name: 'Buka navigasi' })
    expect(menuButton.className).toContain('min-h-[44px]')
    expect(menuButton.className).toContain('min-w-[44px]')

    fireEvent.click(menuButton)
    const loginDrawerLink = screen.getAllByRole('link', { name: 'Masuk' }).at(-1)
    expect(loginDrawerLink?.className).toContain('min-h-[44px]')
  })
})
