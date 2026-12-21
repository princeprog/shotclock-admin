import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gateway, currentAdmin, sessionCookie } from '../lib/gateway.ts'

process.env.APP_ORIGIN = 'http://localhost:3103'
process.env.AUTH_API_URL = 'http://localhost:3101'
const admin = { id: 'a', email: 'admin@example.test', name: 'Admin' }
const login = { email: admin.email, password: 'example' }
function send(
  path: string,
  body?: unknown,
  options: {
    origin?: string
    host?: string
    method?: string
    token?: string
    site?: string
    content?: string
    extra?: Record<string, string>
  } = {},
) {
  const {
    origin = process.env.APP_ORIGIN!,
    host = 'localhost:3103',
    method = body ? 'POST' : 'GET',
    token = '',
    site = 'same-origin',
    content = 'application/json',
    extra = {},
  } = options
  const request = new Request(process.env.APP_ORIGIN + '/api/admin/' + path, {
    method,
    headers: {
      host,
      ...(origin ? { origin } : {}),
      'sec-fetch-site': site,
      'Content-Type': content,
      Authorization: 'ignored',
      Cookie: 'other=ignored',
      ...extra,
    },
    body: JSON.stringify(body),
  })
  return gateway(request, path.split('?')[0].split('/'), token)
}
test('login sets a host-only cookie and sends only public account details', async (t) => {
  t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) => {
    assert.equal(url, 'http://localhost:3101/admin/auth/login')
    assert.deepEqual(init.headers, { 'Content-Type': 'application/json' })
    assert.equal(init.redirect, 'error')
    assert.equal(init.cache, 'no-store')
    return Response.json({ admin: { ...admin, passwordHash: 'private' }, token: 'fixture' })
  })
  const res = await send('auth/login', login, { token: 'previous' })
  assert.deepEqual(await res.json(), { admin })
  assert.equal(
    res.headers.get('set-cookie'),
    sessionCookie + '=fixture; Path=/; HttpOnly; Secure; SameSite=Strict',
  )
  assert.match(res.headers.get('cache-control')!, /no-store/)
})

test('proves the portal to the API and forwards only a trusted visitor address', async (t) => {
  const env: Record<string, string | undefined> = process.env
  const settings = {
    ADMIN_GATEWAY_SECRET: 'synthetic-admin-gateway-secret-of-32-bytes',
    AUTH_GATEWAY_SECRET: 'synthetic-client-ip-gateway-secret-32-bytes',
    AUTH_TRUSTED_CLIENT_IP_HEADER: 'x-real-ip',
  }
  Object.assign(env, settings)
  const seen: Record<string, string>[] = []
  const fetch = t.mock.method(globalThis, 'fetch', (_url: string, init: RequestInit) => {
    seen.push(init.headers as Record<string, string>)
    return Response.json({ admin, token: 'fixture' })
  })
  try {
    await send('auth/login', login, { extra: { 'x-real-ip': '203.0.113.7' } })
    assert.deepEqual(seen[0], {
      'X-Admin-Gateway-Secret': settings.ADMIN_GATEWAY_SECRET,
      'X-Auth-Client-IP': '203.0.113.7',
      'X-Auth-Gateway-Secret': settings.AUTH_GATEWAY_SECRET,
      'Content-Type': 'application/json',
    })
    await send('auth/login', login, { extra: { 'x-real-ip': '203.0.113.7, 198.51.100.1' } })
    assert.deepEqual(seen[1], {
      'X-Admin-Gateway-Secret': settings.ADMIN_GATEWAY_SECRET,
      'Content-Type': 'application/json',
    })
    delete env.AUTH_TRUSTED_CLIENT_IP_HEADER
    assert.equal((await send('auth/login', login)).status, 502)
    assert.equal(fetch.mock.callCount(), 2)
  } finally {
    for (const key of Object.keys(settings)) delete env[key]
  }
})

