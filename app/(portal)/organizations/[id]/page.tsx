'use client'

import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Heading, Panel, Result, Status, DateStamp, Blank } from '@/components/common'
import { ActionButton, InviteActions } from '@/components/actions'
import { ActivityLog, Delivery } from '@/components/records'
import { Records } from '@/components/directory'
import { orgActions } from '@/lib/actions'
import { useResource } from '@/lib/client'
import type { OrgDetail, League, Access } from '@/lib/models'

function Overview({ org }: { org: OrgDetail }) {
  return (
    <div className="grid gap-5">
      <dl className="panel grid grid-cols-2 gap-5 p-5 md:grid-cols-4">
        {(
          [
            ['Leagues', org.leagueCount],
            ['Seasons', org.seasonCount],
            ['Teams', org.teamCount],
            ['Players', org.playerCount],
          ] as const
        ).map(([name, count]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd className="text-2xl font-semibold">{count}</dd>
          </div>
        ))}
      </dl>
      <Panel title="Organization details">
        <dl className="facts">
          <div>
            <dt>Owner</dt>
            <dd>
              {org.ownerName || 'No name provided'} · {org.ownerEmail}
            </dd>
          </div>
          <div>
            <dt>Created</dt>
            <dd>
              <DateStamp value={org.createdAt} time />
            </dd>
          </div>
          {org.suspendedAt && (
            <div>
              <dt>Suspended</dt>
              <dd>
                <DateStamp value={org.suspendedAt} time />
                <small>{org.suspensionReason}</small>
              </dd>
            </div>
          )}
          {org.archivedAt && (
            <div>
              <dt>Archived</dt>
              <dd>
                <DateStamp value={org.archivedAt} time />
              </dd>
            </div>
          )}
        </dl>
      </Panel>
      <Panel title="Organization actions">
        <div className="flex flex-wrap gap-2 p-5">
          {orgActions[org.status].map((kind) => (
            <ActionButton key={kind} action={{ kind, org }} />
          ))}
        </div>
      </Panel>
    </div>
  )
}
function Leagues({ org }: { org: OrgDetail }) {
  const query = useResource<{ items: League[] }>('organizations/' + org.id + '/leagues')
  return (
    <Panel title="Leagues">
      <Result query={query}>
        {(data) => (
          <Records
            title="Leagues"
            items={data.items}
            columns={[
              ['League', (league) => league.name],
              ['Seasons', (league) => league.seasonCount],
              [
                'Public pages',
                (league) => (
                  <Status
                    value={!league.published ? 'unpublished' : org.archivedAt ? 'hidden' : 'published'}
                  />
                ),
              ],
            ]}
          />
        )}
      </Result>
    </Panel>
  )
}
function AccessTab({ org }: { org: OrgDetail }) {
  const query = useResource<Access>('organizations/' + org.id + '/access')
  return (
    <Result query={query}>
      {({ owner, transfer, scorekeepers, administrators }) => (
        <div className="grid gap-5">
          <Panel
            title="Owner"
            action={
              !transfer &&
              org.status !== 'archived' && <ActionButton action={{ kind: 'transfer', org }} />
            }
          >
            <p className="p-5">
              {owner.name || 'No name provided'}
              <small>{owner.email}</small>
            </p>
            {transfer && (
              <div className="grid gap-3 border-t p-5">
                <h3>Pending transfer</h3>
                <div>
                  {transfer.email} <Delivery invite={transfer} />
                  <small>
                    Expires <DateStamp time value={transfer.expiresAt} />
                  </small>
                </div>
                <InviteActions invite={transfer} />
              </div>
            )}
          </Panel>
          <Panel title="Organization administrators">
            {administrators.length ? (
              <ul className="rows">
                {administrators.map((person) => (
                  <li key={person.userId}>
                    <div>
                      {person.name || 'No name provided'}
                      <small>{person.email}</small>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <Blank>No organization administrators assigned</Blank>
            )}
          </Panel>
          <Panel title="Scorekeepers">
            {scorekeepers.length ? (
              <ul className="rows">
                {scorekeepers.map((person) => (
                  <li key={person.leagueId + person.userId}>
                    <div>
                      {person.name || 'No name provided'}
                      <small>{person.email}</small>
                    </div>
                    {person.leagueName}
                  </li>
                ))}
              </ul>
            ) : (
              <Blank>No scorekeepers assigned</Blank>
            )}
          </Panel>
        </div>
      )}
    </Result>
  )
}
const sections = ['Overview', 'Leagues', 'Access', 'Activity']

export default function Organization() {
  const { id } = useParams<{ id: string }>()
  const current = useSearchParams().get('tab')
  const query = useResource<OrgDetail>('organizations/' + encodeURIComponent(id))
  return (
    <>
      <Link href="/organizations" className="text-link flex w-fit items-center gap-2">
        <ArrowLeft className="size-4" />
        Organizations
      </Link>
      <Result query={query}>
        {(org) => (
          <>
            <Heading title={org.name}>
              <Status value={org.status} />
            </Heading>
            <Tabs
              value={sections.find((s) => s === current) || 'Overview'}
              onValueChange={(value) =>
                window.history.pushState(null, '', window.location.pathname + '?tab=' + value)
              }
            >
              <div className="overflow-x-auto border-b pb-1">
                <TabsList variant="line" aria-label="Organization sections">
                  {sections.map((section) => (
                    <TabsTrigger key={section} value={section}>
                      {section}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>
              <TabsContent className="pt-3" value="Overview">
                <Overview org={org} />
              </TabsContent>
              <TabsContent className="pt-3" value="Leagues">
                <Leagues org={org} />
              </TabsContent>
              <TabsContent className="pt-3" value="Access">
                <AccessTab org={org} />
              </TabsContent>
              <TabsContent className="pt-3" value="Activity">
                <ActivityLog organizationId={org.id} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </Result>
    </>
  )
}
