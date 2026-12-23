import { NextResponse } from 'next/server'
import { finishOAuth } from '@/lib/server/oauth'
import { dashboardIntegrationsUrl } from '@/lib/server/http'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const state = url.searchParams.get('state')
  if (!code || !state) return NextResponse.redirect(dashboardIntegrationsUrl('Google Calendar could not be connected.'))
  try {
    await finishOAuth('google', code, state)
    return NextResponse.redirect(dashboardIntegrationsUrl())
  } catch {
    return NextResponse.redirect(dashboardIntegrationsUrl('Google Calendar could not be connected.'))
  }
}
