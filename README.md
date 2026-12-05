# SmartComplaint - Platform Pengaduan Warga Pesona Serpong

[![Next.js Version](https://img.shields.io/badge/Next.js-16.2.6-black?style=for-the-badge&logo=next.js)](https://nextjs.org)
[![React Version](https://img.shields.io/badge/React-19.2.4-blue?style=for-the-badge&logo=react)](https://react.dev)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com)
[![Prisma ORM](https://img.shields.io/badge/Prisma-6.19.3-2d3748?style=for-the-badge&logo=prisma)](https://prisma.io)
[![Supabase](https://img.shields.io/badge/Supabase-Auth_%26_Storage-3ecf8e?style=for-the-badge&logo=supabase)](https://supabase.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org)
[![Vitest](https://img.shields.io/badge/Vitest-4.1.10-6b9f3c?style=for-the-badge&logo=vitest)](https://vitest.dev)
[![License](https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge)](#lisensi)

**SmartComplaint** adalah aplikasi web pengaduan masyarakat berbasis lokasi untuk lingkungan perumahan Pesona Serpong. Platform ini menghubungkan warga, petugas lingkungan, dan pengurus RT/RW dalam satu alur pelaporan yang transparan, terstruktur, dan responsif di desktop maupun perangkat mobile (PWA).

---

## Ringkasan Masalah & Solusi

- **Laporan Tidak Tertimbun:** Menggantikan pelaporan di grup chat yang mudah tenggelam dengan sistem tiket berstatus (`PENDING`, `PROCESSING`, `COMPLETED`).
- **Transparansi Progres:** Pelapor dapat memantau riwayat tanggapan petugas, status penanganan, serta melacak tiket publik di beranda.
- **Koordinasi Berbasis Wilayah:** Pengaduan dilengkapi kategori hirarkis, wilayah RT/RW, prioritas urgensi, dan titik peta interaktif.

---

## Fitur Utama

- **Portal Warga:** Pembuatan pengaduan dengan unggah foto (JPEG, PNG, WebP, GIF) dan pemilih lokasi peta, pelacakan status tiket publik, penyuntingan/penghapusan laporan `PENDING`, cetak tanda terima, serta notifikasi dalam aplikasi.
- **Panel Petugas & Admin:** Tanggapan berfoto, pembaruan status dan urgensi laporan, eskalasi SLA otomatis, manajemen pengguna dan verifikasi warga, siaran pengumuman, serta log aktivitas administratif.
- **Analitik, Peta, & Ekspor:** Peta sebaran aduan interaktif berbasis Leaflet dengan *marker clustering*, ringkasan statistik per status/RT/tren 7 hari, serta ekspor data ke format **PDF**, **CSV**, dan **XLSX**.
- **Keamanan & Aksesibilitas:** Autentikasi SSR berbasis Supabase dengan kontrol akses peran (`MASYARAKAT`, `PETUGAS`, `ADMIN`), validasi server-side, pembatasan percobaan login dan endpoint, mode gelap/terang, serta dukungan *Progressive Web App* (PWA) dengan halaman *offline*.

---

## Tech Stack

| Kategori | Teknologi |
| :--- | :--- |
| Framework & UI | Next.js 16.2.6 (App Router), React 19.2.4, TypeScript, Tailwind CSS v4, Lucide React |
| Database & Auth | PostgreSQL, Prisma ORM 6.19.3, Supabase SSR Auth & Storage |
| Peta & Dokumen | Leaflet, react-leaflet, leaflet.markercluster, PDFKit, ExcelJS |
| Kualitas & Testing | Vitest, Testing Library, ESLint, GitHub Actions CI |

---

## Memulai Secara Lokal

### Prasyarat
- Node.js 20+ (CI menggunakan Node 22)
- `pnpm` (direkomendasikan, `pnpm@11.17.0`)
- Instance PostgreSQL dan project Supabase (Auth + Storage bucket `complaints`)

### Langkah Instalasi

```bash
# 1. Clone repositori
git clone https://github.com/WahyutegarNugroho/smart-complaint.git
cd smart-complaint

# 2. Install dependensi
pnpm install

# 3. Salin template environment dan isi kredensial Anda
cp .env.example .env

# 4. Sinkronkan skema Prisma dan generate client
pnpm exec prisma migrate deploy
pnpm exec prisma generate

# 5. (Opsional) Isi data kategori awal
pnpm exec prisma db seed

# 6. Jalankan server development
pnpm run dev
```

Aplikasi berjalan di `http://localhost:3000`.

### Perintah Penting

| Perintah | Fungsi |
| :--- | :--- |
| `pnpm run dev` | Menjalankan server development Next.js |
| `pnpm run build` | Generate Prisma Client dan build produksi |
| `pnpm start` | Menjalankan hasil build produksi |
| `pnpm run lint` | Menjalankan pemeriksaan ESLint |
| `pnpm test` | Menjalankan seluruh unit dan component test Vitest |

---

## Lisensi

Proyek ini dirilis di bawah **MIT License**. Lihat hak cipta oleh whtsn dev (2026).
