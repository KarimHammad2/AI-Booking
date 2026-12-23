import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const protectedPrefixes = ['/dashboard', '/onboarding', '/invite']

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return supabaseResponse

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options))
        Object.entries(headers).forEach(([header, value]) => supabaseResponse.headers.set(header, value))
      },
    },
  })

  const { data } = await supabase.auth.getClaims()
  let signedIn = Boolean(data?.claims?.sub)
  const path = request.nextUrl.pathname
  const needsAuth = protectedPrefixes.some(prefix => path === prefix || path.startsWith(`${prefix}/`))
  if (signedIn && (needsAuth || path === '/sign-in' || path === '/create-account')) {
    const { data: userData } = await supabase.auth.getUser()
    signedIn = Boolean(userData.user)
  }

  if (!signedIn && needsAuth) {
    const redirect = request.nextUrl.clone()
    redirect.pathname = '/sign-in'
    redirect.searchParams.set('next', path)
    const response = NextResponse.redirect(redirect)
    supabaseResponse.cookies.getAll().forEach(cookie => response.cookies.set(cookie))
    return response
  }

  if (path.startsWith('/api/v1') || path.startsWith('/mcp/') || path.startsWith('/api/analytics')) {
    const origin = request.headers.get('origin')
    if (request.method === 'OPTIONS') {
      const preflight = new NextResponse(null, { status: 204 })
      if (origin) preflight.headers.set('Access-Control-Allow-Origin', origin)
      preflight.headers.set('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS')
      preflight.headers.set('Access-Control-Allow-Headers', 'content-type, authorization, idempotency-key, x-daymark-transport, x-daymark-status-token, x-daymark-widget-session, x-daymark-run-id, x-request-id, mcp-session-id, mcp-protocol-version')
      preflight.headers.set('Vary', 'Origin')
      return preflight
    }
    if (origin) supabaseResponse.headers.set('Access-Control-Allow-Origin', origin)
    supabaseResponse.headers.set('Vary', 'Origin')
  }

  if (signedIn && (path === '/sign-in' || path === '/create-account')) {
    const redirect = request.nextUrl.clone()
    redirect.pathname = '/dashboard'
    redirect.search = ''
    const response = NextResponse.redirect(redirect)
    supabaseResponse.cookies.getAll().forEach(cookie => response.cookies.set(cookie))
    return response
  }

  return supabaseResponse
}
