'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'

interface SidebarLinkProps {
  href: string
  label: string
  /** Pass rendered JSX icon, e.g. <LayoutDashboard size={16} /> */
  iconNode: React.ReactNode
  badge?: number
  badgeClassName?: string
  /** Extra inactive-state hover classes, e.g. 'hover:text-amber-500' */
  className?: string
  /** Text color applied when this route is active */
  activeClassName?: string
}

export default function SidebarLink({
  href,
  label,
  iconNode,
  badge = 0,
  badgeClassName = 'bg-brand-canvas-soft text-brand-ink/60 border-brand-hairline',
  className = '',
  activeClassName = 'text-blue-800 dark:text-blue-400 bg-blue-50/90 dark:bg-blue-950/50 font-semibold',
}: SidebarLinkProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const qIndex = href.indexOf('?')
  const basePath = qIndex === -1 ? href : href.slice(0, qIndex)
  const wantedStatus =
    qIndex !== -1
      ? new URLSearchParams(href.slice(qIndex + 1)).get('status')
      : null

  // Evaluate active status safely
  const active = wantedStatus
    ? pathname === basePath && searchParams?.get('status') === wantedStatus
    : href === '/dashboard'
      ? pathname === '/dashboard' && !searchParams?.get('status')
      : pathname === basePath

  return (
    <Link
      href={href}
      aria-current={active ? 'page' : undefined}
      className={`w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
        active
          ? `${activeClassName}`
          : `text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800/60 ${className}`
      }`}
    >
      <span className="flex items-center gap-2.5 min-w-0 flex-1">
        <span
          aria-hidden="true"
          className={`shrink-0 [&>svg]:size-[16px] ${active ? 'opacity-100' : 'opacity-60 group-hover:opacity-100'}`}
        >
          {iconNode}
        </span>
        <span className="truncate">{label}</span>
      </span>
      {badge > 0 && (
        <span
          className={`shrink-0 text-[10px] font-semibold font-mono tabular-nums px-1.5 py-0.5 rounded border ${badgeClassName}`}
        >
          {badge}
        </span>
      )}
    </Link>
  )
}
