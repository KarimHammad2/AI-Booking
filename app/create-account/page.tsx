import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthScreen } from '@/components/auth-screen'

export const metadata: Metadata = {
  title: 'Create account · Daymark',
  description: 'Create a Daymark workspace for your business.',
}

export default function CreateAccountPage() {
  return <Suspense><AuthScreen mode="create-account" /></Suspense>
}
