import 'server-only'
import { apiHeaders } from './api-headers.ts'
import { decisions, methods, statuses } from './privacy.ts'

const path = '/admin/privacy-requests'
const fields = ['id', 'action', 'method', 'confirmed', 'note', 'resolution']
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i

function reply(status: number, data: unknown) {
  return Response.json(data, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    },
  })
}

function origin(value: string | undefined, local: string) {
  const production = process.env.NODE_ENV === 'production'
  const configured = value || (production ? '' : local)
  if (!URL.canParse(configured)) return
  const url = new URL(configured)
  if (
    url.origin === configured &&
    (url.protocol === 'https:' || (!production && url.protocol === 'http:'))
  )
    return url
}

async function decision(request: Request) {
  if (!request.body || request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json')
    return
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0,
    raw = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    bytes += value.byteLength
    if (bytes > 16384) {
      await reader.cancel()
      return
    }
    raw += decoder.decode(value, { stream: true })
  }
  const data = JSON.parse(raw + decoder.decode())
  if (!data || typeof data !== 'object' || Array.isArray(data)) return
  if (
    Object.entries(data).some(
      ([key, value]) => !fields.includes(key) || typeof value !== 'string' || !value.trim(),
    )
  )
    return
  const { id, action, method, confirmed, note, resolution } = data
  if (
    !uuid.test(id) ||
    !Object.hasOwn(decisions, action) ||
    !note ||
    note.trim().length < 5 ||
    note.length > 900
  )
    return
  if (action === 'verify' ? !Object.hasOwn(methods, method) : method !== undefined) return
  const confirm = action === 'verify' || action === 'anonymize'
  if (confirm ? confirmed !== 'true' : confirmed !== undefined) return
  if ((action === 'resolve' || action === 'anonymize') && !resolution) return
  if (
    resolution &&
    (['verify', 'restrict'].includes(action) || resolution.trim().length < 5 || resolution.length > 1000)
  )
    return
  return {
    id,
    body: JSON.stringify({ action, method, note, resolution, confirmed: confirm ? true : undefined }),
  }
}

export async function privacyGateway(request: Request, token?: string) {
  const app = origin(process.env.APP_ORIGIN, 'http://localhost:3103')
  const upstream = origin(process.env.AUTH_API_URL, 'http://localhost:3101')
  if (!app || !upstream) return reply(503, { message: 'Check the admin service configuration.' })
  const { method, headers } = request
  const read = method === 'GET'
  if (!read && method !== 'POST') return reply(405, { message: 'Unknown operation.' })
  if (
    headers.get('host') !== app.host ||
    ((!read || headers.has('origin')) && headers.get('origin') !== app.origin) ||
    (headers.has('sec-fetch-site') && headers.get('sec-fetch-site') !== 'same-origin')
  ) {
    return reply(403, { message: 'Use the configured admin portal address.' })
  }
  if (!token) return reply(401, { message: 'Sign in to continue.' })
  const filters = new URL(request.url).searchParams
  for (const [key, value] of filters) {
    const valid =
      key === 'page'
        ? /^[1-9]\d{0,5}$/.test(value) && Number(value) <= 100000
        : key === 'status' && Object.hasOwn(statuses, value)
    if (!read || !valid || filters.getAll(key).length !== 1)
      return reply(400, { message: 'Invalid filters.' })
  }
  const update = read ? undefined : await decision(request).catch(() => undefined)
  if (!read && !update) return reply(400, { message: 'Check your decision and required fields.' })
  const suffix = update ? '/' + update.id + '/review' : filters.size ? '?' + filters.toString() : ''
  try {
    const result = await fetch(upstream.origin + path + suffix, {
      method,
      body: update?.body,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: {
        ...apiHeaders(request),
        Authorization: 'Bearer ' + token,
        ...(update ? { 'Content-Type': 'application/json' } : {}),
      },
    })
    if (!result.ok) {
      if (result.status === 403 && (await result.json().catch(() => null))?.code === 'REAUTH_REQUIRED')
        return reply(403, { code: 'REAUTH_REQUIRED', message: 'Confirm your password to continue.' })
      const errors: Record<number, string> = {
        400: 'Check the decision and required fields.',
        401: 'Your session expired.',
        403: 'Access denied.',
        404: 'Request not found.',
        409: 'The request or player has changed. Refresh and review the current status.',
        429: 'Too many requests. Try again later.',
      }
      return reply(errors[result.status] ? result.status : 502, {
        message: errors[result.status] ?? 'The privacy service is unavailable.',
      })
    }
    const data = await result.json()
    return reply(
      200,
      JSON.parse(
        JSON.stringify(data, (key, value) =>
          /token|password|secret|authorization|cookie/i.test(key) ? undefined : value,
        ),
      ),
    )
  } catch {
    return reply(502, { message: 'The privacy service is unavailable.' })
  }
}
