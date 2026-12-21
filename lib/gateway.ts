import 'server-only'
import { apiHeaders } from './api-headers.ts'

export const sessionCookie = '__Host-shotclock-admin'
const cookieFlags = 'Path=/; HttpOnly; Secure; SameSite=Strict'
const list = ['page', 'pageSize', 'search']
const reads: [RegExp, string[]][] = [
  [/^(auth\/me|dashboard)$/, []],
  [/^organizations$/, [...list, 'status', 'sort', 'order']],
  [/^users$/, [...list, 'verified', 'role']],
  [/^invitations$/, [...list, 'type', 'status']],
  [/^activity$/, [...list, 'organizationId', 'action', 'from', 'to']],
  [/^organizations\/[\w-]+(\/(leagues|access))?$/, []],
  [/^users\/[\w-]+$/, []],
  [/^feedback$/, ['page', 'view', 'kind', 'priority', 'organizationId', 'reference']],
  [/^feedback\/[\w-]+$/, []],
  [/^errors$/, ['page', 'status', 'source', 'reference']],
  [/^system$/, []],
]
const writes: [RegExp, string[]][] = [
  [/^POST auth\/login$/, ['email', 'password']],
  [/^POST auth\/(logout|sign-out-others)$/, []],
  [/^POST auth\/change-password$/, ['currentPassword', 'newPassword']],
  [/^POST auth\/reauthenticate$/, ['password']],
  [/^PATCH organizations\/[\w-]+$/, ['name']],
  [/^POST organizations\/[\w-]+\/suspend$/, ['reason']],
  [/^POST organizations\/[\w-]+\/transfer$/, ['email']],
  [/^POST organizations\/[\w-]+\/(archive|restore|reactivate)$/, []],
  [/^POST invitations$/, ['organizationName', 'email']],
  [/^POST invitations\/[\w-]+\/resend$/, ['email']],
  [/^POST invitations\/[\w-]+\/revoke$/, []],
  [/^POST feedback\/[\w-]+\/update$/, ['status', 'priority', 'reply', 'note']],
  [/^POST errors\/[\w-]+\/resolve$/, []],
]

function reply(data: unknown, status = 200, cookie?: string) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
  })
  if (cookie !== undefined)
    headers.set(
      'Set-Cookie',
      sessionCookie +
        '=' +
        encodeURIComponent(cookie) +
        '; ' +
        cookieFlags +
        (cookie ? '' : '; Max-Age=0'),
    )
  return Response.json(data, { status, headers })
}
function error(status: number, message: string, clear = false) {
  return reply({ message }, status, clear ? '' : undefined)
}

function configuredOrigin(value: string | undefined, local: string) {
  const production = process.env.NODE_ENV === 'production'
  const origin = value || (production ? '' : local)
  if (!URL.canParse(origin)) return null
  const url = new URL(origin)
  if (origin !== url.origin || !['https:', 'http:'].includes(url.protocol)) return null
  if (production && url.protocol !== 'https:') return null
  return origin
}

function upstream(path: string, token?: string, method = 'GET', body?: string, request?: Request) {
  const origin = configuredOrigin(process.env.AUTH_API_URL, 'http://localhost:3101')
  if (!origin) throw new Error('Invalid admin API configuration')
  return fetch(origin + '/admin/' + path, {
    method,
    body,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      ...apiHeaders(request),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
  })
}

function identity(data: Record<string, unknown>) {
  const { id, name, email } = data.admin as Record<string, unknown>
  if (typeof id !== 'string' || typeof email !== 'string' || (name !== null && typeof name !== 'string'))
    throw Error('Invalid account')
  return { id, email, name }
}

export async function currentAdmin(token?: string) {
  if (!token) return null
  const result = await upstream('auth/me', token)
  if ([401, 403].includes(result.status)) return null
  if (!result.ok) throw Error('Account unavailable')
  return identity(await result.json())
}

