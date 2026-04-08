import { TARGET_AGENT_VERSION } from '@/lib/types'
import { TWorkerStats } from '@/shared/types/office.types'
import {
  getWorkerInvitedAt,
  getWorkerInviteStatus,
  getWorkerStatus,
  getWorkerLastSeen,
} from '@/shared/utils/worker-utils'

export type ActionStatusType = 'error' | 'warning' | 'success'

export interface ActionStatus {
  action: string
  type: ActionStatusType
  tooltip: string
  category: 'not_invited' | 'expired' | 'not_installed' | 'outdated' | 'offline' | 'inactive' | 'ok'
}

export function getActionRequired(employee: TWorkerStats): ActionStatus {
  const status = getWorkerStatus(employee)
  const invitedAt = getWorkerInvitedAt(employee)
  const inviteStatus = getWorkerInviteStatus(employee)
  const now = new Date()
  const lastSeen = getWorkerLastSeen(employee)
  const hasAgent = !!employee.agent?.id

  if (!employee.worker.invitation) {
    return {
      action: '✔ Установлен администратором',
      type: 'success',
      tooltip: 'Доступ выдал администратор',
      category: 'ok',
    }
  }
  if (status === 'not_invited') {
    return {
      action: '⚠ Выдать доступ',
      type: 'warning',
      tooltip: 'Сотруднику не был выдан доступ',
      category: 'not_invited',
    }
  } else if (status === 'invited') {
    if (inviteStatus === 'expired') {
      return {
        action: '⚠ Код истёк',
        type: 'error',
        tooltip: 'Код приглашения истёк, нужно перевыдать',
        category: 'expired',
      }
    } else {
      const daysInvited = Math.floor((now.getTime() - invitedAt.getTime()) / 86400000)
      if (daysInvited > 2) {
        return {
          action: `⚠ Не установил (${daysInvited} дн)`,
          type: 'warning',
          tooltip: 'Сотрудник не установил агент более 2 дней',
          category: 'not_installed',
        }
      } else {
        return {
          action: '✔ Приглашение отправлено',
          type: 'success',
          tooltip: 'Ожидание установки агента',
          category: 'ok',
        }
      }
    }
  } else if (status === 'active') {
    if (!hasAgent) {
      return {
        action: '⚠ Требует проверки',
        type: 'error',
        tooltip: 'Статус активен, но нет агентов',
        category: 'inactive',
      }
    } else {
      const hasOutdated = false

      if (hasOutdated) {
        return {
          action: '⚠ Требует обновления',
          type: 'warning',
          tooltip: `Один или несколько агентов требуют обновления до ${TARGET_AGENT_VERSION}`,
          category: 'outdated',
        }
      } else {
        if (lastSeen && lastSeen.getTime() > 0) {
          const minsOffline = Math.floor((now.getTime() - lastSeen.getTime()) / 60000)
          if (minsOffline > 30) {
            return {
              action: `⚠ Оффлайн ${Math.floor(minsOffline / 60)}h`,
              type: 'warning',
              tooltip: `Агент оффлайн более ${Math.floor(minsOffline / 60)} часов`,
              category: 'offline',
            }
          } else {
            return {
              action: '✔ Всё ок',
              type: 'success',
              tooltip: 'Все агенты работают нормально',
              category: 'ok',
            }
          }
        }
      }
    }
  }

  return {
    action: '',
    type: 'success',
    tooltip: '',
    category: 'ok',
  }
}
