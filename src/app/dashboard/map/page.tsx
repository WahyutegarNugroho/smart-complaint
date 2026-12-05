import { redirect } from 'next/navigation'
import { getMappedComplaints, getMapCategories } from '@/lib/dal'
import { getCachedProfile } from '@/lib/profile'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { MapPageClient } from '@/components/map'

export default async function MapPage({
  searchParams
}: {
  searchParams: Promise<{ complaintId?: string }>
}) {
  const { complaintId } = await searchParams
  const authData = await getCachedProfile()
  if (authData.status === 'UNAUTHENTICATED' || !authData.profile) redirect('/login')

  const { profile } = authData

  const [complaints, categories] = await Promise.all([
    getMappedComplaints(500),
    getMapCategories(),
  ])

  const parsed = complaints.map(c => ({
    ...c,
    latitude: c.latitude!,
    longitude: c.longitude!,
    createdAt: c.createdAt ? new Date(c.createdAt).toISOString() : new Date().toISOString(),
    incidentDate: c.incidentDate ? new Date(c.incidentDate).toISOString() : new Date().toISOString(),
    categoryName: c.categoryRel?.name || c.category
  }))

  return (
    <div className="h-[calc(100dvh-10.35rem)] min-h-[420px] md:h-[100dvh] flex flex-col bg-slate-50 dark:bg-slate-950">
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 py-3 flex items-center justify-between shrink-0 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={complaintId ? `/dashboard/complaint/${complaintId}` : '/dashboard'}
            className="h-11 w-11 min-h-[44px] min-w-[44px] shrink-0 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-blue-800 hover:border-blue-300 dark:hover:border-blue-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            aria-label={complaintId ? 'Kembali ke detail pengaduan' : 'Kembali ke beranda pengaduan'}
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-slate-900 dark:text-white truncate">Peta Sebaran Laporan Wilayah</h1>
            <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
              {parsed.length} titik koordinat pengaduan terdata
            </p>
          </div>
        </div>
      </header>
      <div className="flex-1 relative">
        <MapPageClient complaints={parsed} categories={categories} highlightedComplaintId={complaintId} userRole={profile.role} />
      </div>
    </div>
  )
}

