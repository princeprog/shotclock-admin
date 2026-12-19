export const actions = [
  'admin_login_failed',
  'admin_login',
  'admin_logout',
  'admin_reauthenticated',
  'admin_other_sessions_revoked',
  'admin_password_changed',
  'admin_created',
  'admin_password_reset',
  'organization_invited',
  'organization_created',
  'organization_renamed',
  'organization_suspended',
  'organization_reactivated',
  'organization_archived',
  'organization_restored',
  'transfer_started',
  'ownership_transferred',
  'invitation_revoked',
  'invitation_resent',
]
export function humanize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).replaceAll('_', ' ')
}
export const filters = {
  organizations: {
    status: ['active', 'suspended', 'archived'],
    sort: ['name', 'createdAt'],
    order: ['asc', 'desc'],
  },
  users: { role: ['owner', 'admin', 'scorekeeper'], verified: ['true', 'false'] },
  invitations: {
    status: ['pending', 'accepted', 'expired', 'revoked'],
    type: ['onboarding', 'transfer'],
  },
  activity: { action: actions, from: [], to: [], organizationId: [] },
}
export type Resource = keyof typeof filters

export function listParams(
  resource: Resource,
  params: Pick<URLSearchParams, 'get'>,
  organizationId?: string,
) {
  const query = new URLSearchParams()
  const page = Number(params.get('page'))
  query.set('page', Number.isInteger(page) && page > 0 && page <= 1000000 ? String(page) : '1')
  query.set('pageSize', '20')
  const search = params.get('search')?.trim()
  if (search) query.set('search', search.slice(0, 254))
  for (const [key, allowed] of Object.entries<string[]>(filters[resource])) {
    const value = params.get(key)
    if (!value) continue
    if (
      allowed.includes(value) ||
      (key === 'organizationId' && /^[\w-]+$/.test(value)) ||
      (['from', 'to'].includes(key) && /^\d{4}-\d\d-\d\d$/.test(value))
    )
      query.set(key, value)
  }
  if (organizationId) query.set('organizationId', organizationId)
  if (resource === 'organizations') {
    if (!query.has('sort')) query.set('sort', 'name')
    if (!query.has('order')) query.set('order', 'asc')
  }
  return query
}
