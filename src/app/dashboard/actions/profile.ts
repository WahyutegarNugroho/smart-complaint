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

    const rawName = formData.get('name')
    const rawNik = formData.get('nik')
    const rawPhoneInput = formData.get('phone')
    const rawAddress = formData.get('address')
    const rawRt = formData.get('rt')
    const rawRw = formData.get('rw')

    const name = typeof rawName === 'string' ? rawName.trim() : ''
    const nik = typeof rawNik === 'string' ? rawNik.trim() || null : null
    const rawPhone = typeof rawPhoneInput === 'string' ? rawPhoneInput.trim() : ''
    const normalizedPhone = rawPhone
      ? rawPhone.replace(/^\+62/, '0').replace(/^62/, '0')
      : ''
    const phone = normalizedPhone || null
    const address = typeof rawAddress === 'string' ? rawAddress.trim() : ''
    const rt = typeof rawRt === 'string' ? rawRt.trim() : ''
    const rw = typeof rawRw === 'string' ? rawRw.trim() : ''

    const errName = validateString(name, 'Nama', 100)
    const errNIK = validateNIK(nik || '')
    const errPhone = validatePhone(normalizedPhone)
    const errAddress = address ? validateString(address, 'Alamat', 500) : null
    const errRT = validateRTRW(rt, 'RT')
    const errRW = validateRTRW(rw, 'RW')

    if (errName || errNIK || errPhone || errAddress || errRT || errRW) {
      return { error: errName || errNIK || errPhone || errAddress || errRT || errRW || 'Data profil belum valid.' }
    }

    await prisma.profile.update({
      where: { id: profile.id },
      data: {
        name,
        nik,
        phone,
        address: address || null,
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
