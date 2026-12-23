import { NextResponse } from 'next/server'
import { disconnectProvider } from '@/lib/server/oauth'
import { dashboardIntegrationsUrl } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'
import { assertSameOrigin } from '@/lib/server/http'

export async function GET() {
  return NextResponse.json({ error: { code: 'validation_error', message: 'Disconnect requires a POST from the dashboard.' } }, { status: 405 })
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request)
    const body = await request.json() as { workspaceId?: string }
    await disconnectProvider('google', String(body.workspaceId ?? ''))
    return NextResponse.json({ ok: true })
  } catch (error) {
    const message = error instanceof DaymarkError ? error.message : 'Google Calendar could not be disconnected.'
    return NextResponse.json({ error: { message } }, { status: 400 })
  }
}
