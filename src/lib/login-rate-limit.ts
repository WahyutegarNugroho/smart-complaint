import { createHash } from 'node:crypto'
import prisma from '@/lib/prisma'

const MAX_ATTEMPTS = 5
const LOCK_DURATION_MS = 60_000

function toIpKey(ip: string): string {
  const normalized = ip?.trim() || 'unknown'
  return `ip:${normalized}`
}

function toAccountKey(email: string): string {
  const hash = createHash('sha256')
    .update(email.trim().toLowerCase())
    .digest('hex')
  return `acct:${hash}`
}

function buildTargetKeys(ip: string, email?: string): string[] {
  const keys = [toIpKey(ip)]
  if (email && email.trim().length > 0) {
    keys.push(toAccountKey(email))
  }
  return keys
}

export async function checkLoginAttempt(ip: string, email?: string) {
  try {
    const keys = buildTargetKeys(ip, email)
    const records = await prisma.loginAttempt.findMany({
      where: { ip: { in: keys } },
    })

    if (records.length === 0) {
      return { locked: false, remainingSeconds: 0, remainingAttempts: MAX_ATTEMPTS }
    }

    const now = Date.now()
    let maxLockedSeconds = 0
    let minRemainingAttempts = MAX_ATTEMPTS

    for (const record of records) {
      if (now < record.resetAt.getTime()) {
        const remainingSeconds = Math.ceil((record.resetAt.getTime() - now) / 1000)
        const remainingAttempts = Math.max(0, MAX_ATTEMPTS - record.count)

        if (record.count >= MAX_ATTEMPTS) {
          maxLockedSeconds = Math.max(maxLockedSeconds, remainingSeconds)
        } else {
          minRemainingAttempts = Math.min(minRemainingAttempts, remainingAttempts)
        }
      }
    }

    if (maxLockedSeconds > 0) {
      return { locked: true, remainingSeconds: maxLockedSeconds, remainingAttempts: 0 }
    }

    return { locked: false, remainingSeconds: 0, remainingAttempts: minRemainingAttempts }
  } catch (err) {
    console.error('checkLoginAttempt Error:', err)
    return { locked: false, remainingSeconds: 0, remainingAttempts: MAX_ATTEMPTS }
  }
}

export async function recordFailedAttempt(ip: string, email?: string) {
  try {
    const keys = buildTargetKeys(ip, email)
    const nowMs = Date.now()
    const nextResetAt = new Date(nowMs + LOCK_DURATION_MS)

    const updatedStates = await prisma.$transaction(async (tx) => {
      const states: Array<{ count: number; resetAt: Date }> = []

      for (const key of keys) {
        const existing = await tx.loginAttempt.findUnique({ where: { ip: key } })

        // Reset counter when no prior window exists or the previous window expired
        if (!existing || nowMs >= existing.resetAt.getTime()) {
          if (!existing) {
            await tx.loginAttempt.create({
              data: { ip: key, count: 1, resetAt: nextResetAt },
            })
          } else {
            await tx.loginAttempt.update({
              where: { ip: key },
              data: { count: 1, resetAt: nextResetAt },
            })
          }
          states.push({ count: 1, resetAt: nextResetAt })
          continue
        }

        // Preserve active lockout without incrementing beyond threshold
        if (existing.count >= MAX_ATTEMPTS) {
          states.push({ count: existing.count, resetAt: existing.resetAt })
          continue
        }

        const nextCount = existing.count + 1
        const updatedResetAt = nextCount >= MAX_ATTEMPTS ? nextResetAt : existing.resetAt
        await tx.loginAttempt.update({
          where: { ip: key },
          data: { count: nextCount, resetAt: updatedResetAt },
        })
        states.push({ count: nextCount, resetAt: updatedResetAt })
      }

      return states
    })

    let maxLockedSeconds = 0
    let minRemainingAttempts = MAX_ATTEMPTS

    for (const state of updatedStates) {
      if (state.count >= MAX_ATTEMPTS) {
        const remainingSeconds = Math.max(1, Math.ceil((state.resetAt.getTime() - nowMs) / 1000))
        maxLockedSeconds = Math.max(maxLockedSeconds, remainingSeconds)
      } else {
        minRemainingAttempts = Math.min(minRemainingAttempts, Math.max(0, MAX_ATTEMPTS - state.count))
      }
    }

    if (maxLockedSeconds > 0) {
      return { locked: true, remainingSeconds: maxLockedSeconds, remainingAttempts: 0 }
    }

    return { locked: false, remainingSeconds: 0, remainingAttempts: minRemainingAttempts }
  } catch (err) {
    console.error('recordFailedAttempt Error:', err)
    return { locked: false, remainingSeconds: 0, remainingAttempts: 0 }
  }
}

export async function resetLoginAttempts(ip: string, email?: string) {
  try {
    const keys = buildTargetKeys(ip, email)
    await prisma.loginAttempt.deleteMany({ where: { ip: { in: keys } } })
  } catch {
    // ignore if not found
  }
}
