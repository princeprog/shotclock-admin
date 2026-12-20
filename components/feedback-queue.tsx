'use client'

import { useId, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Search } from 'lucide-react'
import { toast } from 'sonner'
import { DateStamp, Modal, Result, Status, SubmitForm } from '@/components/common'
import { Records } from '@/components/directory'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError, useResource } from '@/lib/client'
import {
  contextLabels, contextValue, eventLabel, impacts, kinds, priorities, queueParams, statuses, updatePayload, views,
  type FeedbackDetail, type FeedbackRow, type Filters, type View,
} from '@/lib/feedback'

type Queue = { items: FeedbackRow[]; hasMore: boolean }

export function FeedbackSummary({ item }: { item: FeedbackDetail }) {
  const context = Object.entries(item.context ?? {}).filter(([key]) => Object.hasOwn(contextLabels, key))
  return (
    <div className="grid min-w-0 gap-5 text-sm wrap-anywhere">
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">{kinds[item.kind]}</Badge>
          {item.impact && <Badge variant={item.impact === 'blocking' ? 'destructive' : 'secondary'}>{impacts[item.impact]}</Badge>}
          <Status value={statuses[item.status]} />
          {item.priority && <Badge variant="secondary">{priorities[item.priority]} priority</Badge>}
        </div>
        <h2 className="text-base font-semibold">{item.summary}</h2>
      </div>
      <dl className="grid gap-2">
        <div>
          <dt className="text-muted-foreground">From</dt>
          <dd>{item.submitter ? `${item.submitter_name ? item.submitter_name + ' · ' : ''}${item.submitter}` : 'Account removed'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Organization</dt>
          <dd>{item.organization ?? 'Not linked'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Received</dt>
          <dd><DateStamp value={item.created_at} time /></dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Message</dt>
          <dd className="whitespace-pre-wrap">{item.details}</dd>
        </div>
      </dl>
      {context.length > 0 && (
        <section className="grid gap-2 border-t pt-4">
          <h3 className="font-medium">Page and device</h3>
          <dl className="grid gap-1.5">
            {context.map(([key, value]) => (
              <div key={key} className="grid gap-0.5 sm:grid-cols-[8rem_1fr] sm:gap-3">
                <dt className="text-muted-foreground">{contextLabels[key as keyof typeof contextLabels]}</dt>
                <dd className="break-all">{contextValue(key, value)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {item.events.length > 0 && (
        <section className="grid gap-3 border-t pt-4">
          <h3 className="font-medium">Conversation and history</h3>
          <ol className="grid gap-3">
            {item.events.map((event) => (
              <li key={event.id} className={event.kind === 'note' ? 'rounded-lg border border-dashed p-3' : event.kind === 'reply' ? 'rounded-lg bg-muted p-3' : ''}>
                <p className="font-medium">{eventLabel(event)}</p>
                <p className="text-xs text-muted-foreground">
                  {event.author === 'operator' ? (event.operator ?? 'Operator') : 'Sender'} · <DateStamp value={event.created_at} time />
                </p>
                {event.body && <p className="mt-1 whitespace-pre-wrap">{event.body}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}

function UpdateForm({ item }: { item: FeedbackDetail }) {
  const id = useId()
  const client = useQueryClient()
  async function submit(data: FormData, form: HTMLFormElement) {
    const payload = updatePayload(item, data)
    if (!payload) throw new ApiError('Change the status or priority, or write a reply or note.')
    await api(`feedback/${item.id}/update`, payload)
    form.reset()
    await client.invalidateQueries({ queryKey: ['admin'] })
    toast.success(payload.reply ? 'Reply sent to the sender.' : 'Feedback updated.')
  }
  return (
    <SubmitForm submit={submit} label="Save update">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={id + 'status'}>Status</FieldLabel>
          <NativeSelect id={id + 'status'} name="status" className="w-full" defaultValue={item.status} key={item.status}>
            {Object.entries(statuses).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor={id + 'priority'}>Priority</FieldLabel>
          <NativeSelect id={id + 'priority'} name="priority" className="w-full" defaultValue={item.priority ?? ''} key={item.priority ?? 'none'}>
            {!item.priority && <NativeSelectOption value="">Not triaged</NativeSelectOption>}
            {Object.entries(priorities).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
          </NativeSelect>
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor={id + 'reply'}>Reply to sender</FieldLabel>
        <p id={id + 'reply-hint'} className="text-muted-foreground">Shown in their Feedback page and emailed to them. Leave blank to update without replying.</p>
        <Textarea id={id + 'reply'} name="reply" maxLength={2000} aria-describedby={id + 'reply-hint'} />
      </Field>
      <Field>
        <FieldLabel htmlFor={id + 'note'}>Private note</FieldLabel>
        <p id={id + 'note-hint'} className="text-muted-foreground">Only visible in Super Admin. Leave out personal details.</p>
        <Textarea id={id + 'note'} name="note" maxLength={2000} aria-describedby={id + 'note-hint'} />
      </Field>
    </SubmitForm>
  )
}

function Review({ id, close }: { id: string; close: () => void }) {
  const detail = useResource<FeedbackDetail>(`feedback/${id}`)
  return (
    <Modal title={detail.data ? 'Feedback ' + detail.data.reference : 'Feedback'} side="right" close={close}>
      <Result query={detail}>
        {(item) => (
          <div className="grid gap-6">
            <FeedbackSummary item={item} />
            <div className="border-t pt-5">
              <UpdateForm item={item} />
            </div>
          </div>
        )}
      </Result>
    </Modal>
  )
}

export function FeedbackQueue({ initialReference = '' }: { initialReference?: string }) {
  const [filters, setFilters] = useState<Filters>({ view: initialReference ? 'all' : 'awaiting', kind: '', priority: '', reference: initialReference, page: 1 })
  const [reference, setReference] = useState(initialReference)
  const [selected, select] = useState<string | null>(null)
  const params = queueParams(filters)
  const queue = useQuery({
    queryKey: ['admin', 'feedback', params.toString()],
    queryFn: ({ signal }) => api<Queue>('feedback?' + params, undefined, 'GET', signal),
    gcTime: 0,
  })
  const change = (next: Partial<Filters>) => setFilters({ ...filters, ...next, page: next.page ?? 1 })
  return (
    <section className="panel" aria-label="Feedback queue">
      <div className="flex flex-wrap items-end gap-3 border-b p-4">
        <div className="controls">
          <label htmlFor="feedback-view">
            Show
            <NativeSelect id="feedback-view" value={filters.view} onChange={(event) => change({ view: event.target.value as View })}>
              {Object.entries(views).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect>
          </label>
          <label htmlFor="feedback-kind">
            Type
            <NativeSelect id="feedback-kind" value={filters.kind} onChange={(event) => change({ kind: event.target.value })}>
              <NativeSelectOption value="">All types</NativeSelectOption>
              {Object.entries(kinds).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect>
          </label>
          <label htmlFor="feedback-priority">
            Priority
            <NativeSelect id="feedback-priority" value={filters.priority} onChange={(event) => change({ priority: event.target.value })}>
              <NativeSelectOption value="">Any priority</NativeSelectOption>
              <NativeSelectOption value="none">Not triaged</NativeSelectOption>
              {Object.entries(priorities).map(([value, label]) => <NativeSelectOption key={value} value={value}>{label}</NativeSelectOption>)}
            </NativeSelect>
          </label>
          <form
            role="search"
            className="flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              change({ reference })
            }}
          >
            <label htmlFor="feedback-reference">
              Reference
              <Input id="feedback-reference" value={reference} placeholder="FB-1A2B3C4D" pattern="[Ff][Bb]-[0-9A-Fa-f]{8}" title="FB- followed by eight characters" onChange={(event) => setReference(event.target.value)} />
            </label>
            <Button type="submit" variant="outline" aria-label="Find reference"><Search /></Button>
          </form>
        </div>
        <Button variant="outline" onClick={() => void queue.refetch()} disabled={queue.isFetching}>
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      </div>
      <Result query={queue}>
        {(data) => (
          <>
            <Records
              title="Feedback"
              items={data.items}
              columns={[
                ['Feedback', (item) => <>{item.summary}<small>{item.reference} · {kinds[item.kind]}{item.impact ? ' · ' + impacts[item.impact] : ''}</small></>],
                ['Organization', (item) => item.organization ?? 'Not linked'],
                ['Updated', (item) => <DateStamp value={item.updated_at} time />],
                ['Priority', (item) => (item.priority ? priorities[item.priority] : 'Not triaged')],
                ['Status', (item) => (
                  <span className="flex flex-wrap items-center gap-1.5">
                    <Status value={statuses[item.status]} />
                    {item.awaiting_operator && <Badge variant="outline">Needs reply</Badge>}
                  </span>
                )],
                ['Action', (item) => (
                  <Button variant="outline" size="sm" aria-haspopup="dialog" onClick={() => select(item.id)}>
                    Open<span className="sr-only"> {item.reference}</span>
                  </Button>
                )],
              ]}
            />
            <div className="flex flex-wrap items-center gap-2 border-t px-4 py-3">
              <p className="mr-auto text-sm text-muted-foreground" role="status">
                Page {filters.page} · {filters.view === 'awaiting' ? 'Most urgent, then longest waiting' : 'Most urgent, then most recent'}
              </p>
              <Button size="sm" variant="outline" disabled={filters.page === 1} onClick={() => change({ page: filters.page - 1 })}>Previous</Button>
              <Button size="sm" variant="outline" disabled={!data.hasMore} onClick={() => change({ page: filters.page + 1 })}>Next</Button>
            </div>
          </>
        )}
      </Result>
      {selected && <Review id={selected} close={() => select(null)} />}
    </section>
  )
}
