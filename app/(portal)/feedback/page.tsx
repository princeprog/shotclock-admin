import { Heading } from '@/components/common'
import { FeedbackQueue } from '@/components/feedback-queue'

export const metadata = { title: 'Feedback · Shotclock' }

// Notification emails link here with ?reference=FB-XXXXXXXX.
export default async function FeedbackPage({ searchParams }: { searchParams: Promise<{ reference?: string | string[] }> }) {
  const { reference } = await searchParams
  const initial = typeof reference === 'string' && /^FB-[0-9A-F]{8}$/i.test(reference) ? reference.toUpperCase() : ''
  return (
    <>
      <Heading title="Feedback" description="Pilot problems, suggestions and questions. Reply, set a priority and track each item to a resolution." />
      <FeedbackQueue initialReference={initial} />
    </>
  )
}
