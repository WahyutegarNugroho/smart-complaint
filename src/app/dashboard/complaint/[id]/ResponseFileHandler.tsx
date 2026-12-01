'use client'

import React, { useState, useRef } from 'react'
import Image from 'next/image'
import { AlertCircle, Camera, X } from 'lucide-react'

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_IMAGE_SIZE = 5 * 1024 * 1024

export default function ResponseFileHandler() {
  const [preview, setPreview] = useState<string | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setFileError('Format gambar harus JPG, PNG, WebP, atau GIF.')
      e.target.value = ''
      return
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setFileError('Ukuran gambar melebihi batas maksimal 5MB.')
      e.target.value = ''
      return
    }

    setFileError(null)
    const reader = new FileReader()
    reader.onloadend = () => {
      setPreview(reader.result as string)
    }
    reader.readAsDataURL(file)
  }

  const clearFile = () => {
    setPreview(null)
    setFileError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2.5 flex-wrap">
        {preview && (
          <div className="flex items-center gap-1.5">
            <div className="h-11 w-11 rounded-xl overflow-hidden border border-blue-500/40 shadow-sm relative shrink-0">
              <Image
                src={preview}
                alt="Pratinjau foto tanggapan"
                fill
                unoptimized
                sizes="44px"
                className="object-cover"
              />
            </div>
            <button
              type="button"
              onClick={clearFile}
              aria-label="Hapus lampiran foto"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 flex items-center justify-center hover:bg-rose-600 hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        <label
          aria-label="Lampirkan foto tanggapan"
          className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-2 transition-all border cursor-pointer text-xs font-bold select-none focus-within:ring-2 focus-within:ring-blue-600 ${
            preview
              ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-blue-800 dark:hover:text-blue-400 border-slate-200 dark:border-slate-700 hover:border-blue-300'
          }`}
        >
          <Camera size={16} aria-hidden="true" />
          <span className="hidden sm:inline">{preview ? 'Ganti Foto' : 'Lampirkan Foto'}</span>
          <input
            type="file"
            name="responseImage"
            ref={fileInputRef}
            className="sr-only"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
          />
        </label>
      </div>

      {fileError && (
        <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
          <AlertCircle size={14} aria-hidden="true" className="shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{fileError}</span>
        </p>
      )}
    </div>
  )
}
