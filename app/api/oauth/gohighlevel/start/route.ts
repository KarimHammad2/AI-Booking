import { NextResponse } from 'next/server'
import { startOAuth } from '@/lib/server/oauth'
import { dashboardIntegrationsUrl } from '@/lib/server/http'
import { DaymarkError } from '@/lib/server/errors'

export async function GET(request: Request) {
  try {
    const workspaceId = new URL(request.url).searchParams.get('workspaceId') ?? ''
    const url = await startOAuth('gohighlevel', workspaceId)
    return NextResponse.redirect(url)
  } catch (error) {
    const message = error instanceof DaymarkError ? error.message : 'GoHighLevel could not be connected.'
    return NextResponse.redirect(dashboardIntegrationsUrl(message))
  }
}
