export const statuses = {
  pending_verification: 'Awaiting verification',
  verified: 'Verified',
  restricted: 'Processing restricted',
  resolved: 'Resolved',
  declined: 'Declined',
}

export const methods = {
  known_contact: 'Existing verified contact',
  in_person: 'In-person identity check',
  guardian_or_representative: 'Guardian or representative check',
}

export const decisions = {
  verify: 'Verify identity and authority',
  restrict: 'Restrict processing',
  resolve: 'Record resolution',
  decline: 'Decline request',
  anonymize: 'Anonymize player and close',
}

export type Decision = keyof typeof decisions
export type PrivacyCase = {
  id: string
  requester: string | null
  organization: string | null
  organization_id: string | null
  player_id: string | null
  kind: 'access' | 'rectification' | 'withdrawal' | 'deletion'
  subject: 'account' | 'player'
  status: keyof typeof statuses
  created_at: string
  details: string
  resolution: string | null
  events: { action: Decision; created_at: string; note: string; reviewer: string }[]
}

export function reviewOptions(item: PrivacyCase): Decision[] {
  if (item.status === 'declined' || item.status === 'resolved') return []
  const player = item.subject === 'player'
  if (!item.requester || (player && (!item.organization_id || !item.player_id))) return ['decline']
  if (item.status === 'pending_verification') return ['verify', 'decline']
  const deletion = player && item.kind === 'deletion'
  if (item.status === 'restricted')
    return deletion ? ['anonymize', 'resolve', 'decline'] : ['resolve', 'decline']
  if (deletion || (player && item.kind === 'withdrawal')) return ['restrict', 'decline']
  return ['resolve', 'restrict', 'decline']
}

// The portal client transports string fields. The gateway maps the checkbox to a strict boolean.
export function decisionPayload(id: string, action: Decision, data: FormData): Record<string, string> {
  const payload: Record<string, string> = { id, action, note: String(data.get('note') ?? '').trim() }
  if (action === 'verify') payload.method = String(data.get('method') ?? '')
  if ((action === 'verify' || action === 'anonymize') && data.has('confirmed'))
    payload.confirmed = 'true'
  if (data.has('resolution')) payload.resolution = String(data.get('resolution')).trim()
  return payload
}
