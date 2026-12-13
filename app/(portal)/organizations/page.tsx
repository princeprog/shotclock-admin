'use client'
import { Directory } from '@/components/directory'
import { NewOrganization } from '@/components/actions'
import { Heading, Status, DateStamp } from '@/components/common'
import { OrgLink } from '@/components/records'
import type { Org } from '@/lib/models'

export default function Organizations() {
  return (
    <>
      <Heading title="Organizations" description="Manage owners, access and publication status.">
        <NewOrganization />
      </Heading>
      <Directory<Org>
        resource="organizations"
        title="Organizations"
        columns={[
          ['Organization', (org) => <OrgLink id={org.id} name={org.name} />],
          ['Status', (org) => <Status value={org.status} />],
          [
            'Owner',
            (org) => (
              <>
                {org.ownerName}
                <small>{org.ownerEmail}</small>
              </>
            ),
          ],
          ['Leagues', (org) => org.leagueCount],
          ['Created', (org) => <DateStamp value={org.createdAt} />],
        ]}
      />
    </>
  )
}
