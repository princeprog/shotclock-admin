'use client'
import Link from 'next/link'
import {
  Archive,
  ArrowUpRight,
  Building2,
  CalendarDays,
  CircleCheck,
  CirclePause,
  Mail,
  MessageSquare,
  TriangleAlert,
  Trophy,
  Users,
} from 'lucide-react'
import { Heading, Panel, Result, Status, Blank, DateStamp } from '@/components/common'
import { Recipient, Delivery, OrgLink } from '@/components/records'
import { NewOrganization } from '@/components/actions'
import { humanize } from '@/lib/directory'
import { useResource } from '@/lib/client'
import type { Dashboard } from '@/lib/models'

function ViewAll({ href, name }: { href: string; name: string }) {
  return (
    <Link
      className="text-link inline-flex items-center gap-1 text-xs"
      href={href}
      aria-label={'View all ' + name}
    >
      View all <ArrowUpRight className="size-3.5" />
    </Link>
  )
}
// Work waiting for the operator, shown above the platform totals.
function Attention({ data: d }: { data: Dashboard }) {
  const items = [
    ['Feedback awaiting a reply', d.feedbackAwaiting, MessageSquare, '/feedback'],
    ['Open error groups', d.openErrors, TriangleAlert, '/system'],
  ] as const
  return (
    <section aria-label="Needs attention" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map(([name, value, Icon, href]) => (
        <Link className="metric panel group" href={href} key={name}>
          <span className="flex items-center justify-between gap-2">
            <Icon className={'size-5 ' + (value ? 'text-brand' : 'text-muted-foreground')} />
            <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-foreground" />
          </span>
          <strong className="mt-3 block text-3xl font-semibold tracking-tight tabular-nums">{value.toLocaleString('en-US')}</strong>
          <span className="text-muted-foreground">{name}</span>
        </Link>
      ))}
    </section>
  )
}

function Summary({ data: d }: { data: Dashboard }) {
  const metrics = [
    ['Organizations', d.totalOrganizations, Building2, '/organizations'],
    ['Users', d.totalUsers, Users, '/users'],
    ['Leagues', d.totalLeagues, Trophy, '/organizations', 'Browse league counts by organization'],
    [
      'Active seasons',
      d.activeSeasons,
      CalendarDays,
      '/organizations?status=active',
      'Browse active organizations',
    ],
    ['Active organizations', d.activeOrganizations, CircleCheck, '/organizations?status=active'],
    ['Suspended', d.suspendedOrganizations, CirclePause, '/organizations?status=suspended'],
    ['Archived', d.archivedOrganizations, Archive, '/organizations?status=archived'],
    ['Pending invitations', d.pendingInvitations, Mail, '/invitations?status=pending'],
  ] as const
  return (
    <>
      <Attention data={d} />
      <section aria-label="Platform totals" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map(([name, value, Icon, href, hint]) => (
          <Link className="metric panel group" href={href} key={name} title={hint}>
            <span className="flex items-center justify-between gap-2">
              <Icon className="size-5 text-brand" />
              <ArrowUpRight className="size-4 text-muted-foreground group-hover:text-foreground" />
            </span>
            <strong className="mt-3 block text-3xl font-semibold tracking-tight tabular-nums">
              {value.toLocaleString('en-US')}
            </strong>
            <span className="text-muted-foreground">{name}</span>
            {hint && <span className="sr-only"> · {hint}</span>}
          </Link>
        ))}
      </section>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <Panel
          title="Recent organizations"
          action={<ViewAll href="/organizations?sort=createdAt&order=desc" name="organizations" />}
        >
          {d.recentOrganizations.length ? (
            <ul className="rows">
              {d.recentOrganizations.map((org) => (
                <li key={org.id}>
                  <div>
                    <OrgLink {...org} />
                    <small>
                      {org.leagueCount} {org.leagueCount === 1 ? 'league' : 'leagues'} ·{' '}
                      <DateStamp value={org.createdAt} />
                    </small>
                  </div>
                  <Status value={org.status} />
                </li>
              ))}
            </ul>
          ) : (
            <Blank>No organizations yet</Blank>
          )}
        </Panel>
        <Panel
          title="Pending invitations"
          action={<ViewAll href="/invitations?status=pending" name="pending invitations" />}
        >
          {d.invitations.length ? (
            <ul className="rows">
              {d.invitations.map((invite) => (
                <li key={invite.id}>
                  <Recipient invite={invite} />
                  <Delivery invite={invite} />
                </li>
              ))}
            </ul>
          ) : (
            <Blank>No pending invitations</Blank>
          )}
        </Panel>
      </div>
      <Panel title="Recent activity" action={<ViewAll href="/activity" name="activity" />}>
        {d.activity.length ? (
          <ul className="rows">
            {d.activity.map((event) => (
              <li key={event.id}>
                <div>
                  <strong>{humanize(event.action)}</strong>
                  {event.organizationName && (
                    <>
                      {' '}
                      · <OrgLink id={event.organizationId} name={event.organizationName} />
                    </>
                  )}
                  <small>{event.actor}</small>
                </div>
                <small>
                  <DateStamp value={event.createdAt} time />
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <Blank>No recent activity</Blank>
        )}
      </Panel>
    </>
  )
}
export default function DashboardPage() {
  const query = useResource<Dashboard>('dashboard')
  return (
    <>
      <Heading title="Dashboard" description="Platform overview and recent changes.">
        <NewOrganization />
      </Heading>
      <Result query={query}>{(data) => <Summary data={data} />}</Result>
    </>
  )
}
