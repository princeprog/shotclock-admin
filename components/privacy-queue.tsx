'use client'

import { useId, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { DateStamp, Entry, Modal, Required, Result, Status, SubmitForm } from '@/components/common'
import { Records } from '@/components/directory'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiError } from '@/lib/client'
import { humanize } from '@/lib/directory'
import {
  decisionPayload,
  decisions,
  methods,
  reviewOptions,
  statuses,
  type Decision,
  type PrivacyCase,
} from '@/lib/privacy'

type Queue = { items: PrivacyCase[]; hasMore: boolean }

export function CaseSummary({ item }: { item: PrivacyCase }) {
  return (
    <div className="grid min-w-0 gap-4 text-sm wrap-anywhere">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>
          {humanize(item.kind)} · {humanize(item.subject)}
        </strong>
        <Status value={statuses[item.status]} />
      </div>
      <dl className="grid gap-2">
        <div>
          <dt className="text-muted-foreground">Requester</dt>
          <dd>{item.requester ?? 'Account removed'}</dd>
        </div>
        {item.subject === 'player' && (
          <>
            <div>
              <dt className="text-muted-foreground">Organization</dt>
              <dd>
                {item.organization ?? 'Unavailable'}
                <span className="block text-xs">{item.organization_id}</span>
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Player reference</dt>
              <dd>{item.player_id ?? 'Reference removed'}</dd>
            </div>
          </>
        )}
        <div>
          <dt className="text-muted-foreground">Received</dt>
          <dd>
            <DateStamp value={item.created_at} time />
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Request</dt>
          <dd className="whitespace-pre-wrap">{item.details}</dd>
        </div>
        {item.resolution && (
          <div>
            <dt className="text-muted-foreground">Reply to requester</dt>
            <dd className="whitespace-pre-wrap">{item.resolution}</dd>
          </div>
        )}
      </dl>
      {item.events.length > 0 && (
        <section className="grid gap-3 border-t pt-4">
          <h2 className="font-medium">Private review history</h2>
          <ol className="grid gap-3">
            {item.events.map((event) => (
              <li key={event.action}>
                <p className="font-medium">{decisions[event.action]}</p>
                <p className="text-xs text-muted-foreground">
                  {event.reviewer} · <DateStamp value={event.created_at} time />
                </p>
                <p className="mt-1 whitespace-pre-wrap">{event.note}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}

function DecisionFields({ item, action }: { item: PrivacyCase; action: Decision }) {
  const id = useId()
  const verify = action === 'verify'
  const anonymize = action === 'anonymize'
  const safeDecline = action === 'decline' && item.status === 'pending_verification'
  return (
    <>
      {verify && (
        <Field>
          <Required htmlFor={id + 'method'}>How you verified the requester</Required>
          <p className="text-muted-foreground" id={id + 'hint'}>
            Use a contact already on file or check in person. For a child, confirm guardian authority
            independently. A sign-in alone is insufficient.
          </p>
          <NativeSelect
            className="w-full"
            id={id + 'method'}
            name="method"
            aria-describedby={id + 'hint'}
            required
            defaultValue=""
          >
            <NativeSelectOption value="">Choose a method</NativeSelectOption>
            {Object.entries(methods).map(([key, label]) => (
              <NativeSelectOption key={key} value={key}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      )}
      {action === 'restrict' && (
        <p className="rounded-lg bg-muted p-3">
          {item.subject === 'player'
            ? 'This blocks player publication across this organization and withdraws active permissions. Closing the request keeps this restriction in place.'
            : 'Arrange the processing hold with the responsible operator before recording it. This status leaves the account accessible.'}
        </p>
      )}
      {action === 'resolve' && (
        <p className="text-muted-foreground">
          Record work already completed through a verified channel. Closing a case alone does not change
          or delete a record.
        </p>
      )}
      {anonymize && (
        <p className="rounded-lg bg-muted p-3">
          This permanently replaces the player in this organization’s rosters, clears identifiers and
          jersey numbers, and keeps restricted game history. Check whether the remaining results could
          identify the player.
        </p>
      )}
      {safeDecline && (
        <p className="text-muted-foreground">
          Only a standard verification failure message will be shown to the requester.
        </p>
      )}
      <Field>
        <Required htmlFor={id + 'note'}>
          {anonymize ? 'Retention reason and review date' : 'Private review note'}
        </Required>
        <p id={id + 'note-hint'} className="text-muted-foreground">
          Record the basis for this decision. Exclude ID numbers, names, document copies and contact
          details.
        </p>
        <Textarea
          id={id + 'note'}
          name="note"
          required
          minLength={5}
          maxLength={900}
          aria-describedby={id + 'note-hint'}
        />
      </Field>
      {(action === 'resolve' || anonymize || (action === 'decline' && !safeDecline)) && (
        <Field>
          <Required htmlFor={id + 'reply'}>Reply to requester</Required>
          <p id={id + 'reply-hint'} className="text-muted-foreground">
            Explain the outcome, any limits and how to follow up. Send personal records only through a
            separately verified channel.
          </p>
          <Textarea
            name="resolution"
            id={id + 'reply'}
            required
            minLength={5}
            maxLength={1000}
            aria-describedby={id + 'reply-hint'}
          />
        </Field>
      )}
      {(verify || anonymize) && (
        <div className="flex items-start gap-2">
          <input
            className="mt-0.5 size-4 shrink-0 accent-primary"
            type="checkbox"
            name="confirmed"
            id={id + 'confirmed'}
            required
          />
          <Required htmlFor={id + 'confirmed'}>
            {verify
              ? 'I verified identity and authority for this specific record.'
              : 'I confirmed the organization, the retention basis and this irreversible change.'}
          </Required>
        </div>
      )}
    </>
  )
}

function Review({ item, close }: { item: PrivacyCase; close: () => void }) {
  const id = useId()
  const client = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [reauth, setReauth] = useState(false)
  const [action, setAction] = useState<Decision | ''>('')
  const options = reviewOptions(item)
  async function submit(data: FormData) {
    if (!action || !options.includes(action)) throw new ApiError('Select an available action.')
    if (reauth) await api('auth/reauthenticate', { password: String(data.get('password')) })
    try {
      await api('privacy-requests', decisionPayload(item.id, action, data))
      close()
      void client.invalidateQueries({ queryKey: ['admin'] })
      toast.success('Privacy decision recorded.')
    } catch (error) {
      if (error instanceof ApiError && error.code === 'REAUTH_REQUIRED') setReauth(true)
      throw error
    }
  }
  return (
    <Modal title={'Request ' + item.id.slice(0, 8)} side="right" close={close} busy={busy}>
      <CaseSummary item={item} />
      {!!options.length && (
        <div className="mt-5 border-t pt-5">
          <SubmitForm
            submit={submit}
            label={reauth ? 'Confirm and continue' : action ? decisions[action] : 'Record decision'}
            cancel={close}
            danger={action === 'anonymize' || action === 'restrict'}
            busyChanged={setBusy}
          >
            <Field>
              <Required htmlFor={id}>Next action</Required>
              <NativeSelect
                id={id}
                required
                value={action}
                className="w-full"
                onChange={(e) => setAction(e.target.value as Decision | '')}
              >
                <NativeSelectOption value="">Choose an action</NativeSelectOption>
                {options.map((value) => (
                  <NativeSelectOption key={value} value={value}>
                    {decisions[value]}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </Field>
            {action && <DecisionFields key={action} action={action} item={item} />}
            {reauth && (
              <Entry
                type="password"
                name="password"
                label="Current password"
                autoComplete="current-password"
              />
            )}
          </SubmitForm>
        </div>
      )}
    </Modal>
  )
}

export function PrivacyQueue() {
  const [status, setStatus] = useState('pending_verification')
  const [page, setPage] = useState(1)
  const [selected, select] = useState<PrivacyCase | null>(null)
  const params = new URLSearchParams({ page: String(page) })
  if (status) params.set('status', status)
  const queue = useQuery({
    queryKey: ['admin', 'privacy-requests', status, page],
    queryFn: ({ signal }) => api<Queue>('privacy-requests?' + params, undefined, 'GET', signal),
    gcTime: 0,
  })
  return (
    <section className="panel" aria-label="Privacy review">
      <div className="controls border-b p-4">
        <label htmlFor="privacy-status">
          Status
          <NativeSelect
            id="privacy-status"
            value={status}
            onChange={(event) => {
              setPage(1)
              setStatus(event.target.value)
            }}
          >
            <NativeSelectOption value="">All statuses</NativeSelectOption>
            {Object.entries(statuses).map(([key, label]) => (
              <NativeSelectOption key={key} value={key}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <Button variant="outline" onClick={() => void queue.refetch()} disabled={queue.isFetching}>
          <RefreshCw data-icon="inline-start" />
          Refresh
        </Button>
      </div>
      <Result query={queue}>
        {(data) => (
          <>
            <Records
              title="Privacy requests"
              items={data.items}
              columns={[
                [
                  'Request',
                  (item) => (
                    <>
                      {humanize(item.kind)}
                      <small>Ref {item.id.slice(0, 8)}</small>
                    </>
                  ),
                ],
                [
                  'Subject',
                  (item) =>
                    item.subject === 'account'
                      ? 'Account'
                      : 'Player · ' + (item.organization || 'Unavailable'),
                ],
                ['Received', (item) => <DateStamp value={item.created_at} time />],
                ['Status', (item) => <Status value={statuses[item.status]} />],
                [
                  'Action',
                  (item) => (
                    <Button
                      variant="outline"
                      size="sm"
                      aria-haspopup="dialog"
                      onClick={() => select(item)}
                    >
                      {reviewOptions(item).length ? 'Review' : 'View history'}
                      <span className="sr-only"> request {item.id.slice(0, 8)}</span>
                    </Button>
                  ),
                ],
              ]}
            />
            <div className="flex flex-wrap items-center gap-2 border-t px-4 py-3">
              <p className="mr-auto text-sm text-muted-foreground" role="status">
                Page {page} · Oldest first
              </p>
              <Button
                size="sm"
                variant="outline"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!data.hasMore}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          </>
        )}
      </Result>
      {selected && <Review item={selected} close={() => select(null)} />}
    </section>
  )
}
