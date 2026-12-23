import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { safeNextPath } from '@/lib/server/auth'

export async function GET(request: Request) {
  const url = new URL(request.url)
  const code = url.searchParams.get('code')
  const next = safeNextPath(url.searchParams.get('next'))
  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (error) {
      const signIn = new URL('/sign-in', url.origin)
      signIn.searchParams.set('error', 'That sign-in link is invalid or has expired.')
      if (next !== '/dashboard') signIn.searchParams.set('next', next)
      return NextResponse.redirect(signIn)
    }
  }
  return NextResponse.redirect(new URL(next, url.origin))
}
