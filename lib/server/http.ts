import { NextResponse } from 'next/server'
import { DaymarkError, errorBody } from '@/lib/server/errors'
import { createAdminClient } from '@/lib/supabase/admin'

export function requestId(request: Request) {
  return request.headers.get('x-request-id') || crypto.randomUUID()
}

export function json(data: unknown, status = 200, id?: string) {
  return NextResponse.json(data, { status, headers: id ? { 'x-request-id': id } : undefined })
}

export function fail(error: unknown, id: string) {
  const status = error instanceof DaymarkError ? error.status : 500
  return NextResponse.json(errorBody(error, id), { status, headers: { 'x-request-id': id } })
}

export async function rateLimit(key: string, limit = 60, windowSeconds = 60) {
  const admin = createAdminClient()
  const { data, error } = await admin.rpc('daymark_rate_limit', { p_key: key, p_limit: limit, p_window_seconds: windowSeconds })
  if (error || data === false) throw new DaymarkError('rate_limited', 'Too many requests. Try again shortly.')
}

export function appOrigin() {
  if (process.env.NEXT_PUBLIC_APP_ORIGIN) return process.env.NEXT_PUBLIC_APP_ORIGIN.replace(/\/$/, '')
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (production) return `https://${production.replace(/^https?:\/\//, '')}`
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL.replace(/^https?:\/\//, '')}`
  return 'http://localhost:3000'
}

export function dashboardIntegrationsUrl(notice?: string) {
  const url = new URL('/dashboard', appOrigin())
  url.searchParams.set('integrations', '1')
  if (notice) url.searchParams.set('notice', notice)
  return url.toString()
}

export function corsHeaders(request: Request) {
  const origin = request.headers.get('origin')
  return {
    'Access-Control-Allow-Origin': origin || appOrigin(),
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'content-type, authorization, idempotency-key, x-daymark-transport, x-daymark-status-token, x-daymark-widget-session, x-daymark-run-id, x-request-id',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  }
}

export function withCors(response: NextResponse, request: Request) {
  const headers = corsHeaders(request)
  Object.entries(headers).forEach(([key, value]) => response.headers.set(key, value))
  return response
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin) return
  const allowed = new URL(appOrigin()).origin
  if (origin !== allowed && !origin.startsWith('http://localhost') && !origin.startsWith('http://127.0.0.1')) {
    throw new DaymarkError('forbidden', 'This request origin is not allowed.')
  }
}
