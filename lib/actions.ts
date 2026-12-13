import type { Org, Invite } from './models.ts'

export const orgActions = {
  active: ['rename', 'transfer', 'suspend', 'archive'],
  suspended: ['rename', 'transfer', 'reactivate', 'archive'],
  archived: ['restore'],
} as const
export type OrgAction = (typeof orgActions)[Org['status']][number]
export type Action =
  | { kind: OrgAction; org: Org }
  | { kind: 'resend' | 'replace' | 'revoke'; invite: Invite }
  | { kind: 'create' | 'others' }
export function canManage(invite: Invite) {
  return invite.status === 'pending' || invite.status === 'expired'
}
export function describe(action: Action) {
  const { kind } = action
  if ('org' in action) {
    const { name, id, suspendedAt } = action.org
    const base = 'organizations/' + id
    const [title, detail, success] = {
      rename: ['Rename organization', 'Change the name of ' + name + '.', 'Organization renamed'],
      transfer: [
        'Transfer ownership',
        'Invite a new owner for ' + name + '. The current owner keeps access until acceptance.',
        'Transfer invitation created',
      ],
      suspend: [
        'Suspend organization',
        'Block management of ' + name + '. Published pages stay visible.',
        'Organization suspended',
      ],
      reactivate: [
        'Reactivate organization',
        'Restore management access to ' + name + '.',
        'Organization reactivated',
      ],
      archive: [
        'Archive organization',
        'Block management, cancel pending transfers and hide all published pages for ' + name + '.',
        'Organization archived',
      ],
      restore: [
        'Restore organization',
        'Restore ' +
          name +
          ' and its published pages. ' +
          (suspendedAt ? 'The organization will remain suspended.' : 'Management access will resume.'),
        'Organization restored',
      ],
    }[action.kind]
    return { title, detail, success, path: kind === 'rename' ? base : base + '/' + kind }
  }
  if ('invite' in action) {
    const { id, email, organizationName } = action.invite
    const [title, detail, success] = {
      resend: [
        'Resend invitation',
        'Send a new link to ' + email + '. The previous link will stop working.',
        'Invitation resent',
      ],
      replace: [
        'Replace email',
        'Replace ' + email + ' and send a new link. The previous link will stop working.',
        'Invitation updated',
      ],
      revoke: [
        'Revoke invitation',
        'Invalidate the invitation for ' + email + '.',
        'Invitation revoked',
      ],
    }[action.kind]
    return {
      title,
      detail: organizationName + ' · ' + detail,
      success,
      path: 'invitations/' + id + '/' + (kind === 'revoke' ? 'revoke' : 'resend'),
    }
  }
  if (kind === 'others')
    return {
      title: 'Sign out other sessions',
      detail: 'End all other sessions for your administrator account. You will stay signed in here.',
      path: 'auth/sign-out-others',
      success: 'Other sessions signed out',
    }
  return {
    title: 'New organization',
    detail: 'The organization will be created when the owner accepts the invitation.',
    path: 'invitations',
    success: 'Owner invitation created',
  }
}
export function payload(kind: Action['kind'], data: FormData): Record<string, string> {
  const value = (key: string) => String(data.get(key) ?? '').trim()
  switch (kind) {
    case 'create':
      return { organizationName: value('organizationName'), email: value('email') }
    case 'replace':
    case 'transfer':
      return { email: value('email') }
    case 'rename':
      return { name: value('name') }
    case 'suspend':
      return { reason: value('reason') }
    default:
      return {}
  }
}
