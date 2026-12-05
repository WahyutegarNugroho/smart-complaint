'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { headers } from 'next/headers'
import { createClient } from '@/utils/supabase/server'
import prisma from '@/lib/prisma'
import { validateString } from '@/lib/validate'
import { extractClientIp } from '@/lib/client-ip'
import { checkRateLimit } from '@/lib/rate-limit'
import { checkLoginAttempt, recordFailedAttempt, resetLoginAttempts } from '@/lib/login-rate-limit'
import { isNextControlFlowError, logServerError, mapAuthError, mapPrismaError } from '@/lib/errors'

export async function login(formData: FormData) {
  const supabase = await createClient()
  const headerList = await headers()
  const ip = extractClientIp(headerList)

  const rawEmail = formData.get('email')
  const rawPassword = formData.get('password')
  if (typeof rawEmail !== 'string' || typeof rawPassword !== 'string') {
    redirect('/login?error=' + encodeURIComponent('Email dan kata sandi wajib diisi.'))
  }

  const data = {
    email: rawEmail.trim(),
    password: rawPassword,
  }
  if (!data.email || !data.password) {
    redirect('/login?error=' + encodeURIComponent('Email dan kata sandi wajib diisi.'))
  }

  const check = await checkLoginAttempt(ip, data.email)
  if (check.locked) {
    redirect('/login?error=locked&remaining=' + check.remainingSeconds)
  }

  const { error } = await supabase.auth.signInWithPassword(data)

  if (error) {
    logServerError('auth.login', error)
    const result = await recordFailedAttempt(ip, data.email)
    if (result.locked) {
      redirect('/login?error=locked&remaining=' + result.remainingSeconds)
    }
    redirect('/login?error=' + encodeURIComponent(mapAuthError(error.message)) + '&remainingAttempts=' + result.remainingAttempts)
  }

  await resetLoginAttempts(ip, data.email)

  // 🔄 Force session refresh to ensure cookies are set
  await supabase.auth.getUser()

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signup(formData: FormData) {
  const headerList = await headers()
  const ip = extractClientIp(headerList)
  const rl = await checkRateLimit(ip, { keyPrefix: 'signup', max: 5, windowMs: 60_000 })
  if (!rl.allowed) {
    redirect('/register?error=' + encodeURIComponent(`Terlalu banyak percobaan pendaftaran. Silakan coba lagi dalam ${rl.retryAfter} detik.`))
  }

  const supabase = await createClient()

  const rawEmail = formData.get('email')
  const rawFullName = formData.get('full_name')
  const rawPassword = formData.get('password')

  const email = typeof rawEmail === 'string' ? rawEmail.trim() : ''
  const fullName = typeof rawFullName === 'string' ? rawFullName.trim() : ''
  const password = typeof rawPassword === 'string' ? rawPassword : ''

  // 📝 Input Validation
  const errName = validateString(fullName, 'Nama lengkap', 100)
  if (errName) redirect('/register?error=' + encodeURIComponent(errName))

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect('/register?error=' + encodeURIComponent('Email tidak valid'))
  }

  if (!password || password.length < 6) {
    redirect('/register?error=' + encodeURIComponent('Password minimal 6 karakter'))
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
      }
    }
  })

  if (error) {
    logServerError('auth.signup', error)
    redirect('/register?error=' + encodeURIComponent(mapAuthError(error.message)))
  }

  if (data.user) {
    try {
      await prisma.profile.upsert({
        where: { userId: data.user.id },
        update: { username: email, name: fullName },
        create: {
          userId: data.user.id,
          username: email,
          name: fullName,
          role: 'MASYARAKAT'
        }
      })
    } catch (dbError: unknown) {
      if (isNextControlFlowError(dbError)) throw dbError;
      logServerError('auth.signup.profileUpsert', dbError)
      const mapped = mapPrismaError(dbError)
      const errorMessage =
        mapped.code === 'DATABASE_UNAVAILABLE'
          ? mapped.userMessage
          : 'Gagal membuat profil. Akun terdaftar di Auth tetapi gagal disimpan di basis data.'
      redirect('/register?error=' + encodeURIComponent(errorMessage))
    }
  }

  // 🔄 Force session refresh to ensure cookies are set if session exists
  if (data.session) {
    await supabase.auth.getUser()
  }

  // If session is null, it means email confirmation is required
  if (!data.session) {
    redirect('/login?message=' + encodeURIComponent('Pendaftaran Berhasil! Silahkan cek email Anda untuk verifikasi akun sebelum login.'))
  }

  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function resetPassword(formData: FormData) {
  const headerList = await headers()
  const ip = extractClientIp(headerList)
  const rl = await checkRateLimit(ip, { keyPrefix: 'reset-password', max: 3, windowMs: 60_000 })
  if (!rl.allowed) {
    redirect('/forgot-password?error=' + encodeURIComponent(`Terlalu banyak permintaan reset kata sandi. Silakan coba lagi dalam ${rl.retryAfter} detik.`))
  }

  const supabase = await createClient()

  const rawEmail = formData.get('email')
  const email = typeof rawEmail === 'string' ? rawEmail.trim() : ''
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    redirect('/forgot-password?error=' + encodeURIComponent('Email tidak valid'))
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL

  if (!siteUrl) {
    logServerError('auth.resetPassword', new Error('NEXT_PUBLIC_SITE_URL is not configured'))
    redirect('/forgot-password?error=' + encodeURIComponent('Layanan pemulihan sandi belum dikonfigurasi. Silakan hubungi pengurus.'))
  }
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${siteUrl}/reset-password`,
  })

  if (error) {
    logServerError('auth.resetPassword', error)
    redirect('/forgot-password?error=' + encodeURIComponent(mapAuthError(error.message)))
  }

  redirect('/login?message=' + encodeURIComponent('Link reset password telah dikirim ke email Anda'))
}

export async function updatePassword(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login?error=' + encodeURIComponent('Sesi tidak valid. Silakan ulangi reset password.'))

  const password = formData.get('password') as string
  if (!password || password.length < 6) {
    redirect('/reset-password?error=' + encodeURIComponent('Password minimal 6 karakter'))
  }

  const { error } = await supabase.auth.updateUser({ password })
  if (error) {
    logServerError('auth.updatePassword', error)
    redirect('/reset-password?error=' + encodeURIComponent(mapAuthError(error.message)))
  }

  redirect('/login?message=' + encodeURIComponent('Password berhasil diubah. Silakan login.'))
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  revalidatePath('/', 'layout')
  redirect('/login')
}
