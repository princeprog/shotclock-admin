'use client'

import Link from 'next/link'
import { DateStamp, Status } from '@/components/common'
import { Directory } from '@/components/directory'
import { humanize } from '@/lib/directory'
import type { Activity, Invite } from '@/lib/models'

export function OrgLink({ id, name }: { id: string | null; name: string | null }) {
  if (!id) return name || '—'
  return (
    <Link className="text-link" href={'/organizations/' + encodeURIComponent(id)}>
      {name || 'View organization'}
    </Link>
  )
}
export function Recipient({ invite }: { invite: Invite }) {
  return (
    <div>
      <OrgLink id={invite.organizationId} name={invite.organizationName} />
      <small>{invite.email}</small>
    </div>
  )
}

export function ActivityLog({ organizationId }: { organizationId?: string }) {
  return (
    <Directory<Activity>
      resource="activity"
      title="Activity logs"
      organizationId={organizationId}
      columns={[
        [
          'Action',
          (item) => (
            <div>
              {humanize(item.action)}
              {item.metadata && Object.keys(item.metadata).length > 0 && (
                <details>
                  <summary>Details</summary>
                  <dl className="grid gap-2 py-2 text-xs">
                    {Object.entries(item.metadata).map(([key, value]) => (
                      <div key={key}>
                        <dt>{humanize(key)}</dt>
                        <dd>{typeof value === 'string' ? value : JSON.stringify(value)}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}
            </div>
          ),
        ],
        ['Actor', (item) => item.actor],
        ['Organization', (item) => <OrgLink id={item.organizationId} name={item.organizationName} />],
        ['Date', (item) => <DateStamp time value={item.createdAt} />],
      ]}
    />
  )
}
export function Delivery({ invite }: { invite: Invite }) {
  return <Status value={invite.deliveryStatus === 'pending' ? 'queued' : invite.deliveryStatus} />
}
