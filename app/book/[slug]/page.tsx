import DaymarkWidget from '@/components/daymark-widget'

export default async function WorkspaceBookingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <DaymarkWidget slug={slug} />
}
