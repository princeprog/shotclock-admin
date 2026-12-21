'use client'

import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Search } from 'lucide-react'
import { toast } from 'sonner'
import { DateStamp, Modal, Panel, Result, Status, SubmitForm } from '@/components/common'
import { Records } from '@/components/directory'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { api, useResource } from '@/lib/client'
import { errorParams, errorViews, sources, uptime, type ErrorGroup, type SystemStatus } from '@/lib/system'

export function Health({ data }: { data: SystemStatus }) {
  const facts: [string, ReactNode][] = [
    ['API', <Status key="api" value="Reachable" />],
    ['Database', data.database.ok ? `Available · ${data.database.latencyMs} ms` : <span key="db" className="font-medium text-destructive">Unavailable</span>],
    ['Latest migration', data.latestMigration ?? 'Unknown. Grant the runtime role SELECT on kysely_migration to show it.'],
    ['Release', data.release ?? 'Not set (SHOTCLOCK_RELEASE)'],
    ['Running since', <span key="start"><DateStamp value={data.startedAt} time /> · {uptime(data.uptimeSeconds)}</span>],
    ['Open error groups', data.openErrors ?? 'Unknown'],
    ['Checked', <DateStamp key="checked" value={data.checkedAt} time />],
  ]
  return (
    <dl className="facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="wrap-anywhere">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

export function ErrorDetails({ group }: { group: ErrorGroup }) {
  return (
    <div className="grid min-w-0 gap-4 text-sm wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>{group.name}</strong>
        <Status value={group.resolved_at ? 'Resolved' : 'Open'} />
      </div>
      <p className="whitespace-pre-wrap">{group.message}</p>
      <dl className="grid gap-2">
        <div><dt className="text-muted-foreground">Where</dt><dd>{sources[group.source]} · {group.route}{group.status ? ` · HTTP ${group.status}` : ''}</dd></div>
        <div><dt className="text-muted-foreground">Occurrences</dt><dd>{group.count.toLocaleString('en-US')}</dd></div>
        <div><dt className="text-muted-foreground">First seen</dt><dd><DateStamp value={group.first_seen_at} time /></dd></div>
        <div><dt className="text-muted-foreground">Last seen</dt><dd><DateStamp value={group.last_seen_at} time /></dd></div>
        {group.resolved_at && <div><dt className="text-muted-foreground">Resolved</dt><dd><DateStamp value={group.resolved_at} time />{group.resolved_by ? ' · ' + group.resolved_by : ''}</dd></div>}
      </dl>
      {group.stack && (
        <section className="grid gap-2 border-t pt-4">
          <h2 className="font-medium">Stack trace</h2>
          <pre className="max-h-80 overflow-auto rounded-lg bg-muted p-3 text-xs leading-relaxed whitespace-pre">{group.stack}</pre>
        </section>
      )}
    </div>
  )
}

function Details({ group, close }: { group: ErrorGroup; close: () => void }) {
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  async function resolve() {
    await api(`errors/${group.id}/resolve`, {})
    await client.invalidateQueries({ queryKey: ['admin'] })
    toast.success(`${group.reference} marked as resolved. It reopens if it happens again.`)
    close()
  }
  return (
    <Modal title={group.reference} side="right" close={close} busy={busy}>
      <ErrorDetails group={group} />
      {!group.resolved_at && (
        <div className="mt-5 border-t pt-5">
          <p className="mb-3 text-sm text-muted-foreground">Resolve the group once a fix is released. If the error happens again, it reopens and you get another alert.</p>
          <SubmitForm submit={resolve} label="Mark resolved" cancel={close} busyChanged={setBusy} />
        </div>
      )}
    </Modal>
  )
}

function ErrorGroups({ initialReference }: { initialReference: string }) {
  const [filters, setFilters] = useState({ status: initialReference ? 'all' : 'open', source: '', reference: initialReference, page: 1 })
  const [reference, setReference] = useState(initialReference)
  const [selected, select] = useState<ErrorGroup | null>(null)
  const params = errorParams(filters)
  const groups = useQuery({
    queryKey: ['admin', 'errors', params.toString()],
    queryFn: ({ signal }) => api<{ items: ErrorGroup[]; hasMore: boolean }>('errors?' + params, undefined, 'GET', signal),
    gcTime: 0,
  })
  const change = (next: Partial<typeof filters>) => setFilters({ ...filters, ...next, page: next.page ?? 1 })
  return (
    <section className="panel" aria-label="Error groups">
      <div className="flex flex-wrap items-end gap-3 border-b p-4">
        <div className="controls">
          <label htmlFor="error-status">
            Show
            <NativeSelect id="error-status" value={filters.status} onChange={(event) => change({ status: event.target.value })}>
              {Object.entries(errorViews).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect>
          </label>
          <label htmlFor="error-source">
            Source
            <NativeSelect id="error-source" value={filters.source} onChange={(event) => change({ source: event.target.value })}>
              <NativeSelectOption value="">All sources</NativeSelectOption>
              {Object.entries(sources).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect>
          </label>
          <form role="search" className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); change({ reference }) }}>
            <label htmlFor="error-reference">
              Reference
              <Input id="error-reference" value={reference} placeholder="ERR-1A2B3C4D" pattern="[Ee][Rr][Rr]-[0-9A-Fa-f]{8}" title="ERR- followed by eight characters" onChange={(event) => setReference(event.target.value)} />
            </label>
            <Button type="submit" variant="outline" aria-label="Find reference"><Search /></Button>
          </form>
        </div>
        <Button variant="outline" onClick={() => void groups.refetch()} disabled={groups.isFetching}>
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      </div>
      <Result query={groups}>
        {(data) => (
          <>
            <Records
              title="Error groups"
              items={data.items}
              columns={[
                ['Error', (group) => <>{group.name}: {group.message.length > 90 ? group.message.slice(0, 89) + '…' : group.message}<small>{group.reference}</small></>],
                ['Where', (group) => <>{sources[group.source]}<small>{group.route}</small></>],
                ['Occurrences', (group) => group.count.toLocaleString('en-US')],
                ['Last seen', (group) => <DateStamp value={group.last_seen_at} time />],
                ['Status', (group) => <Status value={group.resolved_at ? 'Resolved' : 'Open'} />],
                ['Action', (group) => (
                  <Button variant="outline" size="sm" aria-haspopup="dialog" onClick={() => select(group)}>
                    Details<span className="sr-only"> for {group.reference}</span>
                  </Button>
                )],
              ]}
            />
            <div className="flex flex-wrap items-center gap-2 border-t px-4 py-3">
              <p className="mr-auto text-sm text-muted-foreground" role="status">Page {filters.page} · Most recent first</p>
              <Button size="sm" variant="outline" disabled={filters.page === 1} onClick={() => change({ page: filters.page - 1 })}>Previous</Button>
              <Button size="sm" variant="outline" disabled={!data.hasMore} onClick={() => change({ page: filters.page + 1 })}>Next</Button>
            </div>
          </>
        )}
      </Result>
      {selected && <Details group={selected} close={() => select(null)} />}
    </section>
  )
}

export function SystemStatusPage({ initialReference = '' }: { initialReference?: string }) {
  const health = useResource<SystemStatus>('system')
  return (
    <>
      <Panel title="Health" action={<Button variant="outline" size="sm" onClick={() => void health.refetch()} disabled={health.isFetching}><RefreshCw data-icon="inline-start" />Check again</Button>}>
        <Result query={health}>{(data) => <Health data={data} />}</Result>
      </Panel>
      <ErrorGroups initialReference={initialReference} />
    </>
  )
}
