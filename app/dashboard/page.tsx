import type { Metadata } from 'next'
import DaymarkDashboard from '@/components/daymark-dashboard'

export const metadata: Metadata = {
  title: 'Daymark: Booking workspace',
  description: 'Bookings, leads and AI-assisted scheduling for service businesses.',
}

export default function DashboardPage() {
  return <DaymarkDashboard />
}
