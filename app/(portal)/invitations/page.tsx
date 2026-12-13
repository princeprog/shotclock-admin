'use client'
import { Directory } from '@/components/directory'
import { InviteActions, NewOrganization } from '@/components/actions'
import { Heading, Status, DateStamp } from '@/components/common'
import { Recipient, Delivery } from '@/components/records'
import { humanize } from '@/lib/directory'
import type { Invite } from '@/lib/models'

export default function Invitations() {
  return (
    <>
      <Heading title="Invitations" description="Track owner invitations, transfers and email delivery.">
        <NewOrganization />
      </Heading>
      <Directory<Invite>
        resource="invitations"
        title="Invitations"
        columns={[
          ['Recipient', (item) => <Recipient invite={item} />],
          ['Type', (item) => humanize(item.type)],
          ['Status', (item) => <Status value={item.status} />],
          ['Delivery', (item) => <Delivery invite={item} />],
          ['Expires', (item) => <DateStamp time value={item.expiresAt} />],
          ['Actions', (item) => <InviteActions invite={item} />],
        ]}
      />
    </>
  )
}
