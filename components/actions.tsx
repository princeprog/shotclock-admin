'use client'

import { useId, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Field } from '@/components/ui/field'
import { Entry, Modal, Required, SubmitForm } from '@/components/common'
import type { Invite } from '@/lib/models'
import { api, ApiError } from '@/lib/client'
import { describe, payload, canManage, type Action } from '@/lib/actions'

function Confirmation({ action, close }: { action: Action; close: () => void }) {
  const { kind } = action
  const { title, detail, path, success } = describe(action)
  const id = useId()
  const client = useQueryClient()
  const [reauth, setReauth] = useState(false)
  const [busy, setBusy] = useState(false)
  async function submit(data: FormData) {
    if (reauth) await api('auth/reauthenticate', { password: String(data.get('password')) })
    try {
      const result = await api<Invite | { ok: true }>(
        path,
        payload(kind, data),
        kind === 'rename' ? 'PATCH' : 'POST',
      )
      close()
      void client.invalidateQueries()
      if ('deliveryStatus' in result && kind !== 'revoke') {
        if (result.deliveryStatus === 'failed') {
          toast.error('Invitation saved, but delivery failed.', {
            description: 'Check the address in Invitations and resend the link.',
            duration: 12000,
          })
          return
        }
        if (result.deliveryStatus === 'pending') {
          toast.info('Invitation saved. Email delivery is pending.')
          return
        }
      }
      toast.success(success)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'REAUTH_REQUIRED') setReauth(true)
      throw error
    }
  }
  return (
    <Modal title={title} close={close} busy={busy}>
      <SubmitForm
        submit={submit}
        label={
          reauth
            ? 'Confirm and continue'
            : kind === 'create'
              ? 'Send invitation'
              : kind === 'transfer'
                ? 'Send transfer invitation'
                : kind === 'replace'
                  ? 'Replace and resend'
                  : title
        }
        cancel={close}
        danger={['revoke', 'suspend', 'archive', 'others'].includes(kind)}
        busyChanged={setBusy}
      >
        <p className="text-muted-foreground">{detail}</p>
        {kind === 'create' && (
          <Entry
            name="organizationName"
            label="Organization name"
            autoComplete="off"
            pattern=".*\S.*"
            autoFocus
          />
        )}
        {kind === 'rename' && (
          <Entry
            name="name"
            label="Organization name"
            pattern=".*\S.*"
            defaultValue={action.org.name}
            autoFocus
          />
        )}
        {['create', 'replace', 'transfer'].includes(kind) && (
          <Entry
            name="email"
            type="email"
            label={
              kind === 'replace'
                ? 'Corrected email'
                : kind === 'transfer'
                  ? 'New owner email'
                  : 'Owner email'
            }
            autoComplete="off"
            autoFocus={kind !== 'create'}
          />
        )}
        {kind === 'suspend' && (
          <Field>
            <Required htmlFor={id}>Reason for suspension</Required>
            <Textarea id={id} name="reason" required maxLength={500} />
          </Field>
        )}
        {reauth && (
          <Entry
            name="password"
            label="Administrator password"
            type="password"
            autoComplete="current-password"
            autoFocus
          />
        )}
      </SubmitForm>
    </Modal>
  )
}
export function ActionButton({
  action,
  label,
  small = false,
}: {
  action: Action
  label?: string
  small?: boolean
}) {
  const [open, setOpen] = useState(false)
  const create = action.kind === 'create'
  return (
    <>
      <Button
        size={small ? 'sm' : 'default'}
        variant={
          create
            ? 'default'
            : ['suspend', 'archive', 'revoke'].includes(action.kind)
              ? 'destructive'
              : 'outline'
        }
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        {create && <Plus data-icon="inline-start" />}
        {label || describe(action).title}
      </Button>
      {open && <Confirmation action={action} close={() => setOpen(false)} />}
    </>
  )
}
export function NewOrganization() {
  return <ActionButton action={{ kind: 'create' }} />
}
export function InviteActions({ invite }: { invite: Invite }) {
  if (!canManage(invite)) return <span className="text-muted-foreground">Closed</span>
  return (
    <div className="flex flex-wrap gap-1">
      <ActionButton small action={{ kind: 'resend', invite }} label="Resend" />
      <ActionButton small action={{ kind: 'replace', invite }} label="Replace email" />
      <ActionButton small action={{ kind: 'revoke', invite }} label="Revoke" />
    </div>
  )
}
