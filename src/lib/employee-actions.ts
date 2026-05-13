import { TWorkerStats } from '@/shared/types/office.types'
import { showAlert } from '@/shared/utils'
import { MailApiService } from '@/shared/api/mail.service'
import { GFPSApiService } from '@/shared/api/gfps.servise'
import { useOfficeStore } from '@/shared/store/office.store'
import {
  getWorkerDisplayName,
  getWorkerEmail,
  getWorkerInviteToken,
  getWorkerStatus,
} from '@/shared/utils/worker-utils'
import Servise from '@/shared/api/ibronevik.service'

export const EMPLOYEE_ACTION_LABELS = {
  SEND_INVITATIONS: 'Отправить приглашения',
  RESEND_INVITATIONS: 'Отправить заново',
  COPY_CODES: 'Скопировать коды',
} as const

export interface EmployeeActionsContext {
  filteredEmployees: TWorkerStats[]
  selectedRows: Set<string>
  onClearSelection: () => void
}

const fillTemplate = (template: string, data: Record<string, string>) => {
  return template.replace(/%(\w+)%/g, (_, key) => data[key] ?? '')
}

export function createEmployeeActions(context: EmployeeActionsContext) {
  const { filteredEmployees, selectedRows, onClearSelection } = context

  const markInvitationsSent = (inviteIds: number[]) => {
    if (inviteIds.length === 0) return
    const inviteIdSet = new Set(inviteIds.map(id => String(id)))
    useOfficeStore.setState(state => ({
      users: state.users.map(user => {
        const invitation = user.worker.invitation
        if (!invitation || !inviteIdSet.has(String(invitation.id))) return user
        return {
          ...user,
          worker: {
            ...user.worker,
            invitation: {
              ...invitation,
              data: {
                ...(invitation.data ?? {}),
                is_sent: '1',
              },
            },
          },
        }
      }),
    }))
  }

  return {
    canSendInvitations: () => {
      const selected = filteredEmployees.filter(
        emp =>
          selectedRows.has(String(emp.worker.id)) && emp.worker.invitation && getWorkerStatus(emp) === 'not_invited'
      )

      return selected.length > 0
    },

    canResendInvitations: () => {
      const selected = filteredEmployees.filter(
        emp => selectedRows.has(String(emp.worker.id)) && emp.worker.invitation && getWorkerStatus(emp) === 'invited'
      )
      return selected.length > 0
    },

    canCopyCodes: () => {
      const selected = filteredEmployees.filter(
        emp =>
          ((selectedRows.has(String(emp.worker.id)) && emp.worker.invitation) ||
            (emp.worker.invitation && selectedRows.has(String(-emp.worker.invitation.id)))) &&
          getWorkerStatus(emp) === 'invited'
      )
      return selected.length > 0
    },

    sendInvitations: async (confirmUrl?: string) => {
      const selectedEmployees = filteredEmployees.filter(
        emp => selectedRows.has(String(emp.worker.id)) && getWorkerStatus(emp) === 'not_invited'
      )

      if (selectedEmployees.length === 0) {
        showAlert({ text: ['Выберите сотрудников для отправки приглашений'] }, 2000)
        return false
      }

      // Check for missing emails
      const employeesWithoutEmail = selectedEmployees.filter(emp => !getWorkerEmail(emp))
      if (employeesWithoutEmail.length > 0) {
        showAlert({ text: [`${employeesWithoutEmail.length} сотруднику не указан email`] }, 2000)
        return false
      }

      const resolvedConfirmUrl = confirmUrl || (typeof window !== 'undefined' ? window.location.origin : '')

      if (!resolvedConfirmUrl) {
        showAlert({ text: ['Не удалось определить ссылку для приглашения'] }, 2000)
        return false
      }

      try {
        const res = await Servise.getData()
        const template = res.data.data.data.lang_vls['instruction']['1']
        const url = res.data.data.data.site_constants['url_install_1_0']['value']
        const emails = selectedEmployees.map(emp => getWorkerEmail(emp))
        const texts = selectedEmployees.map(emp =>
          fillTemplate(template, {
            name: getWorkerDisplayName(emp),
            token: getWorkerInviteToken(emp),
            url,
          })
        )

        const subject = 'Приглашение от CtrlDesk'
        await MailApiService.sendBulkMail(emails, subject, texts)
        const payload = selectedEmployees.reduce(
          (acc, emp) => {
            const inviteId = emp.worker.invitation?.id
            if (!inviteId) return acc
            acc[String(inviteId)] = { data: { is_sent: '1' } }
            return acc
          },
          {} as Record<string, { data: { is_sent: string } }>
        )
        if (Object.keys(payload).length > 0) {
          await GFPSApiService.updateManagerInvitations({ payload })
          markInvitationsSent(Object.keys(payload).map(id => Number(id)))
        }
        showAlert({ text: [`Приглашения отправлены ${selectedEmployees.length} сотрудникам`] }, 2000)
        onClearSelection()
        return true
      } catch (error) {
        showAlert({ text: ['Не удалось отправить приглашения'] }, 2000)
        return false
      }
    },

    resendInvitations: async (confirmUrl?: string) => {
      const selectedEmployees = filteredEmployees.filter(
        emp => selectedRows.has(String(emp.worker.id)) && getWorkerStatus(emp) === 'invited'
      )

      if (selectedEmployees.length === 0) {
        showAlert({ text: ['Выберите приглашённых сотрудников'] }, 2000)
        return false
      }

      const employeesWithoutEmail = selectedEmployees.filter(emp => !getWorkerEmail(emp))
      if (employeesWithoutEmail.length > 0) {
        showAlert({ text: [`${employeesWithoutEmail.length} сотруднику не указан email`] }, 2000)
        return false
      }

      const resolvedConfirmUrl = confirmUrl || (typeof window !== 'undefined' ? window.location.origin : '')

      if (!resolvedConfirmUrl) {
        showAlert({ text: ['Не удалось определить ссылку для приглашения'] }, 2000)
        return false
      }

      try {
        const res = await Servise.getData()
        const template = res.data.data.data.lang_vls['instruction']['1']
        const url = res.data.data.data.site_constants['url_install_1_0']['value']

        const emails = selectedEmployees.map(emp => getWorkerEmail(emp))
        const texts = selectedEmployees.map(emp =>
          fillTemplate(template, {
            name: getWorkerDisplayName(emp),
            token: getWorkerInviteToken(emp),
            url,
          })
        )
        const subject = 'Повторное приглашение от CtrlDesk'
        await MailApiService.sendBulkMail(emails, subject, texts)
        const payload = selectedEmployees.reduce(
          (acc, emp) => {
            const inviteId = emp.worker.invitation?.id
            if (!inviteId) return acc
            acc[String(inviteId)] = { data: { is_sent: '1' } }
            return acc
          },
          {} as Record<string, { data: { is_sent: string } }>
        )
        if (Object.keys(payload).length > 0) {
          await GFPSApiService.updateManagerInvitations({ payload })
          markInvitationsSent(Object.keys(payload).map(id => Number(id)))
        }
        showAlert({ text: [`Приглашения отправлены повторно ${selectedEmployees.length} сотрудникам`] }, 2000)
        onClearSelection()
        return true
      } catch (error) {
        showAlert({ text: ['Не удалось отправить приглашения'] }, 2000)
        return false
      }
    },

    copyCodes: () => {
      const selectedEmployees = filteredEmployees.filter(
        emp => selectedRows.has(String(emp.worker.id)) && getWorkerStatus(emp) === 'invited'
      )

      if (selectedEmployees.length === 0) {
        showAlert({ text: ['Выберите приглашённых сотрудников'] }, 2000)
        return false
      }

      const codes = selectedEmployees
        .map(emp => `${getWorkerDisplayName(emp)} — ${getWorkerInviteToken(emp)}`)
        .join('\n')

      navigator.clipboard.writeText(codes)
      showAlert({ text: [`${selectedEmployees.length} кодов скопировано в буфер обмена`] }, 2000)
      onClearSelection()
      return true
    },
  }
}

export type EmployeeActions = ReturnType<typeof createEmployeeActions>
