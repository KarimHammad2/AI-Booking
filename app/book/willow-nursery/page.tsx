import type { Metadata } from 'next'
import DaymarkWidget from '@/components/daymark-widget'

export const metadata: Metadata = {
  title: 'Book an appointment · Willow Nursery',
  description: 'Choose a service and a time that works for you.',
}

export default function WillowNurseryBookingPage() {
  return <DaymarkWidget slug="willow-nursery" />
}
