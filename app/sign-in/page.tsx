import type { Metadata } from 'next'
import { AuthScreen } from '@/components/auth-screen'

export const metadata: Metadata = {
  title: 'Sign in · Daymark',
  description: 'Sign in to your Daymark workspace.',
}

export default function SignInPage() {
  return <AuthScreen mode="sign-in" />
}
