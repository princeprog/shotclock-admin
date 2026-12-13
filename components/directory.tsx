'use client'

import { useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, ArrowRight, RefreshCw, Search, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Button } from '@/components/ui/button'
import { Result, Blank, Modal, Notice } from '@/components/common'
import { useResource } from '@/lib/client'
import { filters, humanize, listParams, type Resource } from '@/lib/directory'
import type { Org, Page } from '@/lib/models'

type Column<T> = [string, (item: T) => ReactNode]
export function Records<T extends { id: string }>({
  items,
  columns,
  title,
}: {
  items: T[]
  columns: Column<T>[]
  title: string
}) {
  if (!items.length) return <Blank>No {title.toLowerCase()} yet</Blank>
  return (
    <div className="records" tabIndex={0} role="region" aria-label={title}>
      <table>
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr>
            {columns.map(([label]) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              {columns.map(([label, render], i) =>
                i === 0 ? (
                  <th key={label} scope="row">
                    {render(item)}
                  </th>
                ) : (
                  <td key={label}>
                    <span className="cell-label" aria-hidden="true">
                      {label}
                    </span>
                    <div>{render(item)}</div>
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Pager({ data, go }: { data: Page<unknown>; go: (page: number) => void }) {
  const { page, total, pageSize } = data
  const last = Math.max(1, Math.ceil(total / pageSize))
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
      <span role="status" className="text-sm text-muted-foreground">
        {total.toLocaleString()} {total === 1 ? 'result' : 'results'} · Page {page} of {last}
      </span>
      <div className="flex gap-1">
        <Button
          size="sm"
          variant="outline"
          disabled={page === 1}
          onClick={() => go(Math.min(last, page - 1))}
        >
          <ArrowLeft data-icon="inline-start" />
          Previous
        </Button>
        <Button size="sm" variant="outline" disabled={page >= last} onClick={() => go(page + 1)}>
          Next
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  )
}

function OrgPicker({ initial }: { initial: string }) {
  const [open, setOpen] = useState(false)
  const [id, setId] = useState(initial)
  return (
    <div className="flex min-w-0 items-end gap-1">
      <input type="hidden" name="organizationId" value={id} />
      <Button
        type="button"
        variant="outline"
        className="min-w-0 shrink"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
      >
        {id ? <SelectedOrg id={id} /> : 'All organizations'}
      </Button>
      {id && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Remove organization"
          onClick={() => setId('')}
        >
          <X />
        </Button>
      )}
      {open && (
        <Modal title="Choose organization" close={() => setOpen(false)}>
          <OrgSearch
            choose={(value) => {
              setId(value)
              setOpen(false)
            }}
          />
        </Modal>
      )}
    </div>
  )
}
function SelectedOrg({ id }: { id: string }) {
  const org = useResource<Org>('organizations/' + id)
  return <span className="max-w-56 truncate">{org.data?.name || 'Selected organization'}</span>
}
function OrgSearch({ choose }: { choose: (id: string) => void }) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const query = useResource<Page<Org>>(
    'organizations?' + new URLSearchParams({ search, page: String(page), pageSize: '8' }),
  )
  return (
    <div className="grid gap-3">
      <Input
        type="search"
        data-initial-focus
        autoFocus
        placeholder="Search organizations"
        maxLength={254}
        aria-label="Search organizations"
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.preventDefault()
        }}
        onChange={(e) => {
          setSearch(e.target.value)
          setPage(1)
        }}
      />
      <Result query={query}>
        {(data) => (
          <div>
            {data.items.length === 0 && <Blank>No matches</Blank>}
            {data.items.map((org) => (
              <button
                key={org.id}
                type="button"
                className="block w-full rounded-md p-2 text-left hover:bg-muted"
                onClick={() => choose(org.id)}
              >
                <strong>{org.name}</strong>
                <small>{org.ownerEmail}</small>
              </button>
            ))}
            <Pager data={data} go={setPage} />
          </div>
        )}
      </Result>
    </div>
  )
}
const hints = {
  organizations: 'Organization or owner',
  users: 'Name or email',
  activity: 'Actor, action or organization',
  invitations: 'Organization or email',
}
const labels: Record<string, string> = {
  name: 'Name',
  createdAt: 'Created date',
  true: 'Verified',
  false: 'Unverified',
  asc: 'Ascending',
  desc: 'Descending',
}
function Controls({
  resource,
  params,
  scoped,
  apply,
}: {
  resource: Resource
  params: URLSearchParams
  scoped: boolean
  apply: (next: URLSearchParams) => void
}) {
  const [invalid, setInvalid] = useState(false)
  return (
    <form
      className="controls"
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        const next = new URLSearchParams()
        for (const [key, value] of new FormData(event.currentTarget)) {
          if (typeof value === 'string' && value.trim()) next.set(key, value.trim())
        }
        if (next.has('from') && next.has('to') && next.get('from')! > next.get('to')!) {
          setInvalid(true)
          return
        }
        setInvalid(false)
        apply(next)
      }}
    >
      <label className="grow basis-52">
        Search
        <Input
          type="search"
          name="search"
          maxLength={254}
          placeholder={hints[resource]}
          defaultValue={params.get('search') || ''}
        />
      </label>
      {Object.entries<string[]>(filters[resource]).map(([key, values]) => {
        const value = params.get(key) || ''
        if (key === 'organizationId') return scoped ? null : <OrgPicker key={key} initial={value} />
        if (key === 'from' || key === 'to')
          return (
            <label key={key}>
              {humanize(key)} (UTC)
              <Input type="date" name={key} defaultValue={value} />
            </label>
          )
        return (
          <label key={key}>
            {key === 'verified' ? 'Email' : key === 'sort' ? 'Sort by' : humanize(key)}
            <NativeSelect name={key} defaultValue={value} className="w-full">
              {!['sort', 'order'].includes(key) && <NativeSelectOption value="">All</NativeSelectOption>}
              {values.map((option) => (
                <NativeSelectOption key={option} value={option}>
                  {labels[option] || humanize(option)}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </label>
        )
      })}
      <Button type="submit">
        <Search data-icon="inline-start" />
        Apply
      </Button>
      <Button type="reset" variant="ghost" onClick={() => apply(new URLSearchParams())}>
        Clear
      </Button>
      {invalid && <Notice>The end date must be on or after the start date.</Notice>}
    </form>
  )
}

export function Directory<T extends { id: string }>({
  resource,
  title,
  columns,
  organizationId,
}: {
  resource: Resource
  title: string
  columns: Column<T>[]
  organizationId?: string
}) {
  const current = useSearchParams()
  const params = listParams(resource, current, organizationId)
  const query = useResource<Page<T>>(resource + '?' + params)
  const ref = useRef<HTMLDivElement>(null)
  const [reset, setReset] = useState(0)
  function apply(next: URLSearchParams, page = 1) {
    next.delete('pageSize')
    next.delete('page')
    if (organizationId) {
      next.delete('organizationId')
      next.set('tab', 'Activity')
    }
    if (page > 1) next.set('page', String(page))
    window.history.pushState(null, '', window.location.pathname + (next.size ? '?' + next : ''))
    setReset((n) => n + 1)
    ref.current?.focus()
  }
  const filtered = Array.from(params.keys()).some(
    (k) =>
      !['sort', 'order', 'page', 'pageSize', ...(organizationId ? ['organizationId'] : [])].includes(k),
  )
  return (
    <div className="panel">
      <div className="flex items-end gap-1 border-b p-4">
        <Controls
          key={params.toString() + ':' + reset}
          resource={resource}
          params={params}
          scoped={!!organizationId}
          apply={apply}
        />
        <Button
          size="icon"
          variant="ghost"
          aria-label="Refresh results"
          title="Refresh results"
          disabled={query.isFetching}
          onClick={() => query.refetch()}
        >
          <RefreshCw className={query.isFetching ? 'animate-spin' : ''} />
        </Button>
      </div>
      <div tabIndex={-1} ref={ref} className="outline-none" aria-busy={query.isFetching}>
        <Result query={query}>
          {(data) => (
            <>
              {data.items.length === 0 && filtered ? (
                <Blank>No matches. Try clearing the filters.</Blank>
              ) : (
                <Records items={data.items} title={title} columns={columns} />
              )}
              <Pager data={data} go={(page) => apply(new URLSearchParams(params), page)} />
            </>
          )}
        </Result>
      </div>
    </div>
  )
}
