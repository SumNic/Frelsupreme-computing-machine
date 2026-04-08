'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useMemo, useState, useEffect, useCallback, useRef, type ChangeEvent } from 'react'
import { useFormatDuration } from '@/shared/utils/useFormatDuration'
import { useOfficeStore } from '@/shared/store/office.store'
import { TWorkerStats } from '@/shared/types/office.types'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { StatusBadge } from './UsersTable/status-badge'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { formatTimeAgo, formatFullDate } from '@/lib/time-utils'
import { SortableHeader } from './UsersTable/sortable-header'
import { Button } from '@/components/ui/button'
import { MoreVertical, Copy, Download, Filter, Mail, Plus, Settings, Upload } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { createEmployeeActions, EMPLOYEE_ACTION_LABELS } from '@/lib/employee-actions'
import { getActionRequired } from '@/lib/action-status'
import { showAlert } from '@/shared/utils'
import { MetricsCards } from '@/components/Office/users/UsersTable/metrics-cards'
import { MobileMetrics } from '@/components/Office/users/UsersTable/mobile-metrics'
import { Input } from '@/components/ui/input'
import { AddEmployeeModal } from '@/components/Office/users/UsersTable/add-employee-modal'
import { BottomActionBar } from '@/components/Office/users/UsersTable/bottom-action-bar'
import { EmployeeCard } from '@/components/Office/users/UsersTable/employee-card'
import { EmployeeDetailsPanel } from '@/components/Office/users/UsersTable/employee-details-panel'
import { EmptyState } from '@/components/Office/users/UsersTable/empty-state'
import { FilterSheet } from '@/components/Office/users/UsersTable/filter-sheet'
import { InstructionModal } from '@/components/Office/users/UsersTable/instruction-modal'
import { ManageRolesModal } from '@/components/Office/users/UsersTable/manage-roles-modal'
import { MobileEmployeeModal } from '@/components/Office/users/UsersTable/mobile-employee-modal'
import Servise from '@/shared/api/ibronevik.service'
import type { TRole } from '@/shared/api/ibronevik.service'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
} from '@/components/ui/alert-dialog'
import { SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Select } from '@/components/ui/select'
import { useUserStore } from '@/shared/store/user.store'
import { useTeamStore } from '@/shared/store/team.store'
import { GFPSApiService } from '@/shared/api/gfps.servise'
import { useRolesStore } from '@/shared/store/roles.store'
import {
  getWorkerAgentCount,
  getWorkerDisplayName,
  getWorkerEmail,
  getWorkerLastSeen,
  getWorkerStatus,
} from '@/shared/utils/worker-utils'

type UsersTableProps = {
  users?: TWorkerStats[]
}

