export type Admin = { id: string; name: string | null; email: string }
export type Org = {
  id: string
  name: string
  ownerId: string
  ownerName: string | null
  ownerEmail: string
  leagueCount: number
  status: 'active' | 'suspended' | 'archived'
  createdAt: string
  suspendedAt: string | null
  suspensionReason: string | null
  archivedAt: string | null
}
export type OrgDetail = Org & { seasonCount: number; teamCount: number; playerCount: number }
export type User = Admin & {
  emailVerified: boolean
  createdAt: string
  organizationCount: number
  administratorCount: number
  scorekeeperCount: number
}
export type UserDetail = User & {
  administrations: { id: string; name: string }[]
  organizations: { id: string; name: string }[]
  leagues: { id: string; name: string; organizationName: string }[]
}
export type Invite = {
  id: string
  organizationName: string
  organizationId: string | null
  email: string
  type: 'onboarding' | 'transfer'
  status: 'pending' | 'accepted' | 'expired' | 'revoked'
  deliveryStatus: 'pending' | 'sent' | 'failed'
  createdAt: string
  expiresAt: string
}
export type Access = {
  owner: Admin
  transfer: Invite | null
  administrators: { userId: string; email: string; name: string | null }[]
  scorekeepers: {
    leagueId: string
    leagueName: string
    userId: string
    name: string | null
    email: string
  }[]
}
export type League = { id: string; name: string; seasonCount: number; published: boolean }
export type Activity = {
  id: string
  action: string
  actor: string
  organizationId: string | null
  organizationName: string | null
  metadata: Record<string, unknown>
  createdAt: string
}
export type Page<T> = { items: T[]; page: number; pageSize: number; total: number }
export type Dashboard = {
  totalOrganizations: number
  activeOrganizations: number
  suspendedOrganizations: number
  archivedOrganizations: number
  totalUsers: number
  pendingInvitations: number
  totalLeagues: number
  activeSeasons: number
  feedbackAwaiting: number
  openErrors: number
  recentOrganizations: Org[]
  invitations: Invite[]
  activity: Activity[]
}
