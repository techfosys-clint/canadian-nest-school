import crypto from 'crypto'
import { normalizePhone } from '@/lib/phone'

export function generateOtp(): string {
  return crypto.randomInt(100000, 999999).toString()
}

export function hashOtp(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex')
}

export function buildOtpMessage(otp: string): string {
  return `[ Canadian Nest School ]\n\nYour verification code is: ${otp}\n\nPlease do not share this code with anyone. Valid for 5 minutes.`
}

/*
 * SMS through Foxses Cloud — https://cloud.foxses.com/docs
 *
 * Settings (Coolify / .env.local):
 *   FOXSES_API_KEY    required — the fxc_live_… key from Dashboard → API keys
 *   FOXSES_SENDER_ID  optional — an approved sender name (masking); leave
 *                     empty to send from a regular number
 *   FOXSES_BASE_URL   optional — defaults to https://cloud.foxses.com/api/v1/sms
 *
 * Only ever called from the server: the key must never reach a browser.
 */

const DEFAULT_BASE_URL = 'https://cloud.foxses.com/api/v1/sms'

/** Give up on the SMS provider after this long, so visitors are not left waiting. */
const SMS_TIMEOUT_MS = 15_000

/** Wait before the single retry when Foxses says the route is busy. */
const ROUTE_BUSY_RETRY_MS = 1_000

type FoxsesResult = {
  status: number
  data: {
    success?: boolean
    status?: string
    message_id?: string
    error?: { code?: string; message?: string; details?: unknown }
  } | null
}

async function callFoxses(path: '/send', body: Record<string, unknown>): Promise<FoxsesResult | null> {
  const apiKey = process.env.FOXSES_API_KEY?.trim()
  if (!apiKey) {
    console.error('SMS not sent: FOXSES_API_KEY is not configured.')
    return null
  }
  const baseUrl = (process.env.FOXSES_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '')

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(SMS_TIMEOUT_MS),
    })
    return { status: res.status, data: await res.json().catch(() => null) }
  } catch (error) {
    console.error('SMS not sent: could not reach Foxses Cloud:', error)
    return null
  }
}

/**
 * Sends one SMS. Returns true once Foxses has accepted it (including status
 * "unknown", which may still arrive). Failures are logged with the Foxses
 * error code (e.g. INSUFFICIENT_BALANCE, IP_NOT_ALLOWED) and return false.
 */
export async function sendSms(phone: string, message: string): Promise<boolean> {
  const senderId = process.env.FOXSES_SENDER_ID?.trim()
  const body: Record<string, unknown> = {
    recipient: normalizePhone(phone),
    message,
    ...(senderId ? { sender_id: senderId } : {}),
  }

  let result = await callFoxses('/send', body)
  // "The route is busy. Retry shortly" — the failed attempt is refunded.
  if (result?.data?.error?.code === 'ROUTE_BUSY') {
    await new Promise((resolve) => setTimeout(resolve, ROUTE_BUSY_RETRY_MS))
    result = await callFoxses('/send', body)
  }
  if (!result) return false

  if (result.status >= 200 && result.status < 300 && result.data?.success === true) {
    return true
  }

  const error = result.data?.error
  console.error(
    `SMS not sent: Foxses Cloud answered ${result.status} ${error?.code ?? 'UNKNOWN_ERROR'}`,
    error?.message ?? '',
    error?.details ?? '',
  )
  return false
}

/**
 * Sends a verification code again. Every resend carries a newly generated
 * code, so it is a normal send (Foxses' own /resend repeats the old text).
 */
export async function resendSms(phone: string, message: string): Promise<boolean> {
  return sendSms(phone, message)
}
