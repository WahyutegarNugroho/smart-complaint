'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import prisma from '@/lib/prisma'
import { validateString, validateNIK, validatePhone, validateRTRW } from '@/lib/validate'
import { isNextControlFlowError, logServerError, mapPrismaError } from '@/lib/errors'
import { getAuthenticatedUser } from '@/lib/auth'

export type ProfileFormState = {
  error?: string
} | null

export async function updateProfile(
  _prevState: ProfileFormState,
  formData: FormData
): Promise<ProfileFormState> {
  try {
    const { user } = await getAuthenticatedUser()

    const profile = await prisma.profile.findUnique({
      where: { userId: user.id },
      select: { id: true }
    })
    if (!profile) {
      return { error: 'Profil akun Anda tidak ditemukan di sistem.' }
    }

    const name = formData.get('name') as string
    const nik = (formData.get('nik') as string || '').trim() || null
    const rawPhone = (formData.get('phone') as string || '').trim()
    const normalizedPhone = rawPhone
      ? rawPhone.replace(/^\+62/, '0').replace(/^62/, '0')
      : ''
    const phone = normalizedPhone || null
    const rt = formData.get('rt') as string
    const rw = formData.get('rw') as string

    const errName = validateString(name, 'Nama', 100)
    const errNIK = validateNIK(nik || '')
    const errPhone = validatePhone(normalizedPhone)
    const errRT = validateRTRW(rt, 'RT')
    const errRW = validateRTRW(rw, 'RW')

    if (errName || errNIK || errPhone || errRT || errRW) {
      return { error: errName || errNIK || errPhone || errRT || errRW || 'Data profil belum valid.' }
    }

    await prisma.profile.update({
      where: { id: profile.id },
      data: {
        name,
        nik,
        phone,
        address: formData.get('address') as string,
        rt,
        rw,
      }
    })

    revalidatePath('/dashboard')
    revalidatePath('/dashboard/settings')
    redirect('/dashboard/settings?message=Profil berhasil diperbarui')
  } catch (err) {
    if (isNextControlFlowError(err)) throw err
    logServerError('actions.updateProfile', err)
    return { error: mapPrismaError(err).userMessage }
  }
}
