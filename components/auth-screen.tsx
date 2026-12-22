'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { DaymarkLogo, DaymarkMark, HillsArt } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
  )
}

export function AuthScreen({ mode }: { mode: 'sign-in' | 'create-account' }) {
  const router = useRouter()
  const [name, setName] = React.useState('Nick Williams')
  const [email, setEmail] = React.useState('nick@example.com')
  const [password, setPassword] = React.useState('demopassword')
  const [show, setShow] = React.useState(false)
  const [remember, setRemember] = React.useState(true)
  const [error, setError] = React.useState('')
  const creating = mode === 'create-account'

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (creating && !name.trim()) { setError('Enter your full name.'); return }
    if (!/^\S+@\S+\.\S+$/.test(email)) { setError('Enter a complete email address.'); return }
    if (creating && password.length < 12) { setError('Use at least 12 characters.'); return }
    if (!creating && password.length < 8) { setError('Enter the demo password to continue.'); return }
    router.push('/dashboard')
  }

  const continueWithGoogle = () => {
    router.push('/dashboard')
  }

  return (
    <main className="grid min-h-dvh lg:h-dvh lg:grid-cols-2 lg:overflow-hidden">
      <section className="relative hidden h-dvh overflow-hidden bg-[#EAF4EC] lg:block">
        <HillsArt className="pointer-events-none absolute bottom-0 left-0 block h-auto w-full" />
        <div className="absolute left-[72px] top-[65px] z-[2] flex items-center gap-2">
          <DaymarkMark className="size-[34px]" />
          <span className="text-[24px] font-bold tracking-[-1.24px]">Daymark</span>
        </div>
        <div className="absolute left-[56px] top-1/2 z-[2] w-[min(490px,calc(100%-96px))] -translate-y-1/2">
          <div className="pointer-events-none absolute -inset-x-8 -inset-y-10 rounded-[40px] bg-[#123f34]/78 blur-2xl" />
          <div className="relative flex flex-col gap-[17px] px-4">
            <h1 className="text-[48px] font-semibold leading-[55px] tracking-[-2.3px] text-white">One calendar for<br />every booking.</h1>
            <p className="text-[17px] leading-[27px] text-white">Stay on top of visits, calls and enquiries from your website and AI assistants.</p>
          </div>
        </div>
      </section>
      <section className="flex items-center justify-center bg-white px-6 py-12 lg:h-dvh lg:overflow-y-auto">
        <form className="flex w-full max-w-[400px] flex-col gap-[29px]" onSubmit={submit} noValidate>
          <div className="lg:hidden"><DaymarkLogo /></div>
          <div className="flex flex-col gap-[7px]">
            <h2 className="text-[30px] font-semibold leading-[38px] tracking-[-1.25px]">{creating ? 'Create your account' : 'Welcome back'}</h2>
            <p className="text-sm leading-[1.55] text-muted-foreground">{creating ? 'Set up a workspace for your business.' : 'Sign in to your Daymark workspace.'}</p>
          </div>
          <div className="flex flex-col gap-4">
            <Button className="h-[46px] w-full text-[14px]" type="button" variant="secondary" onClick={continueWithGoogle}>
              <GoogleMark />
              {creating ? 'Sign up with Google' : 'Continue with Google'}
            </Button>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
          </div>
          <div className="flex flex-col gap-5">
            {creating && <label className="flex flex-col gap-2 text-[13px] font-semibold">Full name<span className="relative block"><UserRound className="absolute left-[15px] top-[15px] size-4 text-[#63746F]" /><Input className="h-[46px] pl-[41px] pr-[15px] text-[13.5px]" value={name} onChange={event => setName(event.target.value)} autoComplete="name" aria-invalid={Boolean(error)} /></span></label>}
            <label className="flex flex-col gap-2 text-[13px] font-semibold">Work email<span className="relative block"><Mail className="absolute left-[15px] top-[15px] size-4 text-[#63746F]" /><Input className="h-[46px] pl-[41px] pr-[15px] text-[13.5px]" type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" aria-invalid={Boolean(error)} /></span></label>
            <label className="flex flex-col gap-2 text-[13px] font-semibold">Password<span className="relative block"><LockKeyhole className="absolute left-[15px] top-[15px] size-4 text-[#63746F]" /><Input className="h-[46px] px-[41px] text-[13.5px]" type={show ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} autoComplete={creating ? 'new-password' : 'current-password'} aria-invalid={Boolean(error)} /><button type="button" className="absolute right-[15px] top-[15px] text-muted-foreground" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(value => !value)}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></span></label>
            {creating && <p className="-mt-3 text-xs text-muted-foreground">Use at least 12 characters.</p>}
            {!creating && <div className="flex items-center justify-between text-[13px]"><label className="flex items-center gap-2"><input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} />Remember me</label><button type="button" className="font-semibold text-primary" onClick={() => setError('This demo uses the password already filled in. No reset email is sent.')}>Forgot password?</button></div>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <Button className="h-[46px] w-full text-[14px]" type="submit">{creating ? 'Create account' : 'Sign in'} <ArrowRight data-icon="inline-end" /></Button>
          <p className="text-center text-[13px] text-muted-foreground">{creating ? <>Already have an account? <Link href="/sign-in" className="font-semibold text-primary">Sign in</Link></> : <>New to Daymark? <Link href="/create-account" className="font-semibold text-primary">Create account</Link></>}</p>
        </form>
      </section>
    </main>
  )
}
