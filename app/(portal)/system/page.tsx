import { Heading } from '@/components/common'
import { SystemStatusPage } from '@/components/system-status'

export const metadata = { title: 'System · Shotclock' }

// Error alert emails link here with ?reference=ERR-XXXXXXXX.
export default async function SystemPage({ searchParams }: { searchParams: Promise<{ reference?: string | string[] }> }) {
  const { reference } = await searchParams
  const initial = typeof reference === 'string' && /^ERR-[0-9A-F]{8}$/i.test(reference) ? reference.toUpperCase() : ''
  return (
    <>
      <Heading title="System" description="API and database health, and unexpected errors grouped by cause." />
      <SystemStatusPage initialReference={initial} />
    </>
  )
}
