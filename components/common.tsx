'use client'

import { useId, useLayoutEffect, useRef, useState, type ReactNode, type ComponentProps } from 'react'
import { CircleAlert, Eye, EyeOff, Inbox, X } from 'lucide-react'
import type { UseQueryResult } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Empty, EmptyHeader, EmptyTitle, EmptyMedia } from '@/components/ui/empty'
import { Badge } from '@/components/ui/badge'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { message } from '@/lib/client'
import { cn } from '@/lib/utils'

export function Heading({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h1>{title}</h1>
        {description && <p className="mt-1 text-muted-foreground">{description}</p>}
      </div>
      {children}
    </header>
  )
}
export function Panel({
  title,
  action,
  children,
}: {
  title: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="panel">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  )
}
export function Status({ value }: { value: string }) {
  return (
    <Badge variant="secondary" className="status" data-state={value}>
      {value}
    </Badge>
  )
}
export function DateStamp({ value, time = false }: { value: string; time?: boolean }) {
  const label = new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(time ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  }).format(new Date(value))
  return (
    <time dateTime={value} title={value} className="tabular-nums">
      {label}
      {time ? ' UTC' : ''}
    </time>
  )
}
export function Notice({ children }: { children: ReactNode }) {
  return (
    <Alert variant="destructive">
      <CircleAlert />
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  )
}
export function Blank({ children }: { children: ReactNode }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Inbox />
        </EmptyMedia>
        <EmptyTitle>{children}</EmptyTitle>
      </EmptyHeader>
    </Empty>
  )
}
export function Loading() {
  return (
    <div role="status" className="grid gap-3 p-5">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-10" />
      <Skeleton className="h-10" />
    </div>
  )
}
export function Result<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
}) {
  if (query.isPending) return <Loading />
  if (query.isError)
    return (
      <Notice>
        {message(query.error)}{' '}
        <Button variant="outline" onClick={() => query.refetch()}>
          Try again
        </Button>
      </Notice>
    )
  return children(query.data)
}

export function Modal({
  title,
  children,
  side,
  close,
  busy = false,
}: {
  title: string
  children: ReactNode
  side?: 'left' | 'right'
  close: () => void
  busy?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={heading}
      data-side={side}
      onClose={(event) => {
        if (!event.currentTarget.open) close()
      }}
      onCancel={(event) => {
        if (busy) event.preventDefault()
      }}
    >
      <header className="mb-5 flex items-center justify-between gap-3">
        <h1 id={heading} className="text-xl">
          {title}
        </h1>
        <Button
          type="button"
          aria-label="Close"
          size="icon"
          variant="ghost"
          disabled={busy}
          onClick={() => ref.current?.close()}
        >
          <X />
        </Button>
      </header>
      {children}
    </dialog>
  )
}
export function Required({ htmlFor, children }: { htmlFor: string; children: ReactNode }) {
  return (
    <FieldLabel htmlFor={htmlFor}>
      {children}
      <span aria-hidden="true" className="text-destructive">
        *
      </span>
    </FieldLabel>
  )
}
export function Entry({
  label,
  name,
  type = 'text',
  ...props
}: ComponentProps<'input'> & { label: string; name: string }) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  const password = type === 'password'
  return (
    <Field>
      <Required htmlFor={id}>{label}</Required>
      <div className="relative">
        <Input
          data-initial-focus={props.autoFocus || undefined}
          id={id}
          required
          name={name}
          type={visible ? 'text' : type}
          maxLength={password ? 128 : type === 'email' ? 254 : 120}
          className={cn(password && 'pr-11')}
          {...props}
        />
        {password && (
          <Button
            className="absolute top-0 right-0"
            type="button"
            variant="ghost"
            size="icon"
            aria-label={(visible ? 'Hide ' : 'Show ') + label.toLowerCase()}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </Button>
        )}
      </div>
    </Field>
  )
}

// Keep credentials in the form and the current request, never in the query or mutation cache.
export function SubmitForm({
  children,
  submit,
  label,
  cancel,
  danger = false,
  busyChanged,
}: {
  children?: ReactNode
  submit: (data: FormData, form: HTMLFormElement) => Promise<void>
  label: string
  cancel?: () => void
  danger?: boolean
  busyChanged?: (busy: boolean) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ref = useRef<HTMLFormElement>(null)
  return (
    <form
      ref={ref}
      method="post"
      aria-busy={busy}
      onSubmit={async (event) => {
        event.preventDefault()
        if (busy) return
        const data = new FormData(event.currentTarget)
        setBusy(true)
        busyChanged?.(true)
        setError('')
        try {
          await submit(data, event.currentTarget)
        } catch (e) {
          setError(message(e))
          ref.current
            ?.querySelectorAll<HTMLInputElement>('input[autocomplete="current-password"]')
            .forEach((field) => {
              field.value = ''
              requestAnimationFrame(() => field.focus())
            })
        } finally {
          setBusy(false)
          busyChanged?.(false)
        }
      }}
    >
      <fieldset disabled={busy} className="min-w-0">
        <FieldGroup>
          {children}
          {error && <Notice>{error}</Notice>}
          <div className="flex flex-wrap justify-end gap-2">
            {cancel && (
              <Button
                variant="outline"
                type="button"
                disabled={busy}
                data-initial-focus={danger || undefined}
                onClick={cancel}
              >
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant={danger ? 'destructive' : 'default'}
              className={cn(!cancel && 'w-full')}
              disabled={busy}
            >
              {busy && <Spinner data-icon="inline-start" />}
              {busy ? 'Working…' : label}
            </Button>
          </div>
        </FieldGroup>
      </fieldset>
    </form>
  )
}
