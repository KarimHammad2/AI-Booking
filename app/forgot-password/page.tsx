import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthScreen } from '@/components/auth-screen'

export const metadata: Metadata = {
  title: 'Forgot password · Daymark',
  description: 'Request a Daymark password reset link.',
}

export default function ForgotPasswordPage() {
  return <Suspense><AuthScreen mode="forgot" /></Suspense>
}
