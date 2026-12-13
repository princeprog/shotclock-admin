import { useQuery } from '@tanstack/react-query'

export class ApiError extends Error {
  code?: string
  status?: number
  constructor(message: string, code?: string, status?: number) {
    super(message)
    this.code = code
    this.status = status
  }
}

export async function api<T>(
  path: string,
  body?: Record<string, string>,
  method = body ? 'POST' : 'GET',
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch('/api/admin/' + path, {
    method,
    signal,
    cache: 'no-store',
    mode: 'same-origin',
    referrerPolicy: 'origin',
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  })
  if (res.status === 401 && path !== 'auth/login') {
    window.location.replace('/login?expired=1')
    throw new ApiError('Sign in to continue.')
  }
  const data = await res.json().catch(() => null)
  if ((res.ok && path === 'auth/login') || path === 'auth/logout') {
    try {
      localStorage.setItem('admin-session-change', String(Date.now()))
    } catch {
      /* Storage may be blocked. */
    }
  }
  if (!res.ok || !data)
    throw new ApiError(data?.message || 'The admin service is unavailable.', data?.code, res.status)
  return data
}

export function useResource<T>(path: string) {
  return useQuery({
    queryKey: ['admin', path],
    queryFn: ({ signal }) => api<T>(path, undefined, 'GET', signal),
  })
}

export function message(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : 'Connection failed. Check your network and try again.'
}
