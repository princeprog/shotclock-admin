'use client'
import { toast } from 'sonner'
import { useQueryClient } from '@tanstack/react-query'
import { Entry, Heading, Panel, SubmitForm } from '@/components/common'
import { ActionButton } from '@/components/actions'
import { api, ApiError } from '@/lib/client'

export default function Account() {
  const client = useQueryClient()
  return (
    <>
      <Heading title="Account" description="Manage your administrator password and sessions." />
      <div className="grid max-w-2xl gap-6">
        <Panel title="Change password">
          <div className="p-5">
            <SubmitForm
              label="Change password"
              submit={async (data, form) => {
                const newPassword = String(data.get('newPassword'))
                if (newPassword !== data.get('repeat')) throw new ApiError('New passwords do not match.')
                await api('auth/change-password', {
                  currentPassword: String(data.get('currentPassword')),
                  newPassword,
                })
                form.reset()
                void client.invalidateQueries()
                toast.success('Password changed. Other sessions signed out.')
              }}
            >
              <Entry
                name="currentPassword"
                label="Current password"
                type="password"
                autoComplete="current-password"
              />
              <Entry
                name="newPassword"
                label="New password (12–128 characters)"
                type="password"
                autoComplete="new-password"
                minLength={12}
              />
              <Entry
                name="repeat"
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                minLength={12}
              />
              <p className="text-muted-foreground">
                Changing your password signs you out on other devices.
              </p>
            </SubmitForm>
          </div>
        </Panel>
        <Panel title="Other sessions">
          <div className="grid justify-items-start gap-4 p-5">
            <p>End access on all other browsers and devices.</p>
            <ActionButton action={{ kind: 'others' }} />
          </div>
        </Panel>
      </div>
    </>
  )
}