test('production forbids insecure gateway configuration before sending credentials', async (t) => {
  const original = process.env.NODE_ENV
  const env: Record<string, string | undefined> = process.env
  env.NODE_ENV = 'production'
  const fetch = t.mock.method(globalThis, 'fetch', () => Response.json({}))
  try {
    assert.equal((await send('auth/login', login)).status, 503)
    process.env.APP_ORIGIN = 'https://localhost:3103'
    assert.equal((await send('auth/login', login)).status, 502)
    assert.equal(fetch.mock.callCount(), 0)
  } finally {
    if (original === undefined) delete env.NODE_ENV
    else env.NODE_ENV = original
    process.env.APP_ORIGIN = 'http://localhost:3103'
  }
})
test('deny wrong or missing origin, sibling ports, cross-site requests and unsafe paths before fetch', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', () => Response.error())
  for (const options of [
    { origin: '' },
    { origin: 'http://localhost:3100' },
    { origin: 'http://localhost:3103.invalid' },
    { site: 'same-site' },
    { host: 'localhost:3100' },
  ]) {
    assert.equal((await send('auth/login', login, options)).status, 403)
  }
  for (const path of [
    'users/a/delete',
    'organizations/..',
    'users/%2f',
    'auth/session',
    'invitations/1',
    'dashboard?q=1',
    'users?page=1&page=2',
    'organizations/1/archive',
  ]) {
    assert.ok([400, 404].includes((await send(path, undefined, { token: 'fixture' })).status))
  }
  assert.equal((await send('auth/login', { ...login, role: 'admin' })).status, 400)
  assert.equal((await send('auth/login', login, { content: 'text/plain' })).status, 400)
  assert.equal((await send('auth/login', { ...login, password: 'a'.repeat(18000) })).status, 400)
  assert.equal((await send('users')).status, 401)
  assert.equal(await currentAdmin(), null)
  assert.equal(mock.mock.callCount(), 0)
})
test('route filters, server session check, and logout use bearer credentials only', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) => {
    const headers = new Headers(init.headers)
    assert.equal(headers.get('Authorization'), 'Bearer fixture')
    assert.equal(headers.has('Cookie'), false)
    if (url.endsWith('auth/me')) return Response.json({ admin })
    if (url.endsWith('auth/logout')) return Response.json({ ok: true })
    assert.equal(url, 'http://localhost:3101/admin/users?verified=true&page=1')
    return Response.json({ items: [{ id: 1, token: 'private' }] })
  })
  const options = { token: 'fixture', origin: '' }
  assert.deepEqual(await currentAdmin(options.token), admin)
  const res = await send('users?verified=true&page=1', undefined, options)
  assert.deepEqual(await res.json(), { items: [{ id: 1 }] })
  const logout = await send('auth/logout', {}, { token: options.token })
  assert.match(logout.headers.get('set-cookie')!, /Max-Age=0/)
  assert.equal(mock.mock.callCount(), 3)
})
test('preserves reauthentication challenge and sanitizes failures', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', () =>
    Response.json({ code: 'REAUTH_REQUIRED', message: 'private' }, { status: 403 }),
  )
  const options = { token: 'fixture' }
  const res = await send('organizations/123/suspend', { reason: 'example' }, options)
  assert.equal(res.status, 403)
  assert.deepEqual(await res.json(), {
    code: 'REAUTH_REQUIRED',
    message: 'Confirm your password to continue.',
  })
  mock.mock.mockImplementation(() => Response.json({ message: 'private' }, { status: 401 }))
  const expired = await send('dashboard', undefined, options)
  assert.match(expired.headers.get('set-cookie')!, /Max-Age=0/)
  assert.doesNotMatch(await expired.text(), /private/)
  mock.mock.mockImplementation(() => {
    throw Error('private')
  })
  const logout = await send('auth/logout', {}, options)
  assert.equal(logout.status, 502)
  assert.match(logout.headers.get('set-cookie')!, /Max-Age=0/)
  assert.doesNotMatch(await logout.text(), /private/)
})

test('corrected resend challenges, confirms separately and retries without credentials', async (t) => {
  const options = { token: 'fixture' }
  const address = { email: 'new@example.test' }
  const path = 'invitations/123/resend'
  const requests: [string, unknown][] = []
  t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) => {
    requests.push([url.split('/admin/')[1], JSON.parse(String(init.body))])
    if (requests.length === 1) return Response.json({ code: 'REAUTH_REQUIRED' }, { status: 403 })
    if (requests.length === 2) return Response.json({ ok: true })
    return Response.json({ deliveryStatus: 'failed' })
  })
  assert.equal((await send(path, address, options)).status, 403)
  assert.equal((await send('auth/reauthenticate', { password: 'example' }, options)).status, 200)
  assert.deepEqual(await (await send(path, address, options)).json(), { deliveryStatus: 'failed' })
  assert.deepEqual(requests, [
    [path, address],
    ['auth/reauthenticate', { password: 'example' }],
    [path, address],
  ])
  assert.equal((await send(path, { ...address, password: 'example' }, options)).status, 400)
})
