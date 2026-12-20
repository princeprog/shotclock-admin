export const views = { awaiting: 'Needs a reply', open: 'All open', closed: 'Closed', all: 'All feedback' }
export const kinds = { problem: 'Problem', suggestion: 'Suggestion', question: 'Question' }
export const impacts = { blocking: 'Blocking', major: 'Major', minor: 'Minor' }
export const statuses = { new: 'New', reviewing: 'Under review', planned: 'Planned', resolved: 'Resolved', declined: 'Declined' }
export const priorities = { urgent: 'Urgent', high: 'High', normal: 'Normal', low: 'Low' }
export const contextLabels = {
  page: 'Page',
  browser: 'Browser',
  viewport: 'Screen',
  online: 'Connection',
  errorReference: 'Error reference',
  release: 'Release',
}

export type View = keyof typeof views
export type FeedbackRow = {
  id: string
  reference: string
  kind: keyof typeof kinds
  impact: keyof typeof impacts | null
  summary: string
  status: keyof typeof statuses
  priority: keyof typeof priorities | null
  awaiting_operator: boolean
  created_at: string
  updated_at: string
  organization_id: string | null
  organization: string | null
  submitter: string | null
}
export type FeedbackEvent = {
  id: string
  author: 'operator' | 'submitter'
  kind: 'change' | 'reply' | 'note' | 'comment'
  body: string | null
  status: keyof typeof statuses | null
  priority: keyof typeof priorities | null
  created_at: string
  operator: string | null
}
export type FeedbackDetail = FeedbackRow & {
  details: string
  context: Record<string, unknown>
  closed_at: string | null
  submitter_name: string | null
  events: FeedbackEvent[]
}
export type Filters = { view: View; kind: string; priority: string; reference: string; page: number }

export function queueParams({ view, kind, priority, reference, page }: Filters) {
  const params = new URLSearchParams({ page: String(page), view })
  if (kind) params.set('kind', kind)
  if (priority) params.set('priority', priority)
  if (/^FB-[0-9A-F]{8}$/i.test(reference.trim())) params.set('reference', reference.trim().toUpperCase())
  return params
}

export function contextValue(key: string, value: unknown) {
  if (key === 'online') return value === true ? 'Online' : value === false ? 'Offline' : 'Unknown'
  return typeof value === 'string' ? value : JSON.stringify(value)
}

// The portal gateway carries strings only. Unchanged choices and blank text are left out, so a save without
// a change is refused before it reaches the API.
export function updatePayload(current: Pick<FeedbackDetail, 'status' | 'priority'>, data: FormData) {
  const payload: Record<string, string> = {}
  const status = String(data.get('status') ?? '')
  const priority = String(data.get('priority') ?? '')
  const reply = String(data.get('reply') ?? '').trim()
  const note = String(data.get('note') ?? '').trim()
  if (Object.hasOwn(statuses, status) && status !== current.status) payload.status = status
  if (Object.hasOwn(priorities, priority) && priority !== current.priority) payload.priority = priority
  if (reply) payload.reply = reply
  if (note) payload.note = note
  return Object.keys(payload).length ? payload : null
}

export function eventLabel(event: FeedbackEvent) {
  if (event.kind === 'comment') return 'Sender added a comment'
  if (event.kind === 'reply') return 'Reply to sender'
  if (event.kind === 'note') return 'Private note'
  const changes = [
    event.status && 'status ' + statuses[event.status].toLowerCase(),
    event.priority && 'priority ' + priorities[event.priority].toLowerCase(),
  ].filter(Boolean)
  return 'Changed ' + changes.join(' and ')
}