export default function UsersTable({ users: usersProp }: UsersTableProps) {
  const usersFromStore = useOfficeStore(state => state.users)
  const user = useUserStore(state => state.user)
  const currentTeam = useTeamStore(state => state.currentTeam)
  const roles = useRolesStore(state => state.roles)
  const loadRoles = useRolesStore(state => state.loadRoles)
  const setRoles = useRolesStore(state => state.setRoles)
  const users = usersProp !== undefined ? usersProp : usersFromStore

  const t = useTranslations('UsersTable')
  const router = useRouter()
  const formatDuration = useFormatDuration()

  const [isLoadingUsers, setIsLoadingUsers] = useState(true)
  const [showFilterSheet, setShowFilterSheet] = useState(false)
  const [showMobileModal, setShowMobileModal] = useState(false)
  const [showImportInfo, setShowImportInfo] = useState(false)
  const [mobileSelectedEmployee, setMobileSelectedEmployee] = useState<TWorkerStats | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [selectedEmployee, setSelectedEmployee] = useState<TWorkerStats | null>(null)
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set())
  const [showAddModal, setShowAddModal] = useState(false)
  const [showInstructionModal, setShowInstructionModal] = useState(false)
  const [instructionEmployee, setInstructionEmployee] = useState<TWorkerStats | null>(null)
  const [metricFilter, setMetricFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<string | null>(null)
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>(null)
  const [showManageRoles, setShowManageRoles] = useState(false)
  const [actionStatusFilter, setActionStatusFilter] = useState<string>('all')
  const [isSendingBulk, setIsSendingBulk] = useState(false)
  const [employeeToDelete, setEmployeeToDelete] = useState<TWorkerStats | null>(null)
  const [isImporting, setIsImporting] = useState(false)
  const [importProgress, setImportProgress] = useState<{ total: number; success: number; failed: number } | null>(null)
  const csvInputRef = useRef<HTMLInputElement | null>(null)
  const inviteConfirmUrl = process.env.NEXT_PUBLIC_INVITE_CONFIRM_URL?.trim()

  // Загрузка ролей при монтировании
  useEffect(() => {
    if (user?.u_id) {
      loadRoles()
    }
  }, [user?.u_id, loadRoles])

  // Отслеживаем загрузку данных пользователей
  useEffect(() => {
    if (users && users.length > 0) {
      setIsLoadingUsers(false)
    }
  }, [users])

  // Обработчики
  const handleAddEmployee = (uuid: string, name: string, email: string, roleId?: string) => {
    const selectedRole = roleId ? roles.find(r => r.r_id === String(roleId)) : roles[0]
    showAlert({ text: [`${name} добавлен с ролью "${selectedRole?.r_name}"`] }, 2000)
    setShowAddModal(false)
  }

  const handleOpenInstructions = useCallback((employee: TWorkerStats) => {
    setInstructionEmployee(employee)
    setShowInstructionModal(true)
  }, [])

  const handleResendInvite = useCallback((employeeId: string) => {
    showAlert({ text: [`Приглашение отправлено для ${employeeId}`] }, 2000)
  }, [])

  const handleReissueToken = useCallback((employeeId: string) => {
    showAlert({ text: [`Токен переиздан для ${employeeId}`] }, 2000)
  }, [])

  // TWorkerStats используется напрямую

  // Фильтрация сотрудников (GFPS)
  const filteredEmployees = useMemo(() => {
    return users?.filter(emp => {
      const matchesSearch =
        (emp.worker.username && emp.worker.username.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (emp.worker.email && emp.worker.email.toLowerCase().includes(searchTerm.toLowerCase()))

      const matchesStatus = statusFilter === 'all' || getWorkerStatus(emp) === statusFilter

      let matchesMetricFilter = true
      if (metricFilter === 'not_installed') {
        const status = getWorkerStatus(emp)
        matchesMetricFilter = status === 'not_invited' || status === 'invited'
      } else if (metricFilter === 'offline') {
        const lastSeen = getWorkerLastSeen(emp)
        if (!lastSeen || lastSeen.getTime() === 0) matchesMetricFilter = false
        else {
          const now = new Date()
          const diffMins = Math.floor((now.getTime() - lastSeen.getTime()) / 60000)
          matchesMetricFilter = diffMins >= 5 && diffMins < 60
        }
      } else if (metricFilter === 'active') {
        const lastSeen = getWorkerLastSeen(emp)
        if (!lastSeen || lastSeen.getTime() === 0) matchesMetricFilter = false
        else {
          const now = new Date()
          const diffMins = Math.floor((now.getTime() - lastSeen.getTime()) / 60000)
          matchesMetricFilter = diffMins < 5
        }
      }

      let matchesActionFilter = true
      if (actionStatusFilter !== 'all') {
        const actionStatus = getActionRequired(emp)
        matchesActionFilter = actionStatus.category === actionStatusFilter
      }

      return matchesSearch && matchesStatus && matchesMetricFilter && matchesActionFilter
    })
  }, [users, searchTerm, statusFilter, metricFilter, actionStatusFilter])

  // Create shared employee actions
  const employeeActions = useMemo(
    () =>
      createEmployeeActions({
        filteredEmployees,
        selectedRows,
        onClearSelection: () => setSelectedRows(new Set()),
      }),
    [filteredEmployees, selectedRows]
  )

  const handleBulkResendInvite = useCallback(async () => {
    setIsSendingBulk(true)
    try {
      await new Promise(resolve => setTimeout(resolve, 500))
      await employeeActions.resendInvitations(inviteConfirmUrl || undefined)
    } finally {
      setIsSendingBulk(false)
    }
  }, [employeeActions, inviteConfirmUrl])

  const handleBulkCopyCodes = useCallback(() => {
    employeeActions.copyCodes()
  }, [employeeActions])

  const handleBulkReissueToken = useCallback(() => {
    const selectedEmployees = filteredEmployees.filter(
      emp => selectedRows.has(String(emp.worker.id)) && getWorkerStatus(emp) === 'inactive'
    )
    selectedEmployees.forEach(emp => handleReissueToken(String(emp.worker.id)))
    showAlert({ text: [`Переиздано токенов: ${selectedEmployees.length}`] }, 2000)
  }, [filteredEmployees, selectedRows, handleReissueToken])

  const handleBulkSendInvitation = useCallback(async () => {
    setIsSendingBulk(true)
    try {
      await employeeActions.sendInvitations(inviteConfirmUrl || undefined)
    } finally {
      setIsSendingBulk(false)
    }
  }, [employeeActions, inviteConfirmUrl])

  const handleMetricClick = useCallback(
    (metric: string) => {
      setMetricFilter(metric === metricFilter ? 'all' : metric)
    },
    [metricFilter]
  )

  const handleDeleteEmployee = useCallback((employee: TWorkerStats) => {
    setEmployeeToDelete(employee)
  }, [])

  const handleUpdateEmployee = useCallback(
    (updatedEmployee: TWorkerStats) => {
      // Обновляем выбранные карточки, чтобы данные сразу обновились в UI
      setSelectedEmployee(prev =>
        prev && prev.worker.id === updatedEmployee.worker.id ? updatedEmployee : prev
      )
      setMobileSelectedEmployee(prev =>
        prev && prev.worker.id === updatedEmployee.worker.id ? updatedEmployee : prev
      )

      // Синхронизируем данные в store, чтобы список и карточки обновились сразу
      useOfficeStore.setState(state => ({
        users: state.users.map(u => {
          const isMatch =
            String(u.worker.id) === String(updatedEmployee.worker.id) ||
            String(u.worker.uuid) === String(updatedEmployee.worker.uuid)
          if (!isMatch) return u
          return {
            ...u,
            worker: {
              ...u.worker,
              username: updatedEmployee.worker.username,
              email: updatedEmployee.worker.email,
              role_id: updatedEmployee.worker.role_id,
            },
          }
        }),
      }))
    },
    []
  )

  const handleConfirmDelete = useCallback(() => {
    if (employeeToDelete) {
      showAlert({ text: [`${getWorkerDisplayName(employeeToDelete)} удалён из системы`] }, 2000)
      setEmployeeToDelete(null)
    }
  }, [employeeToDelete])

  const handleMobileCardClick = useCallback(
    (employee: TWorkerStats) => {
      router.push(`/user/${employee.worker.id}`)
    },
    [router]
  )

  const parseCsv = (text: string) => {
    const lines = text
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .filter(line => line.trim() !== '')

    if (lines.length === 0) return []

    const detectDelimiter = (line: string) => {
      const semicolons = (line.match(/;/g) || []).length
      const commas = (line.match(/,/g) || []).length
      const tabs = (line.match(/\t/g) || []).length
      if (tabs > commas && tabs > semicolons) return '\t'
      if (semicolons > commas) return ';'
      return ','
    }

    const delimiter = detectDelimiter(lines[0])

    const parseLine = (line: string) => {
      const result: string[] = []
      let current = ''
      let inQuotes = false
      for (let i = 0; i < line.length; i++) {
        const char = line[i]
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"'
            i += 1
          } else {
            inQuotes = !inQuotes
          }
        } else if (char === delimiter && !inQuotes) {
          result.push(current.trim())
          current = ''
        } else {
          current += char
        }
      }
      result.push(current.trim())
      return result
    }

    return lines.map(parseLine)
  }

  const normalizeHeader = (value: string) =>
    value
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/[_-]/g, '')

  const getFullNameColumnIndex = (headers: string[]) => {
    const normalized = headers.map(normalizeHeader)
    const candidates = ['name', 'username', 'fullname', 'fullName', 'employee', 'fio', 'сотрудник']
    for (let i = 0; i < normalized.length; i++) {
      if (candidates.includes(normalized[i])) return i
    }
    return -1
  }

  const getFirstNameColumnIndex = (headers: string[]) => {
    const normalized = headers.map(normalizeHeader)
    const candidates = ['firstname', 'first', 'name', 'имя']
    for (let i = 0; i < normalized.length; i++) {
      if (candidates.includes(normalized[i])) return i
    }
    return -1
  }

  const getLastNameColumnIndex = (headers: string[]) => {
    const normalized = headers.map(normalizeHeader)
    const candidates = ['lastname', 'surname', 'secondname', 'family', 'фамилия']
    for (let i = 0; i < normalized.length; i++) {
      if (candidates.includes(normalized[i])) return i
    }
    return -1
  }

  const getEmailColumnIndex = (headers: string[]) => {
    const normalized = headers.map(normalizeHeader)
    const candidates = ['email', 'e-mail', 'почта', 'emailaddress', 'mail']
    for (let i = 0; i < normalized.length; i++) {
      if (candidates.includes(normalized[i])) return i
    }
    return -1
  }

  const getRoleColumnIndex = (headers: string[]) => {
    const normalized = headers.map(normalizeHeader)
    const candidates = ['role', 'роль', 'position', 'позиция', 'job', 'title']
    for (let i = 0; i < normalized.length; i++) {
      if (candidates.includes(normalized[i])) return i
    }
    return -1
  }

  const runWithConcurrency = async <T,>(
    items: T[],
    limit: number,
    delayMs: number,
    handler: (item: T) => Promise<void>
  ) => {
    let index = 0
    let active = 0

    return new Promise<void>(resolve => {
      const next = () => {
        while (active < limit && index < items.length) {
          const item = items[index++]
          active += 1
          handler(item)
            .catch(() => {})
            .finally(async () => {
              active -= 1
              if (delayMs > 0) {
                await new Promise(r => setTimeout(r, delayMs))
              }
              if (index >= items.length && active === 0) {
                resolve()
              } else {
                next()
              }
            })
        }
      }
      next()
    })
  }

  const handleMassImportClick = useCallback(() => {
    setShowImportInfo(true)
  }, [])

  const handleConfirmImportInfo = useCallback(() => {
    setShowImportInfo(false)
    setTimeout(() => {
      csvInputRef.current?.click()
    }, 0)
  }, [])

  const handleCsvFileSelected = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      if (!file) return

      setIsImporting(true)
      setImportProgress(null)

      try {
        const text = await file.text()
        const rows = parseCsv(text)
        if (rows.length === 0) {
          showAlert({ text: ['CSV файл пустой или не читается'] }, 2000)
          return
        }

        const header = rows[0]
        const fullNameIndex = getFullNameColumnIndex(header)
        const firstNameIndex = getFirstNameColumnIndex(header)
        const lastNameIndex = getLastNameColumnIndex(header)
        const emailIndex = getEmailColumnIndex(header)
        const roleIndex = getRoleColumnIndex(header)

        const hasHeader = [fullNameIndex, firstNameIndex, lastNameIndex, emailIndex, roleIndex].some(idx => idx !== -1)
        const startIndex = hasHeader ? 1 : 0

        const resolvedEmailIndex = hasHeader ? emailIndex : 2
        const resolvedRoleIndex = hasHeader ? roleIndex : 3
        const resolvedFirstNameIndex = hasHeader ? firstNameIndex : 0
        const resolvedLastNameIndex = hasHeader ? lastNameIndex : 1
        const resolvedFullNameIndex = hasHeader ? fullNameIndex : -1

        if (resolvedEmailIndex === -1 && !hasHeader) {
          showAlert({ text: ['Не найдены колонки email'] }, 2000)
          return
        }
        if (hasHeader && emailIndex === -1) {
          showAlert({ text: ['Не найдена колонка email'] }, 2000)
          return
        }

        const entries = rows.slice(startIndex).map(row => {
          const email = row[resolvedEmailIndex]?.trim() || ''
          const role = resolvedRoleIndex >= 0 ? row[resolvedRoleIndex]?.trim() || '' : ''

          let firstName = resolvedFirstNameIndex >= 0 ? row[resolvedFirstNameIndex]?.trim() || '' : ''
          let lastName = resolvedLastNameIndex >= 0 ? row[resolvedLastNameIndex]?.trim() || '' : ''

          if (!firstName && !lastName && resolvedFullNameIndex >= 0) {
            const fullName = row[resolvedFullNameIndex]?.trim() || ''
            const parts = fullName.split(/\s+/).filter(Boolean)
            firstName = parts[0] || ''
            lastName = parts.slice(1).join(' ')
          }

          return { firstName, lastName, email, role }
        })

        if (entries.length === 0) {
          showAlert({ text: ['В CSV нет данных для импорта'] }, 2000)
          return
        }

        const uniqueEntries = Array.from(
          new Map(
            entries.map(entry => [`${entry.firstName.toLowerCase()}|${entry.lastName.toLowerCase()}|${entry.email.toLowerCase()}`, entry])
          ).values()
        )

        let successCount = 0
        let failedCount = 0
        setImportProgress({ total: uniqueEntries.length, success: 0, failed: 0 })

        const concurrencyLimit = 3
        const delayBetweenRequestsMs = 200

        await runWithConcurrency(
          uniqueEntries,
          concurrencyLimit,
          delayBetweenRequestsMs,
          async entry => {
            if (!entry.firstName || !entry.lastName || !entry.email) {
              failedCount += 1
              setImportProgress(prev =>
                prev ? { ...prev, failed: prev.failed + 1 } : { total: 0, success: 0, failed: 1 }
              )
              return
            }
            try {
              if (!currentTeam?.c_id) throw new Error('Не выбрана команда')
              const roleValue = entry.role ? parseInt(entry.role, 10) : NaN
              const roleId =
                Number.isFinite(roleValue)
                  ? String(roleValue)
                  : roles.find(r => r.r_name.toLowerCase() === entry.role.toLowerCase())?.r_id

              const response = await GFPSApiService.createManagerInvitations({
                team_id: String(currentTeam.c_id),
                invitations: [
                  {
                    email: entry.email,
                    role_id: roleId,
                    firstName: entry.firstName,
                    lastName: entry.lastName,
                  },
                ],
              })

              successCount += 1
              setImportProgress(prev =>
                prev ? { ...prev, success: prev.success + 1 } : { total: 0, success: 1, failed: 0 }
              )
            } catch (error) {
              failedCount += 1
              setImportProgress(prev =>
                prev ? { ...prev, failed: prev.failed + 1 } : { total: 0, success: 0, failed: 1 }
              )
            }
          }
        )

        showAlert(
          { text: [`Импорт завершён. Успешно: ${successCount}, ошибок: ${failedCount}`] },
          3000
        )
      } catch (error) {
        console.error('[UsersTable] Ошибка импорта CSV:', error)
        showAlert({ text: ['Не удалось импортировать CSV'] }, 2000)
      } finally {
        setIsImporting(false)
        event.target.value = ''
      }
    },
    [roles, currentTeam?.c_id]
  )

  const handleSaveRole = async (updatedRole: TRole) => {
    try {
      await Servise.updateRole({
        r_id: updatedRole.r_id,
        r_name: updatedRole.r_name,
        r_description: updatedRole.r_description,
      })
      
      setRoles(roles.map(r => (r.r_id === updatedRole.r_id ? updatedRole : r)))

      showAlert({ text: [`Роль "${updatedRole.r_name}" обновлена`] }, 2000)
    } catch (error: any) {
      console.error('[UsersTable] Ошибка при обновлении роли:', error)
      showAlert({ text: [error?.message || 'Не удалось обновить роль'] }, 2000)
    }
  }

  const handleDeleteRole = async (roleId: string): Promise<boolean> => {
    try {
      await Servise.deleteRole(roleId)
      // setServerRoles(serverRoles.filter(r => r.id !== serverRole.id))
      setRoles(prev => prev.filter(r => r.r_id !== roleId))

      showAlert({ text: ['Роль удалена'] }, 2000)
      return true
    } catch (error: any) {
      console.error('[UsersTable] Ошибка при удалении роли:', error)
      showAlert({ text: [error?.message || 'Не удалось удалить роль'] }, 2000)
      return false
    }
  }

  const handleAddRole = async (newRole: TRole): Promise<boolean> => {
    // Сразу добавляем роль в локальный стейт с временным ID
    const tempId = `temp:${Date.now()}`
    const roleWithTempId = { ...newRole, r_id: tempId }
    setRoles(prev => [...prev, roleWithTempId])

    try {
      if (!user?.u_id) return false
      const response = await Servise.createRole({
        r_name: newRole.r_name,
        r_description: newRole.r_description,
        r_admin_id: String(user.u_id),
      })

      const tId = response.data?.data?.id
      if (tId !== undefined && tId !== null) {
        const normalizedId = String(tId)
        // Заменяем временный ID на реальный от сервера
        setRoles(prev =>
          prev.map(r => (r.r_id === tempId ? { ...r, r_id: normalizedId } : r))
        )
      } else {
        // Если сервер не вернул id, перезагружаем роли
        await loadRoles()
      }

      setShowManageRoles(false)
      showAlert({ text: [`Роль "${newRole.r_name}" успешно создана`] }, 2000)
      return true
    } catch (error: any) {
      setShowManageRoles(false)
      // При ошибке удаляем роль из локального стейта
      setRoles(prev => prev.filter(r => r.r_id !== tempId))
      console.error('[UsersTable] Ошибка при создании роли:', error)
      showAlert({ text: [error?.message || 'Не удалось создать роль'] }, 2000)
      return false
    }
  }

  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;')

  const makeExcelFilename = (prefix = 'users') => {
    const now = new Date()
    const yyyy = now.getFullYear()
    const mm = String(now.getMonth() + 1).padStart(2, '0')
    const dd = String(now.getDate()).padStart(2, '0')
    return `${prefix}-${yyyy}-${mm}-${dd}.xls`
  }

  const handleDownloadTable = useCallback(() => {
    if (filteredEmployees.length === 0) {
      showAlert({ text: ['Нет данных для экспорта'] }, 2000)
      return
    }

    const headers = [
      'Имя',
      'Email',
      'Статус',
      'Активное время',
      'Роль',
      'Устройства',
      'Версия',
      'Действие требуется',
      'Последняя активность',
    ]

    const statusLabel = (status: ReturnType<typeof getWorkerStatus>) => {
      return (
        {
          not_invited: 'Не приглашён',
          invited: 'Приглашён',
          active: 'Активен',
          inactive: 'Неактивен',
        }[status] || status
      )
    }

    const rows = filteredEmployees.map(employee => {
      const activeTime = employee.activeTime === 0 ? '—' : formatDuration(employee.activeTime)
      const lastSeen = getWorkerLastSeen(employee)
      const actionStatus = getActionRequired(employee)
      const roleName = roles.find(r => r.r_id === String(employee.worker.role_id))?.r_name || '—'

      return [
        getWorkerDisplayName(employee),
        getWorkerEmail(employee) || '—',
        statusLabel(getWorkerStatus(employee)),
        activeTime,
        roleName,
        String(getWorkerAgentCount(employee)),
        employee.worker.client_version || '—',
        actionStatus.action || '—',
        lastSeen && lastSeen.getTime() > 0 ? formatFullDate(lastSeen) : '—',
      ]
    })

    const tableRows = [
      `<tr>${headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr>`,
      ...rows.map(
        row => `<tr>${row.map(cell => `<td>${escapeHtml(String(cell))}</td>`).join('')}</tr>`
      ),
    ].join('')

    const html = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8" />
  </head>
  <body>
    <table>${tableRows}</table>
  </body>
</html>`

    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = makeExcelFilename('users')
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }, [filteredEmployees, formatDuration, roles])

  const handleSort = useCallback(
    (key: string) => {
      if (sortBy === key) {
        if (sortOrder === 'asc') {
          setSortOrder('desc')
        } else if (sortOrder === 'desc') {
          setSortBy(null)
          setSortOrder(null)
        }
      } else {
        setSortBy(key)
        setSortOrder('asc')
      }
    },
    [sortBy, sortOrder]
  )

  const handleToggleRow = useCallback(
    (employeeId: string) => {
      const newSelected = new Set(selectedRows)
      if (newSelected.has(employeeId)) {
        newSelected.delete(employeeId)
      } else {
        newSelected.add(employeeId)
      }
      setSelectedRows(newSelected)
    },
    [selectedRows]
  )

  const handleSelectAll = useCallback(
    (checked: boolean) => {
      if (checked) {
      setSelectedRows(new Set(filteredEmployees.map(emp => String(emp.worker.id))))
      } else {
        setSelectedRows(new Set())
      }
    },
    [filteredEmployees]
  )

  return (
    <div className="bg-background overflow-y-auto">
      {/* Main Content */}
      <div className="md:max-w-7xl md:mx-auto">
        {/* Metrics Cards */}
        {users.length > 0 && (
          <div className="mb-4 md:mb-6">
            <div className="block md:hidden">
              {users && (
                <MobileMetrics
                  employees={users}
                  selectedMetric={metricFilter}
                  onMetricClick={handleMetricClick}
                />
              )}
            </div>
            <div className="hidden md:block">
              {users && (
                <MetricsCards
                  employees={users}
                  onStatusClick={handleMetricClick}
                  selectedStatus={metricFilter}
                />
              )}
            </div>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col gap-3 mb-6">
          {/* Buttons - Mobile: 2 cols, Desktop: row */}
          <div className="grid grid-cols-4 gap-2 md:flex md:flex-wrap md:gap-3">
            <Button onClick={() => setShowAddModal(true)} className="gap-2 h-9 md:h-auto" size="default">
              <Plus className="w-4 h-4" />
              <span className="hidden md:inline">Добавить</span>
            </Button>
            <Button
              variant="outline"
              onClick={() => setShowManageRoles(true)}
              className="gap-2 h-9 md:h-auto px-3 md:px-4"
              size="default"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden md:inline">Настроить роли</span>
            </Button>
            <Button
              variant="outline"
              className="gap-2 h-9 md:h-auto"
              size="default"
              onClick={handleDownloadTable}
            >
              <Download className="w-4 h-4" />
              <span className="hidden md:inline">Скачать</span>
            </Button>
            <Button
              variant="outline"
              className="gap-2 h-9 md:h-auto"
              size="default"
              onClick={handleMassImportClick}
              disabled={isImporting}
            >
              <Upload className="w-4 h-4" />
              <span className="hidden md:inline">{isImporting ? 'Импорт...' : 'Массовый импорт'}</span>
            </Button>
          </div>

          <input
            ref={csvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFileSelected}
            className="hidden"
          />

          <Dialog open={showImportInfo} onOpenChange={setShowImportInfo}>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Массовый импорт CSV</DialogTitle>
                <DialogDescription>
                  Перед импортом подготовьте CSV файл. Поддерживаются файлы с заголовками или без.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3 text-sm text-muted-foreground">
                <div>
                  Обязательные колонки: `email` и ФИО.
                </div>
                <div>
                  Возможные варианты заголовков:
                </div>
                <div className="space-y-1 font-mono text-xs text-foreground bg-muted rounded-md p-3">
                  first_name, last_name, email, role
                  <br />
                  name, email, role
                </div>
                <div>
                  Колонка роли может быть числом (ID) или названием роли.
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setShowImportInfo(false)}>
                  Отмена
                </Button>
                <Button onClick={handleConfirmImportInfo} disabled={isImporting}>
                  {isImporting ? 'Импорт...' : 'Выбрать файл'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {importProgress && (
            <div className="text-sm text-muted-foreground">
              Импорт: {importProgress.success + importProgress.failed} / {importProgress.total}
            </div>
          )}

          {/* Search and Filter */}
          <div className="flex gap-2 md:gap-3">
            <Input
              placeholder="Поиск"
              className="flex-1 h-9 text-sm md:h-auto md:text-base"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
            <div className="block md:hidden">
              <Button size="sm" variant="outline" onClick={() => setShowFilterSheet(true)} className="h-9 px-3">
                <Filter className="w-4 h-4" />
              </Button>
            </div>
            <div className="hidden md:flex md:gap-2">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-40">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Все статусы</SelectItem>
                  <SelectItem value="not_invited">Не приглашены</SelectItem>
                  <SelectItem value="invited">Приглашены</SelectItem>
                  <SelectItem value="active">Активны</SelectItem>
                  <SelectItem value="inactive">Неактивны</SelectItem>
                </SelectContent>
              </Select>

              <Select value={actionStatusFilter} onValueChange={setActionStatusFilter}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Все действия</SelectItem>
                  <SelectItem value="not_invited">Требует выдачи доступа</SelectItem>
                  <SelectItem value="expired">Код приглашения истёк</SelectItem>
                  <SelectItem value="not_installed">Не установлен</SelectItem>
                  <SelectItem value="outdated">Требует обновления</SelectItem>
                  <SelectItem value="offline">Оффлайн</SelectItem>
                  <SelectItem value="inactive">Неактивен</SelectItem>
                  <SelectItem value="ok">Всё ок</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Bulk actions bar - Desktop only (Mobile uses BottomActionBar) */}
          <div className="hidden md:block">
            {selectedRows.size > 0 && (
              <div className="flex items-center gap-3 p-4 bg-white border border-border rounded-lg">
                <span className="text-sm font-medium">Выбрано {selectedRows.size} сотрудников</span>
                <Button
                  size="sm"
                  onClick={handleBulkSendInvitation}
                  disabled={isSendingBulk || !employeeActions.canSendInvitations()}
                  className="gap-2"
                >
                  <Mail className="w-4 h-4" />
                  {isSendingBulk ? 'Отправляю...' : EMPLOYEE_ACTION_LABELS.SEND_INVITATIONS}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleBulkResendInvite}
                  disabled={employeeActions.canResendInvitations()}
                  className="gap-2"
                >
                  {EMPLOYEE_ACTION_LABELS.RESEND_INVITATIONS}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleBulkCopyCodes}
                  disabled={!employeeActions.canCopyCodes()}
                  className="gap-2"
                >
                  <Copy className="w-4 h-4" />
                  {EMPLOYEE_ACTION_LABELS.COPY_CODES}
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Table or List or Empty State */}
        {isLoadingUsers ? (
          // Loading state - ничего не показываем
          <div className="flex items-center justify-center py-12">
            <div className="animate-pulse text-muted-foreground">Загрузка...</div>
          </div>
        ) : users.length === 0 ? (
          <EmptyState
            onAddEmployee={() => setShowAddModal(true)}
            onImportCsv={handleMassImportClick}
          />
        ) : filteredEmployees.length > 0 ? (
          <>
            {/* Mobile: Card list */}
            <div className="block md:hidden space-y-3 pb-32">
              {users.map(employee => (
                <EmployeeCard
                  key={employee.worker.id}
                  employee={employee}
                  isSelected={selectedRows.has(String(employee.worker.id))}
                  onToggleSelect={() => handleToggleRow(String(employee.worker.id))}
                  onCardClick={() => handleMobileCardClick(employee)}
                  onCopyCode={code => {
                    navigator.clipboard.writeText(code)
                    showAlert({ text: ['Код скопирован'] }, 2000)
                  }}
                  onResendInvite={() => {
                    handleResendInvite(String(employee.worker.id))
                    showAlert({ text: [`Приглашение отправлено для ${getWorkerDisplayName(employee)}`] }, 2000)
                  }}
                  onView={(emp) => {
                    setMobileSelectedEmployee(emp)
                    setShowMobileModal(true)
                  }}
                  onInstruction={(emp) => {
                    handleOpenInstructions(emp)
                  }}
                />
              ))}
            </div>

            {/* Users Table from GFPS */}
            <div className="hidden md:block border border-border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-12">
                      <div className="flex justify-center">
                        <Checkbox
                          checked={filteredEmployees.length > 0 && selectedRows.size === filteredEmployees.length}
                          onCheckedChange={handleSelectAll}
                          className="border-2 border-primary rounded"
                        />
                      </div>
                    </TableHead>
                    <TableHead>{t('name')}</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>
                      <SortableHeader
                        label={t('status')}
                        sortKey="status"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </TableHead>
                    <TableHead>Активное время</TableHead>
                    <TableHead>Роль</TableHead>
                    <TableHead>Устройства</TableHead>
                    <TableHead>Версия</TableHead>
                    <TableHead>Действие требуется</TableHead>
                    <TableHead>
                      <SortableHeader
                        label={t('lastActivity')}
                        sortKey="lastActivity"
                        currentSort={sortBy}
                        currentOrder={sortOrder}
                        onSort={handleSort}
                      />
                    </TableHead>
                    <TableHead className="w-12">Действия</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredEmployees.map(employee => {
                  const isSelected = selectedRows.has(String(employee.worker.id))

                    return (
                      <TableRow
                        key={employee.worker.id}
                        onClick={e => {
                          // const td = e.target.closest('td')
                          // const cellIndex = td?.cellIndex
                          // if (cellIndex === 0) return
                          router.push(`/user/${employee.worker.id}`)
                        }}
                        className="cursor-pointer hover:bg-muted/50"
                      >
                        {/* Checkbox */}
                        <TableCell className="w-12">
                          <div className="flex justify-center">
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => handleToggleRow(String(employee.worker.id))}
                              onClick={e => e.stopPropagation()}
                              className="border-2 border-primary rounded"
                            />
                          </div>
                        </TableCell>

                        {/* Name */}
                        <TableCell className="font-medium">{getWorkerDisplayName(employee)}</TableCell>

                        {/* Email */}
                        <TableCell className="text-sm text-muted-foreground">
                          {getWorkerEmail(employee) || '—'}
                        </TableCell>

                        {/* Status */}
                        <TableCell>
                          <StatusBadge
                            status={getWorkerStatus(employee)}
                            isOnline={employee.status === 'online'}
                          />
                        </TableCell>

                        {/* Active Time */}
                        <TableCell>
                          {employee.activeTime === 0 ? (
                            '—'
                          ) : (
                            <span className="text-sm text-gray-600">
                              {formatDuration(employee.activeTime)}
                            </span>
                          )}
                        </TableCell>

                        {/* Role */}
                        <TableCell>
                          <span className="text-sm">
                            {roles.find(r => r.r_id === String(employee.worker.role_id))?.r_name || '—'}
                          </span>
                        </TableCell>

                        {/* Devices */}
                        <TableCell className="text-sm">{getWorkerAgentCount(employee)}</TableCell>

                        {/* Version */}
                        <TableCell className="text-sm">{employee.worker.client_version || '—'}</TableCell>

                        {/* Action Required */}
                        <TableCell>
                          {(() => {
                            const actionStatus = getActionRequired(employee)
                            return actionStatus.action !== 'Всё ок' ? (
                              <span className="text-sm text-yellow-600">{actionStatus.action}</span>
                            ) : (
                              <span className="text-sm text-green-600">✓</span>
                            )
                          })()}
                        </TableCell>

                        {/* Last Activity */}
                        <TableCell>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <span className="text-sm text-gray-600 cursor-help">
                                  {(() => {
                                    const lastSeen = getWorkerLastSeen(employee)
                                    if (!lastSeen || lastSeen.getTime() === 0) return '—'
                                    return formatTimeAgo(lastSeen)
                                  })()}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                {(() => {
                                  const lastSeen = getWorkerLastSeen(employee)
                                  if (!lastSeen || lastSeen.getTime() === 0) return '—'
                                  return formatFullDate(lastSeen)
                                })()}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </TableCell>

                        {/* Actions Menu */}
                        <TableCell onClick={e => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setSelectedEmployee(employee)}>
                                Просмотр
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => handleOpenInstructions(employee)}>
                                Инструкция
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        ) : (
          // No results state
          <div className="flex flex-col items-center justify-center py-12 px-6 text-center border border-dashed border-border rounded-lg">
            <p className="text-gray-600 mb-4">Нет результатов, соответствующих вашим фильтрам</p>
            <Button
              variant="outline"
              onClick={() => {
                setSearchTerm('')
                setStatusFilter('all')
                setMetricFilter('all')
              }}
            >
              Сбросить фильтры
            </Button>
          </div>
        )}
      </div>

      {/* Modals */}
      <AddEmployeeModal open={showAddModal} onOpenChange={setShowAddModal} onAdd={handleAddEmployee} roles={roles} />

      {instructionEmployee && (
        <InstructionModal
          open={showInstructionModal}
          onOpenChange={setShowInstructionModal}
          employee={instructionEmployee}
        />
      )}

      {/* Filter Sheet (Mobile) */}
      <div className="block md:hidden">
        <FilterSheet
          open={showFilterSheet}
          onOpenChange={setShowFilterSheet}
          selectedStatus={statusFilter}
          onStatusChange={setStatusFilter}
          selectedActionStatus={actionStatusFilter}
          onActionStatusChange={setActionStatusFilter}
        />
      </div>

      {/* Mobile Employee Modal */}
      <div className="block md:hidden">
        <MobileEmployeeModal
          employee={mobileSelectedEmployee}
          open={showMobileModal}
          onOpenChange={setShowMobileModal}
          onDelete={handleDeleteEmployee}
          onUpdate={handleUpdateEmployee}
          roles={roles}
        />
      </div>

      {/* Mobile Bottom Action Bar */}
      <div className="block md:hidden">
        <BottomActionBar
          selectedCount={selectedRows.size}
          onSendInvitations={handleBulkSendInvitation}
          onResendInvites={handleBulkResendInvite}
          onCopyCodes={handleBulkCopyCodes}
          onReissueToken={handleBulkReissueToken}
          onClearSelection={() => setSelectedRows(new Set())}
          canSendInvitations={() => employeeActions.canSendInvitations()}
          canResendInvitations={() => employeeActions.canResendInvitations()}
          canCopyCodes={() => employeeActions.canCopyCodes()}
          canReissueToken={() =>
            Array.from(selectedRows).some(id =>
              filteredEmployees.find(emp => String(emp.worker.id) === id && getWorkerStatus(emp) === 'inactive')
            )
          }
          isSendingBulk={isSendingBulk}
        />
      </div>

      {/* Side Panel (Desktop) */}
      <div className="hidden md:block">
        {selectedEmployee && (
          <EmployeeDetailsPanel
            employee={selectedEmployee}
            onClose={() => setSelectedEmployee(null)}
            onDelete={handleDeleteEmployee}
            onUpdate={handleUpdateEmployee}
            roles={roles}
          />
        )}
      </div>

      {/* Manage Roles Modal */}
      <ManageRolesModal
        open={showManageRoles}
        onOpenChange={setShowManageRoles}
        roles={roles}
        onSaveRole={handleSaveRole}
        onDeleteRole={handleDeleteRole}
        onAddRole={handleAddRole}
      />

      {/* Delete Employee Confirmation Dialog */}
      <AlertDialog open={!!employeeToDelete} onOpenChange={(open: any) => !open && setEmployeeToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogTitle>Удалить сотрудника?</AlertDialogTitle>
          <AlertDialogDescription>
            Вы уверены, что хотите удалить {employeeToDelete ? getWorkerDisplayName(employeeToDelete) : ''}? Это действие нельзя отменить.
          </AlertDialogDescription>
          <div className="flex gap-3 justify-end">
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete} className="bg-red-600 hover:bg-red-700">
              Удалить
            </AlertDialogAction>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
