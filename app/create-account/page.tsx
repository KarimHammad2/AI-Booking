import type { Metadata } from 'next'
import { AuthScreen } from '@/components/auth-screen'

export const metadata: Metadata = {
  title: 'Create account · Daymark',
  description: 'Create a Daymark workspace for your business.',
}

export default function CreateAccountPage() {
  return <AuthScreen mode="create-account" />
}
