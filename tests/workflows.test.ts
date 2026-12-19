import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describe, orgActions, canManage, payload } from '../lib/actions.ts'
import { actions, listParams } from '../lib/directory.ts'
import type { Invite, Org } from '../lib/models.ts'

const org: Org = {
  id: 'o',
  name: 'City',
  ownerId: 'u',
  ownerEmail: 'owner@example.test',
  ownerName: null,
  leagueCount: 1,
  status: 'active',
  createdAt: '2026-01-01',
  archivedAt: null,
  suspendedAt: null,
  suspensionReason: null,
}
const invite: Invite = {
  id: 'i',
  organizationName: 'City',
  organizationId: null,
  email: 'owner@example.test',
  status: 'pending',
  deliveryStatus: 'failed',
  type: 'onboarding',
  createdAt: '2026-01-01',
  expiresAt: '2026-01-08',
}

test('organization transitions and confirmation consequences follow status', () => {
  assert.deepEqual(orgActions.active, ['rename', 'transfer', 'suspend', 'archive'])
  assert.deepEqual(orgActions.suspended, ['rename', 'transfer', 'reactivate', 'archive'])
  assert.deepEqual(orgActions.archived, ['restore'])
  assert.match(describe({ kind: 'suspend', org }).detail, /stay visible/)
  assert.match(describe({ kind: 'archive', org }).detail, /hide all published/)
  assert.match(
    describe({ kind: 'restore', org: { ...org, status: 'archived', suspendedAt: '2026-03-01' } }).detail,
    /remain suspended/,
  )
  assert.equal(describe({ kind: 'rename', org }).path, 'organizations/o')
  assert.equal(describe({ kind: 'transfer', org }).path, 'organizations/o/transfer')
})

test('corrected and ordinary resends share a route and never include the confirmation password', () => {
  const data = new FormData()
  data.set('email', ' new@example.test ')
  data.set('organizationName', ' City ')
  data.set('password', 'fixture')
  assert.equal(describe({ kind: 'replace', invite }).path, 'invitations/i/resend')
  assert.equal(describe({ kind: 'resend', invite }).path, 'invitations/i/resend')
  assert.deepEqual(payload('create', data), { email: 'new@example.test', organizationName: 'City' })
  for (const action of ['replace', 'transfer'] as const)
    assert.deepEqual(payload(action, data), { email: 'new@example.test' })
  for (const action of ['resend', 'revoke', 'archive', 'restore', 'reactivate', 'others'] as const)
    assert.deepEqual(payload(action, data), {})
  data.set('reason', ' review ')
  assert.deepEqual(payload('suspend', data), { reason: 'review' })
  assert.equal(canManage(invite), true)
  assert.equal(canManage({ ...invite, status: 'expired' }), true)
  assert.equal(canManage({ ...invite, status: 'revoked' }), false)
  assert.equal(canManage({ ...invite, status: 'accepted' }), false)
})

test('directory filters keep the page size, scope activity and reject invalid options', () => {
  const params = new URLSearchParams(
    'page=2&pageSize=50&order=desc&sort=createdAt&search=City&status=suspended&verified=false&role=owner',
  )
  assert.deepEqual(Object.fromEntries(listParams('organizations', params)), {
    page: '2',
    pageSize: '20',
    search: 'City',
    order: 'desc',
    sort: 'createdAt',
    status: 'suspended',
  })
  assert.deepEqual(Object.fromEntries(listParams('users', params)), {
    page: '2',
    pageSize: '20',
    search: 'City',
    verified: 'false',
    role: 'owner',
  })
  assert.equal(listParams('users', new URLSearchParams('role=admin')).get('role'), 'admin')
  assert.deepEqual(
    Object.fromEntries(
      listParams('invitations', new URLSearchParams('page=-2&status=expired&type=transfer')),
    ),
    { page: '1', pageSize: '20', status: 'expired', type: 'transfer' },
  )
  assert.equal(actions.length, 19)
  for (const action of actions) {
    const q = listParams(
      'activity',
      new URLSearchParams({ action, from: '2026-12-01', to: '2026-12-05', organizationId: 'other' }),
      'selected',
    )
    assert.deepEqual(Object.fromEntries(q), {
      page: '1',
      pageSize: '20',
      action,
      from: '2026-12-01',
      to: '2026-12-05',
      organizationId: 'selected',
    })
  }
})
