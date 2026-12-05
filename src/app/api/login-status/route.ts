import { NextResponse } from 'next/server'
import { extractClientIp } from '@/lib/client-ip'
import { checkLoginAttempt } from '@/lib/login-rate-limit'
import { logServerError } from '@/lib/errors'

export async function GET(request: Request) {
  try {
    const ip = extractClientIp(request.headers)
    const result = await checkLoginAttempt(ip)
    return NextResponse.json(result)
  } catch (err) {
    logServerError('api.login-status', err)
    return NextResponse.json(
      { locked: false, remainingAttempts: 5, remainingSeconds: 0 },
      { status: 200 }
    )
  }
}
