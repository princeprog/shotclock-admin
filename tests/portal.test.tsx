import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToStaticMarkup as render } from 'react-dom/server'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NewOrganization, InviteActions } from '../components/actions'
import Login from '../app/login/page'
import { Status, DateStamp } from '../components/common'
import { Records } from '../components/directory'
import Account from '../app/(portal)/account/page'
import type { Invite } from '../lib/models'

test('sign-in and password fields have labels and password-manager hints', async () => {
  const html = render(await Login({ searchParams: Promise.resolve({}) }))
  assert.match(html, /username/)
  assert.match(html, /Super Admin/)
  assert.match(html, /current-password/)
  assert.match(html, /<label/)
  assert.match(html, /type="password"/)
  const account = render(
    <QueryClientProvider client={new QueryClient()}>
      <Account />
    </QueryClientProvider>,
  )
  assert.match(account, /new-password/)
  assert.match(account, /Sign out other sessions/)
})
test('records provide named keyboard-scrollable regions, semantic headers and UTC dates', () => {
  const table = render(
    <Records
      title="Sample"
      items={[{ id: '1' }]}
      columns={[
        ['Label', (item) => item.id],
        ['Date', () => <DateStamp value="2026-01-01T00:00:00Z" />],
      ]}
    />,
  )
  assert.match(table, /scope="row"/)
  assert.match(table, /scope="col"/)
  assert.match(table, /tabindex="0"/i)
  assert.match(table, /Jan 1, 2026/)
})
test('invitation controls expose recovery after failed delivery and close after acceptance', () => {
  const invite: Invite = {
    id: '1',
    status: 'pending',
    email: 'user@example.test',
    type: 'onboarding',
    deliveryStatus: 'failed',
    createdAt: '2026-01-01',
    expiresAt: '2026-01-08',
    organizationName: 'Example',
    organizationId: null,
  }
  assert.match(render(<Status value="failed" />), /data-state="failed"/)
  assert.match(render(<NewOrganization />), /New organization/)
  const controls = render(<InviteActions invite={invite} />)
  for (const label of ['Resend', 'Replace email', 'Revoke']) assert.ok(controls.includes(label))
  assert.doesNotMatch(render(<InviteActions invite={{ ...invite, status: 'accepted' }} />), /<button/)
})
