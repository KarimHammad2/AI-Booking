import LiveBookingWidget from '@/components/live-booking-widget'
import DaymarkWidget from '@/components/daymark-widget'

export default async function EmbedPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (slug === 'willow-nursery') return <DaymarkWidget slug="willow-nursery" embed />
  return <LiveBookingWidget slug={slug} embed />
}
