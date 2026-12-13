import { Heading } from '@/components/common'
import { ActivityLog } from '@/components/records'

export default function Activity() {
  return (
    <>
      <Heading
        title="Activity logs"
        description="Review administrator actions and account events. Date filters include both days in UTC."
      />
      <ActivityLog />
    </>
  )
}
