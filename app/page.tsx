import type { Metadata } from 'next'
import { Newsreader } from 'next/font/google'
import { LandingPage } from '@/components/landing/landing-page'
import { isSignedIn } from '@/lib/server/auth'
import './landing/landing.css'

const newsreader = Newsreader({
  subsets: ['latin'],
  style: ['italic'],
  display: 'swap',
  variable: '--font-newsreader',
})

export const metadata: Metadata = {
  title: 'Daymark | Let AI agents book with your business',
  description: 'Connect your website to compatible AI agents. Let customers check availability, confirm an appointment and send their details to your team through Daymark.',
}

export default async function Home() {
  const signedIn = await isSignedIn()
  return (
    <div className={newsreader.variable}>
      <LandingPage signedIn={signedIn} />
    </div>
  )
}
