import LiveBookingWidget from '@/components/live-booking-widget'
import DaymarkWidget from '@/components/daymark-widget'

export default async function WorkspaceBookingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  if (slug === 'willow-nursery') return <DaymarkWidget slug="willow-nursery" />
  return <LiveBookingWidget slug={slug} />
}
