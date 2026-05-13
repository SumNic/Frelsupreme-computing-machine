import { TWorkerStats } from '@/shared/types/office.types'
import { TInvitation } from '@/shared/types/gfps.types'
import type { InviteStatus } from '@/lib/types'

export type UiEmployeeStatus = 'not_invited' | 'invited' | 'active' | 'inactive'

// const parseInviteData = (invitation?: TInvitation | null) => {
//   if (!invitation?.data) return null
//   try {
//     return invitation.data
//   } catch {
//     return null
//   }
// }

export const wasInviteSent = (invitation?: TInvitation | null): boolean => {
  // const parsed = parseInviteData(invitation)
  return invitation?.data?.is_sent === '1'
}

export const getWorkerDisplayName = (employee: TWorkerStats) => {
  const w = employee.worker
  const composed = [w.firstName, w.lastName].filter(Boolean).join(' ')
  return composed || w.username || '—'
}

export const getWorkerEmail = (employee: TWorkerStats) => {
  return employee.worker.email || ''
}

export const getWorkerInviteToken = (employee: TWorkerStats) => {
  return employee.worker.invitation?.token || 'N/A'
}

export const getWorkerInviteStatus = (employee: TWorkerStats): InviteStatus => {
  const status = employee.worker.invitation?.status
  if (status === 'pending') return 'new'
  if (status === 'claimed') return 'used'
  if (status === 'superseded' || status === 'revoked') return 'expired'
  return 'used'
}

export const getWorkerInvitedAt = (employee: TWorkerStats) => {
  const created = employee.worker.invitation?.created
  return created ? new Date(created) : new Date(0)
}

export const getWorkerStatus = (employee: TWorkerStats): UiEmployeeStatus => {
  const invitation = employee.worker.invitation
  if (!invitation) return employee.status === 'online' ? 'active' : 'inactive'

  if (invitation.status === 'claimed') {
    return employee.status === 'online' ? 'active' : 'inactive'
  }

  const inviteSent = wasInviteSent(invitation)
  if (!inviteSent) return 'not_invited'

  if (invitation.status === 'pending') return 'invited'
  return 'not_invited'
}

export const getWorkerAgentCount = (employee: TWorkerStats) => {
  return employee.agent?.id ? 1 : 0
}

export const getWorkerLastSeen = (employee: TWorkerStats) => {
  return employee.lastActivityTime
}
