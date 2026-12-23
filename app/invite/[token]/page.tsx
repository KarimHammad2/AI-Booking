'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'

export default function InvitePage() {
  const params = useParams<{ token: string }>()
  const router = useRouter()
  const [error, setError] = React.useState('')

  const accept = async () => {
    const response = await fetch('/api/app/invite', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token: params.token }),
    })
    const payload = await response.json()
    if (!response.ok) {
      setError(payload?.error?.message ?? 'This invitation could not be accepted.')
      return
    }
    router.push('/dashboard')
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8 sm:px-6">
      <div className="w-full max-w-md rounded-[18px] border bg-white p-5 text-center sm:p-8">
        <h1 className="text-2xl font-semibold">Join this business</h1>
        <p className="mt-2 text-sm text-muted-foreground">Accept the invitation with the email address it was sent to.</p>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        <Button className="mt-6" onClick={() => void accept()}>Accept invitation</Button>
      </div>
    </main>
  )
}
