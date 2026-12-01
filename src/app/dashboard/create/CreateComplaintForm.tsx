'use client'

import React, { useState, useRef, useActionState } from 'react'
import { 
  Camera, 
  Calendar as CalendarIcon, 
  Send, 
  X,
  Info,
  ShieldAlert,
  Lightbulb,
  AlertTriangle,
  AlertCircle,
  ChevronLeft,
  ChevronDown
} from 'lucide-react'
import { createComplaint } from '@/app/dashboard/actions'
import Link from 'next/link'
import Image from 'next/image'
import SubmitButton from '@/components/SubmitButton'
import { suggestCategory } from '@/lib/constants'
import { LocationPicker } from '@/components/map'

interface CategoryChild {
  id: string
  name: string
  slug: string
}

interface CategoryParent {
  id: string
  name: string
  slug: string
  description: string | null
  icon: string | null
  children: CategoryChild[]
}

interface ProfileData {
  id: string
  rt?: string | null
  rw?: string | null
  nik?: string | null
  phone?: string | null
  address?: string | null
}

export default function CreateComplaintForm({
  profile,
  categories,
}: {
  profile: ProfileData
  categories: CategoryParent[]
}) {
  const [state, formAction] = useActionState(createComplaint, null)
  const [preview, setPreview] = useState<string | null>(null)
  const [selectedParent, setSelectedParent] = useState('umum')
  const [selectedChildId, setSelectedChildId] = useState(() => {
    const umum = categories.find((c) => c.slug === 'umum')
    return umum?.children?.length === 1 ? umum.children[0].id : ''
  })
  const [isUrgent, setIsUrgent] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [rt, setRt] = useState(profile?.rt || '001')
  const [rw, setRw] = useState(profile?.rw || '001')
  const [incidentDate, setIncidentDate] = useState(() => new Date().toISOString().split('T')[0])
  const [dismissedWarning, setDismissedWarning] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const isProfileIncomplete = !profile.rt || !profile.rw || !profile.nik || !profile.phone || !profile.address

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setFileError(null)
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setFileError('Ukuran gambar melebihi 5MB. Silakan pilih gambar lain yang lebih kecil.')
        if (preview && preview.startsWith('blob:')) {
          URL.revokeObjectURL(preview)
        }
        setPreview(null)
        if (fileInputRef.current) fileInputRef.current.value = ''
        return
      }
      if (preview && preview.startsWith('blob:')) {
        URL.revokeObjectURL(preview)
      }
      setPreview(URL.createObjectURL(file))
    }
  }

  const removePreview = () => {
    setFileError(null)
    if (preview && preview.startsWith('blob:')) {
      URL.revokeObjectURL(preview)
    }
    setPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      if (preview && preview.startsWith('blob:')) {
        URL.revokeObjectURL(preview)
      }
    }
  }, [preview])

  const suggestedCategory = suggestCategory(title)

  return (
    <div className="min-h-screen bg-brand-canvas-soft text-brand-ink font-sans selection:bg-brand-primary/20 transition-colors duration-300 pb-32">
      
      <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-8">
        
        {/* 👋 HEADER SECTION */}
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3 mb-1">
              <Link href="/dashboard" aria-label="Kembali ke dashboard" className="h-11 w-11 min-h-[44px] min-w-[44px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-all shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
                <ChevronLeft aria-hidden="true" size={20} />
              </Link>
              <span className="text-xs font-semibold text-blue-800 dark:text-blue-400 uppercase tracking-wider">Layanan Aspirasi & Pengaduan Warga</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Buat Laporan Baru</h1>
            <p className="text-slate-600 dark:text-slate-400 font-medium text-sm">Sampaikan keluhan, kerusakan fasilitas, atau kendala lingkungan secara jelas dan objektif.</p>
          </div>

          {/* Urgent Toggle */}
          <button
            type="button"
            onClick={() => setIsUrgent(!isUrgent)}
            aria-pressed={isUrgent}
            aria-label={isUrgent ? 'Setel sebagai normal' : 'Setel sebagai urgensi'}
            className={`flex items-center gap-3 px-4 py-2.5 rounded-xl border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 min-h-[44px] ${
              isUrgent 
                ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800 shadow-sm' 
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${isUrgent ? 'bg-red-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
              <AlertTriangle aria-hidden="true" size={18} />
            </div>
            <div className="text-left">
              <p className={`text-[10px] font-semibold uppercase tracking-wider ${isUrgent ? 'text-red-700 dark:text-red-400' : 'text-slate-500'}`}>Tingkat Urgensi</p>
              <p className="text-xs font-bold text-slate-900 dark:text-white">{isUrgent ? 'Darurat / Kritis' : 'Normal / Rutin'}</p>
            </div>
          </button>
        </section>

        {/* ⚠️ INCOMPLETE PROFILE BANNER */}
        {isProfileIncomplete && !dismissedWarning && (
          <div className="bg-amber-500/10 dark:bg-amber-500/5 border border-amber-500/20 rounded-xl p-4 sm:p-5 flex items-start justify-between gap-3 transition-all relative">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 bg-amber-500/20 text-amber-600 dark:text-amber-400 rounded-lg flex items-center justify-center shrink-0 border border-amber-500/20">
                <ShieldAlert size={18} />
              </div>
              <div className="space-y-0.5 pr-10">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">Profil Anda Belum Lengkap</h4>
                <p className="text-xs text-amber-800/90 dark:text-amber-300/90 leading-relaxed font-medium">
                  Beberapa data penting (NIK, No. HP, Alamat) belum terisi. Anda tetap bisa melapor untuk keadaan darurat, namun mohon lengkapi profil di <Link href="/dashboard/settings" className="font-bold underline hover:text-amber-900 dark:hover:text-amber-200">Pengaturan</Link> nantinya.
                </p>
              </div>
            </div>
            <button 
              type="button" 
              onClick={() => setDismissedWarning(true)}
              className="text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors absolute right-2 top-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
              aria-label="Tutup Peringatan"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        <form 
          action={formAction}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 md:gap-12"
        >
          {/* Hidden inputs */}
          <input type="hidden" name="category" value={selectedParent} />
          <input type="hidden" name="categoryId" value={selectedChildId} />
          <input type="hidden" name="isUrgent" value={isUrgent.toString()} />
          
          {/* LEFT: Main Information */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white dark:bg-slate-900 p-5 md:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
              
              {/* Category Selector */}
              <div className="space-y-2">
                <label htmlFor="category-parent" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider block">Pilih Kategori Sektor</label>
                <div className="relative">
                  <select
                    id="category-parent"
                    value={selectedParent}
                    onChange={(e) => {
                      setSelectedParent(e.target.value)
                      setSelectedChildId('')
                      if (e.target.value === 'umum' && categories.length > 0) {
                        const umum = categories.find((c: CategoryParent) => c.slug === 'umum')
                        if (umum?.children?.length === 1) {
                          setSelectedChildId(umum.children[0].id)
                        }
                      }
                    }}
                    className="w-full min-h-[44px] bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 pr-10 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 transition-colors cursor-pointer appearance-none"
                  >
                    <option value="">Pilih Kategori...</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.slug}>{cat.name}</option>
                    ))}
                  </select>
                  <ChevronDown aria-hidden="true" className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" size={16} />
                </div>
              </div>

              {/* Title Input */}
              <div className="space-y-2">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <label htmlFor="title" className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Judul Aduan</label>
                  {suggestedCategory && selectedParent !== suggestedCategory && (
                    <button 
                      type="button" 
                      onClick={() => {
                        setSelectedParent(suggestedCategory)
                        const parent = categories.find((c) => c.slug === suggestedCategory)
                        if (parent?.children?.length === 1) {
                          setSelectedChildId(parent.children[0].id)
                        } else {
                          setSelectedChildId('')
                        }
                      }}
                      className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3 py-2 rounded-xl hover:bg-emerald-100 transition-colors flex items-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 min-h-[44px]"
                    >
                      <Lightbulb aria-hidden="true" size={14} /> Saran Sektor: {(suggestedCategory).toUpperCase()} (Terapkan)
                    </button>
                  )}
                </div>
                <input 
                  id="title"
                  name="title"
                  type="text" 
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Saluran Air Got Mampet Tersumbat Sampah Blok B"
                  className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition-all"
                />
              </div>

              {/* Description Input */}
              <div className="space-y-2">
                <label htmlFor="content" className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Detail Kronologi & Lokasi Patokan</label>
                <textarea 
                  id="content"
                  name="content"
                  rows={5}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Ceritakan detail masalah, waktu kejadian, patokan rumah terdekat, serta dampaknya bagi warga..."
                  className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none resize-none leading-relaxed transition-all"
                />
              </div>
              
              {/* Info Box */}
              <div className="bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900/60 p-4 rounded-xl flex gap-3.5">
                <div className="h-9 w-9 bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300 rounded-lg flex items-center justify-center shrink-0 border border-blue-200 dark:border-blue-800">
                  <Info aria-hidden="true" size={18} />
                </div>
                <div className="space-y-0.5 pt-0.5">
                  <p className="text-xs font-bold text-blue-950 dark:text-blue-200">Standar Pelayanan Warga</p>
                  <p className="text-xs text-blue-900/80 dark:text-blue-300/80 leading-relaxed font-medium">
                    Laporan akan diverifikasi maksimal 24 jam kerja. Data yang lengkap dan foto jelas mempercepat petugas dalam melakukan inspeksi lapangan.
                  </p>
                </div>
              </div>
            </div>
          </div>

{/* RIGHT: Visual & Location */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Photo Attachment */}
            <div className="bg-white dark:bg-slate-900 p-5 md:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                  Lampiran Foto Bukti
                </label>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Foto kondisi terkini sangat dianjurkan untuk validasi lapangan.
                </p>
              </div>
              
              {preview ? (
                <div className="relative group min-h-[220px] border-2 border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-sm rounded-xl overflow-hidden">
                  <Image
                    src={preview}
                    alt="Pratinjau foto bukti"
                    width={800}
                    height={224}
                    unoptimized
                    className="w-full h-56 object-cover"
                  />
                  <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold hover:bg-blue-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 flex items-center gap-1.5"
                    >
                      <Camera aria-hidden="true" size={15} /> Ganti Foto
                    </button>
                    <button
                      type="button"
                      onClick={removePreview}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold hover:bg-rose-600 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 flex items-center gap-1.5"
                    >
                      <X aria-hidden="true" size={15} /> Hapus Foto
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Unggah foto bukti laporan"
                  className="w-full group min-h-[220px] cursor-pointer border-2 border-dashed rounded-xl transition-all flex flex-col items-center justify-center overflow-hidden border-slate-300 dark:border-slate-700 hover:border-blue-600 bg-slate-50/60 dark:bg-slate-800/30 hover:bg-blue-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                >
                  <div className="text-center p-6 space-y-3">
                    <div className="h-12 w-12 bg-blue-50 dark:bg-blue-950/50 rounded-xl flex items-center justify-center text-blue-700 dark:text-blue-400 mx-auto shadow-sm border border-blue-200/60 dark:border-blue-900/40 group-hover:scale-105 transition-transform">
                      <Camera aria-hidden="true" size={22} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        Klik untuk Memilih Foto
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Format JPG, PNG, atau WebP (Maksimal 5MB)
                      </p>
                    </div>
                  </div>
                </button>
              )}
              <input ref={fileInputRef} name="image" type="file" className="hidden" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleFileChange} />
              {fileError && (
                <p role="alert" className="text-xs font-bold text-rose-600 dark:text-rose-400 leading-relaxed">
                  {fileError}
                </p>
              )}
            </div>

            {/* Location & Metadata */}
            <div className="bg-white dark:bg-slate-900 p-5 md:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
              <LocationPicker initialAddress={profile?.address || 'Perumahan Pesona Serpong'} />

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 text-center">
                  <label htmlFor="rt" className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                    RT
                  </label>
                  <input 
                    id="rt" 
                    name="rt" 
                    type="text" 
                    required 
                    value={rt}
                    onChange={(e) => setRt(e.target.value)}
                    placeholder="001" 
                    className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm font-mono tabular-nums font-bold text-center text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition-colors" 
                  />
                </div>
                <div className="space-y-1.5 text-center">
                  <label htmlFor="rw" className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                    RW
                  </label>
                  <input 
                    id="rw" 
                    name="rw" 
                    type="text" 
                    required 
                    value={rw}
                    onChange={(e) => setRw(e.target.value)}
                    placeholder="001" 
                    className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm font-mono tabular-nums font-bold text-center text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition-colors" 
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="incidentDate" className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
                  Waktu Temuan / Kejadian
                </label>
                <div className="relative group">
                  <CalendarIcon aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-600 transition-colors pointer-events-none" size={18} />
                  <input 
                    id="incidentDate"
                    name="incidentDate"
                    type="date" 
                    required
                    value={incidentDate}
                    onChange={(e) => setIncidentDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl pl-11 pr-4 py-2.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-600 focus:border-blue-600 outline-none transition-colors appearance-none"
                  />
                </div>
              </div>
            </div>

            {state?.error && (
              <div
                role="alert"
                className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-xl p-4 flex items-start gap-3 text-rose-800 dark:text-rose-200 shadow-sm"
              >
                <AlertCircle aria-hidden="true" size={18} className="shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <div className="space-y-0.5 text-xs">
                  <p className="font-bold">Laporan belum dapat diterbitkan</p>
                  <p className="font-medium leading-relaxed">{state.error}</p>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <SubmitButton 
              className="w-full bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white min-h-[48px] py-3.5 px-6 rounded-xl font-bold text-sm tracking-wide shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
              loadingText="Menerbitkan Laporan..."
              icon={<Send size={16} />}
            >
              Terbitkan Laporan
            </SubmitButton>
          </div>
        </form>
      </div>
    </div>
  )
}