async function readBody(request: Request, fields: string[], optional: boolean) {
  if (
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json' ||
    !request.body
  )
    return
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let raw = '',
    size = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.length
    if (size > 16384) {
      await reader.cancel()
      return
    }
    raw += decoder.decode(value, { stream: true })
  }
  const parsed = JSON.parse(raw + decoder.decode())
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return
  if (!optional && Object.keys(parsed).length !== fields.length) return
  if (
    Object.entries(parsed).some(
      ([key, value]) =>
        !fields.includes(key) ||
        typeof value !== 'string' ||
        !(key.toLowerCase().includes('password') ? value : value.trim()),
    )
  )
    return
  return JSON.stringify(parsed)
}

function publicData(data: unknown) {
  return JSON.parse(
    JSON.stringify(data, (key, value) =>
      /token|password|secret|authorization|cookie/i.test(key) ? undefined : value,
    ),
  )
}

export async function gateway(request: Request, segments: string[], token?: string) {
  const origin = configuredOrigin(process.env.APP_ORIGIN, 'http://localhost:3103')
  if (!origin) return error(503, 'The admin portal needs a valid origin.')
  const { headers, method } = request
  const read = method === 'GET'
  const site = headers.get('sec-fetch-site')
  if (
    headers.get('host') !== new URL(origin).host ||
    ((!read || headers.has('origin')) && headers.get('origin') !== origin) ||
    (site && site !== 'same-origin')
  )
    return error(403, 'Use the configured admin portal address.')
  if (segments.some((segment) => !/^[-\w]+$/.test(segment))) return error(404, 'Unknown action.')
  const path = segments.join('/')
  const fields = (read ? reads : writes).find(([pattern]) =>
    pattern.test(read ? path : method + ' ' + path),
  )?.[1]
  if (!fields) return error(404, 'Unknown action.')
  const query = new URL(request.url).searchParams
  for (const key of query.keys()) {
    if (!read || !fields.includes(key) || query.getAll(key).length !== 1)
      return error(400, 'Invalid filters.')
  }
  const login = path === 'auth/login',
    logout = path === 'auth/logout'
  if (!login && !token) return error(401, 'Sign in to continue.', true)
  // A resend may correct the email, and a feedback update sends only the fields that changed.
  const optional = path.endsWith('/resend') || /^feedback\/[\w-]+\/update$/.test(path)
  const body = read ? undefined : await readBody(request, fields, optional).catch(() => undefined)
  if (!read && !body) return error(400, 'Check the required fields.')
  try {
    const result = await upstream(
      path + (query.size ? '?' + query : ''),
      login ? undefined : token,
      method,
      body,
      request,
    )
    if (!result.ok) {
      const status = result.status
      if (status === 403 && (await result.json().catch(() => null))?.code === 'REAUTH_REQUIRED')
        return reply({ code: 'REAUTH_REQUIRED', message: 'Confirm your password to continue.' }, 403)
      if (status === 401)
        return error(401, login ? 'Incorrect email or password.' : 'Your session has expired.', !login)
      if (status === 403 && ['auth/reauthenticate', 'auth/change-password'].includes(path))
        return error(403, 'Check your current password.')
      const messages: Record<number, string> = {
        400: 'Check the information you entered and try again.',
        403: 'You do not have permission for this action.',
        404: 'This record could not be found.',
        409: 'This conflicts with an existing record. Refresh and check its current status.',
        422: 'Check the information you entered and try again.',
        429: 'Too many requests. Wait a moment and try again.',
      }
      return error(
        messages[status] ? status : 502,
        messages[status] ?? 'The admin service is unavailable.',
        logout,
      )
    }
    const data = await result.json()
    if (login || path === 'auth/me') {
      const admin = identity(data)
      if (login && (typeof data.token !== 'string' || !data.token || /\s/.test(data.token)))
        throw Error('Invalid session')
      return reply({ admin }, 200, login ? data.token : undefined)
    }
    if (path.startsWith('auth/')) {
      if (data.ok !== true) throw Error('Invalid response')
      return reply({ ok: true }, 200, logout ? '' : undefined)
    }
    return reply(publicData(data))
  } catch {
    return error(502, 'Could not reach the admin service. Refresh before retrying.', logout)
  }
}
