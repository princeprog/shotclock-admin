import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gateway } from '../lib/gateway.ts'
import { queueParams, updatePayload } from '../lib/feedback.ts'

process.env.APP_ORIGIN = 'http://localhost:3103'
process.env.AUTH_API_URL = 'http://localhost:3101'
const id = '3f0e8d1a-2b4c-4d6e-8f10-123456789abc'

function send(path: string, body?: unknown, method = body ? 'POST' : 'GET') {
  const request = new Request(process.env.APP_ORIGIN + '/api/admin/' + path, {
    method,
    headers: { host: 'localhost:3103', origin: process.env.APP_ORIGIN!, 'sec-fetch-site': 'same-origin', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return gateway(request, path.split('?')[0].split('/'), 'fixture')
}

test('the feedback queue and updates are forwarded only with their own filters and fields', async (t) => {
  const calls: { url: string; body: unknown }[] = []
  t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) => {
    assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer fixture')
    calls.push({ url, body: init.body ? JSON.parse(String(init.body)) : undefined })
    return Response.json({ items: [], hasMore: false, token: 'private' })
  })
  assert.deepEqual(await (await send('feedback?view=awaiting&priority=none&page=1')).json(), { items: [], hasMore: false })
  assert.equal((await send('feedback/' + id)).status, 200)
  assert.equal((await send(`feedback/${id}/update`, { reply: 'Thanks, fixed.' })).status, 200)
  assert.equal((await send(`feedback/${id}/update`, { status: 'planned', priority: 'high', reply: 'Soon', note: 'Check' })).status, 200)
  assert.deepEqual(calls.map((call) => call.url), [
    'http://localhost:3101/admin/feedback?view=awaiting&priority=none&page=1',
    'http://localhost:3101/admin/feedback/' + id,
    `http://localhost:3101/admin/feedback/${id}/update`,
    `http://localhost:3101/admin/feedback/${id}/update`,
  ])
  assert.deepEqual(calls[2].body, { reply: 'Thanks, fixed.' })
  for (const [path, body] of [
    ['feedback?search=Jane', undefined],
    ['feedback?page=1&page=2', undefined],
    [`feedback/${id}/update`, { reply: '   ' }],
    [`feedback/${id}/update`, { reply: 5 }],
    [`feedback/${id}/update`, { status: 'planned', submitter: 'x' }],
    [`feedback/${id}/delete`, {}],
  ] as const) {
    assert.ok([400, 404].includes((await send(path, body)).status), path)
  }
  assert.equal((await send(`feedback/${id}`, { reply: 'x' }, 'PATCH')).status, 404)
  assert.equal(calls.length, 4)
})

test('only changed choices and written text are sent', () => {
  const form = (entries: Record<string, string>) => {
    const data = new FormData()
    for (const [key, value] of Object.entries(entries)) data.set(key, value)
    return data
  }
  const current = { status: 'new' as const, priority: null }
  assert.equal(updatePayload(current, form({ status: 'new', priority: '', reply: '  ', note: '' })), null)
  assert.deepEqual(updatePayload(current, form({ status: 'planned', priority: 'urgent', reply: ' Soon ', note: '' })), { status: 'planned', priority: 'urgent', reply: 'Soon' })
  assert.deepEqual(updatePayload({ status: 'planned', priority: 'urgent' }, form({ status: 'planned', priority: 'urgent', note: 'Check logs' })), { note: 'Check logs' })
  assert.equal(updatePayload(current, form({ status: 'archived' })), null)
  assert.equal(queueParams({ view: 'all', kind: '', priority: '', reference: ' fb-0a1b2c3d ', page: 2 }).toString(), 'page=2&view=all&reference=FB-0A1B2C3D')
  assert.equal(queueParams({ view: 'awaiting', kind: 'problem', priority: 'none', reference: 'nope', page: 1 }).toString(), 'page=1&view=awaiting&kind=problem&priority=none')
})
