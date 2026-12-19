import assert from 'node:assert/strict'
import { test } from 'node:test'
import { privacyGateway } from '../lib/privacy-gateway.ts'
import { decisionPayload, reviewOptions, type PrivacyCase } from '../lib/privacy.ts'

const origin = 'http://localhost:3103'
process.env.APP_ORIGIN = origin
process.env.AUTH_API_URL = 'http://localhost:3101'
const id = '12345678-1234-4123-8123-123456789abc'
const input = {
  action: 'verify',
  note: 'Confirmed in person',
  method: 'in_person',
  id,
  confirmed: 'true',
}

function send(body?: object, query = '', extra = {}, token = 'synthetic') {
  return privacyGateway(
    new Request(origin + '/api/admin/privacy-requests' + query, {
      method: body ? 'POST' : 'GET',
      headers: {
        origin,
        host: 'localhost:3103',
        'sec-fetch-site': 'same-origin',
        'content-type': 'application/json',
        cookie: 'ignored',
        ...extra,
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
    token,
  )
}

test('admin gateway only forwards bounded allowlisted requests from the portal host', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => {
    throw Error('Unexpected upstream call')
  })
  assert.equal((await send(input, '', {}, '')).status, 401)
  assert.equal((await send(input, '', { origin: 'https://other.example.test' })).status, 403)
  assert.equal((await send(input, '', { host: 'other.example.test' })).status, 403)
  assert.equal((await send(input, '', { 'sec-fetch-site': 'same-site' })).status, 403)
  for (const query of ['?status=constructor', '?page=-1', '?user=other', '?page=2&page=3'])
    assert.equal((await send(undefined, query)).status, 400)
  for (const change of [
    { action: 'delete' },
    { method: 'skip' },
    { id: '../auth/login' },
    { note: ' ' },
    { note: 'x'.repeat(17000) },
    { confirmed: 'false' },
    { password: 'example' },
  ])
    assert.equal((await send({ ...input, ...change })).status, 400)
  assert.equal((await send(input, '?page=1')).status, 400)
  assert.equal(fetch.mock.callCount(), 0)
})

test('maps confirmations to booleans, strips credentials and sends only the session cookie value as bearer', async (t) => {
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(url)
    assert.equal(init.cache, 'no-store')
    assert.equal(init.redirect, 'error')
    assert.equal(new Headers(init.headers).get('cookie'), null)
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer synthetic')
    if (init.method === 'POST')
      assert.deepEqual(JSON.parse(String(init.body)), {
        action: 'verify',
        method: 'in_person',
        confirmed: true,
        note: 'Confirmed in person',
      })
    return Response.json(
      { id, token: 'test', events: [{ passwordHash: 'test' }] },
      { headers: { 'set-cookie': 'ignored' } },
    )
  })
  const read = await send(undefined, '?status=restricted&page=1')
  assert.equal(read.headers.get('cache-control'), 'private, no-store')
  assert.equal(read.headers.get('set-cookie'), null)
  assert.deepEqual(await read.json(), { id, events: [{}] })
  assert.equal((await send(input)).status, 200)
  assert.deepEqual(calls, [
    'http://localhost:3101/admin/privacy-requests?status=restricted&page=1',
    'http://localhost:3101/admin/privacy-requests/' + id + '/review',
  ])
})

test('preserves the password confirmation challenge without relaying diagnostics', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: 'REAUTH_REQUIRED', message: 'private' }, { status: 403 }),
  )
  const result = await send(input)
  assert.equal(result.status, 403)
  assert.deepEqual(await result.json(), {
    code: 'REAUTH_REQUIRED',
    message: 'Confirm your password to continue.',
  })
})

test('only offers anonymization for a restricted player deletion, never puts the password in the decision', () => {
  const item: PrivacyCase = {
    id,
    requester: 'user@example.test',
    organization: 'Example',
    organization_id: 'org',
    player_id: 'record',
    subject: 'player',
    kind: 'deletion',
    status: 'pending_verification',
    created_at: '2026-12-19',
    details: 'Test',
    resolution: null,
    events: [],
  }
  assert.deepEqual(reviewOptions(item), ['verify', 'decline'])
  assert.deepEqual(reviewOptions({ ...item, status: 'verified' }), ['restrict', 'decline'])
  assert.deepEqual(reviewOptions({ ...item, status: 'restricted' }), ['anonymize', 'resolve', 'decline'])
  assert.deepEqual(reviewOptions({ ...item, status: 'restricted', subject: 'account' }), [
    'resolve',
    'decline',
  ])
  assert.deepEqual(reviewOptions({ ...item, status: 'resolved' }), [])
  const form = new FormData()
  form.set('password', 'example')
  form.set('note', 'Retain results for dispute')
  form.set('resolution', 'Completed')
  form.set('confirmed', 'on')
  assert.deepEqual(decisionPayload(id, 'anonymize', form), {
    id,
    action: 'anonymize',
    note: 'Retain results for dispute',
    resolution: 'Completed',
    confirmed: 'true',
  })
})
