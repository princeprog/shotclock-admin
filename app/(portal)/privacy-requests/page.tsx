import { Heading } from '@/components/common'
import { PrivacyQueue } from '@/components/privacy-queue'

export const metadata = { title: 'Privacy requests · Shotclock' }

export default function PrivacyPage() {
  return (
    <>
      <Heading
        title="Privacy requests"
        description="Check identity and authority before disclosing, changing or removing records."
      />
      <PrivacyQueue />
    </>
  )
}
