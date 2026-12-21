export type SystemStatus = {
  checkedAt: string
  database: { ok: boolean; latencyMs: number | null }
  latestMigration: string | null
  startedAt: string
  uptimeSeconds: number
  release: string | null
  openErrors: number | null
}

export type ErrorGroup = {
  id: string
  reference: string
  source: 'api' | 'organizer'
  name: string
  message: string
  route: string
  status: number | null
  stack: string | null
  count: number
  first_seen_at: string
  last_seen_at: string
  resolved_at: string | null
  resolved_by: string | null
}

export const errorViews = { open: 'Open', resolved: 'Resolved', all: 'All' }
export const sources = { api: 'API', organizer: 'Organizer app' }

export function errorParams({ status, source, reference, page }: { status: string; source: string; reference: string; page: number }) {
  const params = new URLSearchParams({ page: String(page), status })
  if (Object.hasOwn(sources, source)) params.set('source', source)
  if (/^ERR-[0-9A-F]{8}$/i.test(reference.trim())) params.set('reference', reference.trim().toUpperCase())
  return params
}

export function uptime(seconds: number) {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (days) return `${days} d ${hours} h`
  if (hours) return `${hours} h ${minutes} min`
  return `${minutes} min`
}
