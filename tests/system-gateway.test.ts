import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gateway } from '../lib/gateway.ts'
import { errorParams, uptime } from '../lib/system.ts'

process.env.APP_ORIGIN = 'http://localhost:3103'
process.env.AUTH_API_URL = 'http://localhost:3101'
const id = '3f0e8d1a-2b4c-4d6e-8f10-123456789abc'

function send(path: string, body?: unknown) {
  const request = new Request(process.env.APP_ORIGIN + '/api/admin/' + path, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { host: 'localhost:3103', origin: process.env.APP_ORIGIN!, 'sec-fetch-site': 'same-origin', 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return gateway(request, path.split('?')[0].split('/'), 'fixture')
}

test('system health, error groups and resolutions are the only monitoring routes', async (t) => {
  const urls: string[] = []
  t.mock.method(globalThis, 'fetch', (url: string) => {
    urls.push(url)
    return Response.json({ ok: true, items: [] })
  })
  assert.equal((await send('system')).status, 200)
  assert.equal((await send('errors?status=open&source=api&reference=ERR-0A1B2C3D&page=1')).status, 200)
  assert.equal((await send(`errors/${id}/resolve`, {})).status, 200)
  for (const [path, body] of [
    ['system?verbose=1', undefined],
    ['errors?search=x', undefined],
    [`errors/${id}/resolve`, { note: 'x' }],
    [`errors/${id}/delete`, {}],
    [`errors/${id}`, undefined],
  ] as const) {
    assert.ok([400, 404].includes((await send(path, body)).status), path)
  }
  assert.deepEqual(urls, [
    'http://localhost:3101/admin/system',
    'http://localhost:3101/admin/errors?status=open&source=api&reference=ERR-0A1B2C3D&page=1',
    `http://localhost:3101/admin/errors/${id}/resolve`,
  ])
})

test('error filters and uptime are formatted for the operator', () => {
  assert.equal(errorParams({ status: 'all', source: 'organizer', reference: ' err-0a1b2c3d ', page: 1 }).toString(), 'page=1&status=all&source=organizer&reference=ERR-0A1B2C3D')
  assert.equal(errorParams({ status: 'open', source: 'website', reference: 'x', page: 2 }).toString(), 'page=2&status=open')
  assert.equal(uptime(59), '0 min')
  assert.equal(uptime(3 * 3600 + 120), '3 h 2 min')
  assert.equal(uptime(2 * 86400 + 5 * 3600), '2 d 5 h')
})
