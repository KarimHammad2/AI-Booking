import type { Metadata } from 'next'
import { Suspense } from 'react'
import { AuthScreen } from '@/components/auth-screen'

export const metadata: Metadata = {
  title: 'Reset password · Daymark',
}

export default function ResetPasswordPage() {
  return <Suspense><AuthScreen mode="reset" /></Suspense>
}
