'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useMemo, useState, useEffect, useCallback } from 'react'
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
import { Employee } from '@/lib/types'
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
import { ModuleKey } from '@/lib/types'
import { useUserStore } from '@/shared/store/user.store'

type UsersTableProps = {
  users?: TWorkerStats[]
}

export default function UsersTable({ users: usersProp }: UsersTableProps) {
  const usersFromStore = useOfficeStore(state => state.users)
  const user = useUserStore(state => state.user)
  const users = usersProp !== undefined ? usersProp : usersFromStore

  const t = useTranslations('UsersTable')
  const router = useRouter()
  const formatDuration = useFormatDuration()

  const [isLoadingUsers, setIsLoadingUsers] = useState(true)
  const [showFilterSheet, setShowFilterSheet] = useState(false)
  const [showMobileModal, setShowMobileModal] = useState(false)
  const [mobileSelectedEmployee, setMobileSelectedEmployee] = useState<Employee | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set())
  const [showAddModal, setShowAddModal] = useState(false)
  const [showInstructionModal, setShowInstructionModal] = useState(false)
  const [instructionEmployee, setInstructionEmployee] = useState<Employee | null>(null)
  const [metricFilter, setMetricFilter] = useState<string>('all')
  const [sortBy, setSortBy] = useState<string | null>(null)
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc' | null>(null)
  const [roles, setRoles] = useState<TRole[]>([])
  const [showManageRoles, setShowManageRoles] = useState(false)
  const [actionStatusFilter, setActionStatusFilter] = useState<string>('all')
  const [isSendingBulk, setIsSendingBulk] = useState(false)
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null)
  const [isLoadingRoles, setIsLoadingRoles] = useState(false)

  // Загрузка ролей при монтировании
  useEffect(() => {
    loadRoles()
  }, [])

  // Отслеживаем загрузку данных пользователей
  useEffect(() => {
    // Если данные пришли из пропса или стора - считаем, что загрузка завершена
    if (users && users.length > 0) {
      setIsLoadingUsers(false)
    }
  }, [users])

  const loadRoles = async () => {
    setIsLoadingRoles(true)
    try {
      if (!user?.u_id) return

      const response = await Servise.getRoles(+user.u_id)

      // response - AxiosResponse, response.data - TGetAllRolesResponse
      const loadedRoles = response.data?.data ?? []
      setRoles(loadedRoles)
    } catch (error: any) {
      console.error('[UsersTable] Ошибка при загрузке ролей:', error)
    } finally {
      setIsLoadingRoles(false)
    }
  }

  // Обработчики
  const handleAddEmployee = (uuid: string, name: string, email: string, roleId?: string) => {
    const selectedRole = roleId ? roles.find(r => r.r_id === roleId) : roles[0]
    showAlert({ text: [`${name} добавлен с ролью "${selectedRole?.r_name}"`] }, 2000)
    setShowAddModal(false)
  }

  const handleOpenInstructions = useCallback((employee: Employee) => {
    setInstructionEmployee(employee)
    setShowInstructionModal(true)
  }, [])

  const handleResendInvite = useCallback((employeeId: string) => {
    showAlert({ text: [`Приглашение отправлено для ${employeeId}`] }, 2000)
  }, [])

  const handleReissueToken = useCallback((employeeId: string) => {
    showAlert({ text: [`Токен переиздан для ${employeeId}`] }, 2000)
  }, [])

  // Конвертация TWorkerStats в Employee (мемоизировано)
  const convertWorkerToEmployee = useCallback(
    (worker: TWorkerStats): Employee => {
      const statusMap: Record<string, 'active' | 'inactive'> = {
        online: 'active',
        idle: 'active',
        offline: 'inactive',
      }

      return {
        uuid: String(worker.uuid),
        id: String(worker.id),
        name: worker.name,
        email: (worker as TWorkerStats & { email?: string }).email || '',
        status: statusMap[worker.status] || 'inactive',
        last_action: 'seen',
        agents: worker.lastActivityTime
          ? [
              {
                agent_id: String(worker.id),
                hostname: worker.lastActiveApp || 'Unknown',
                agent_version: '1.0.0',
                first_seen_at: new Date(),
                last_seen_at: worker.lastActivityTime,
                installation_state: 'installed',
                is_online: worker.status === 'online',
                activeTime: worker.activeTime, // Сохраняем активное время из store
              },
            ]
          : [],
        invite_token: {
          code: 'N/A',
          invite_status: 'used',
          created_at: new Date(),
        },
        invited_at: new Date(),
        role: roles[0],
      }
    },
    [roles]
  )

  // Convert GFPS users to Employee format for mobile cards
  const gfpsEmployees = useMemo(() => {
    return users.map(convertWorkerToEmployee)
  }, [users, roles])

  // Фильтрация сотрудников (GFPS)
  const filteredEmployees = useMemo(() => {
    return gfpsEmployees?.filter(emp => {
      const matchesSearch =
        emp.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.email.toLowerCase().includes(searchTerm.toLowerCase())

      const matchesStatus = statusFilter === 'all' || emp.status === statusFilter

      let matchesMetricFilter = true
      if (metricFilter === 'not_installed') {
        matchesMetricFilter = emp.status === 'not_invited' || emp.status === 'invited'
      } else if (metricFilter === 'offline') {
        if (!emp.agents || emp.agents.length === 0) matchesMetricFilter = false
        else {
          const lastAgent = emp.agents[emp.agents.length - 1]
          if (!lastAgent.last_seen_at) matchesMetricFilter = false
          else {
            const now = new Date()
            const diffMins = Math.floor((now.getTime() - lastAgent.last_seen_at.getTime()) / 60000)
            matchesMetricFilter = diffMins >= 5 && diffMins < 60
          }
        }
      } else if (metricFilter === 'active') {
        if (!emp.agents || emp.agents.length === 0) matchesMetricFilter = false
        else {
          const lastAgent = emp.agents[emp.agents.length - 1]
          if (!lastAgent.last_seen_at) matchesMetricFilter = false
          else {
            const now = new Date()
            const diffMins = Math.floor((now.getTime() - lastAgent.last_seen_at.getTime()) / 60000)
            matchesMetricFilter = diffMins < 5
          }
        }
      }

      let matchesActionFilter = true
      if (actionStatusFilter !== 'all') {
        const actionStatus = getActionRequired(emp)
        matchesActionFilter = actionStatus.category === actionStatusFilter
      }

      return matchesSearch && matchesStatus && matchesMetricFilter && matchesActionFilter
    })
  }, [gfpsEmployees, searchTerm, statusFilter, metricFilter, actionStatusFilter])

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
      employeeActions.resendInvitations()
    } finally {
      setIsSendingBulk(false)
    }
  }, [employeeActions])

  const handleBulkCopyCodes = useCallback(() => {
    employeeActions.copyCodes()
  }, [employeeActions])

  const handleBulkReissueToken = useCallback(() => {
    const selectedEmployees = filteredEmployees.filter(emp => selectedRows.has(emp.id) && emp.status === 'inactive')
    selectedEmployees.forEach(emp => handleReissueToken(emp.id))
    showAlert({ text: [`Переиздано токенов: ${selectedEmployees.length}`] }, 2000)
  }, [filteredEmployees, selectedRows, handleReissueToken])

  const handleBulkSendInvitation = useCallback(async () => {
    setIsSendingBulk(true)
    try {
      await employeeActions.sendInvitations()
    } finally {
      setIsSendingBulk(false)
    }
  }, [employeeActions])

  const handleMetricClick = useCallback(
    (metric: string) => {
      setMetricFilter(metric === metricFilter ? 'all' : metric)
    },
    [metricFilter]
  )

  const handleDeleteEmployee = useCallback((employee: Employee) => {
    setEmployeeToDelete(employee)
  }, [])

  const handleUpdateEmployee = useCallback((updatedEmployee: Employee) => {
    setSelectedEmployee(null)
  }, [])

  const handleConfirmDelete = useCallback(() => {
    if (employeeToDelete) {
      showAlert({ text: [`${employeeToDelete.name} удалён из системы`] }, 2000)
      setEmployeeToDelete(null)
    }
  }, [employeeToDelete])

  const handleMobileCardClick = useCallback((employee: Employee) => {
    setMobileSelectedEmployee(employee)
    setShowMobileModal(true)
  }, [])

  const handleChangeRole = useCallback((employeeId: string, newRole: TRole) => {
    showAlert({ text: [`Роль изменена на "${newRole.r_name}"`] }, 2000)
  }, [])

  const handleSaveRole = async (updatedRole: TRole) => {
    try {
      await Servise.updateRole({
        r_id: +updatedRole.r_id,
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
    const tempId = `temp-${Date.now()}`
    const roleWithTempId = { ...newRole, r_id: tempId }
    setRoles(prev => [...prev, roleWithTempId])

    try {
      if (!user?.u_id) return false
      const response = await Servise.createRole({
        r_name: newRole.r_name,
        r_description: newRole.r_description,
        r_admin_id: user.u_id,
      })

      const tId = response.data?.data?.t_id
      if (tId) {
        // Заменяем временный ID на реальный от сервера
        setRoles(prev =>
          prev.map(r => (r.r_id === tempId ? { ...r, r_id: tId } : r))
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
        setSelectedRows(new Set(filteredEmployees.map(emp => emp.id)))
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
              {gfpsEmployees && (
                <MobileMetrics
                  employees={gfpsEmployees}
                  selectedMetric={metricFilter}
                  onMetricClick={handleMetricClick}
                />
              )}
            </div>
            <div className="hidden md:block">
              {gfpsEmployees && (
                <MetricsCards
                  employees={gfpsEmployees}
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
            <Button variant="outline" className="gap-2 h-9 md:h-auto" size="default">
              <Download className="w-4 h-4" />
              <span className="hidden md:inline">Скачать</span>
            </Button>
            <Button variant="outline" className="gap-2 h-9 md:h-auto" size="default">
              <Upload className="w-4 h-4" />
              <span className="hidden md:inline">Массовый импорт</span>
            </Button>
          </div>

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
                  disabled={!employeeActions.canResendInvitations()}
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
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleBulkReissueToken}
                  disabled={
                    !Array.from(selectedRows).some(id =>
                      filteredEmployees.find(emp => emp.id === id && emp.status === 'inactive')
                    )
                  }
                  className="gap-2"
                >
                  Переиздать токен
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
        ) : gfpsEmployees.length === 0 ? (
          <EmptyState onAddEmployee={() => setShowAddModal(true)} />
        ) : filteredEmployees.length > 0 ? (
          <>
            {/* Mobile: Card list */}
            <div className="block md:hidden space-y-3 pb-32">
              {gfpsEmployees.map(employee => (
                <EmployeeCard
                  key={employee.id}
                  employee={employee}
                  isSelected={selectedRows.has(employee.id)}
                  onToggleSelect={() => handleToggleRow(employee.id)}
                  onCardClick={() => handleMobileCardClick(employee)}
                  onCopyCode={code => {
                    navigator.clipboard.writeText(code)
                    showAlert({ text: ['Код скопирован'] }, 2000)
                  }}
                  onResendInvite={() => {
                    handleResendInvite(employee.id)
                    showAlert({ text: [`Приглашение отправлено для ${employee.name}`] }, 2000)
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
                    const isSelected = selectedRows.has(employee.id)

                    return (
                      <TableRow
                        key={employee.id}
                        onClick={e => {
                          // const td = e.target.closest('td')
                          // const cellIndex = td?.cellIndex
                          // if (cellIndex === 0) return
                          router.push(`/user/${employee.id}`)
                        }}
                        className="cursor-pointer hover:bg-muted/50"
                      >
                        {/* Checkbox */}
                        <TableCell className="w-12">
                          <div className="flex justify-center">
                            <Checkbox
                              checked={isSelected}
                              onCheckedChange={() => handleToggleRow(employee.id)}
                              onClick={e => e.stopPropagation()}
                              className="border-2 border-primary rounded"
                            />
                          </div>
                        </TableCell>

                        {/* Name */}
                        <TableCell className="font-medium">{employee.name}</TableCell>

                        {/* Email */}
                        <TableCell className="text-sm text-muted-foreground">{employee.email || '—'}</TableCell>

                        {/* Status */}
                        <TableCell>
                          <StatusBadge
                            status={employee.status === 'active' ? 'online' : 'offline'}
                            isOnline={employee.status === 'active'}
                          />
                        </TableCell>

                        {/* Active Time */}
                        <TableCell>
                          {employee.agents.length === 0 || employee.agents[0].activeTime === 0 ? (
                            '—'
                          ) : (
                            <span className="text-sm text-gray-600">
                              {formatDuration(employee.agents[0].activeTime)}
                            </span>
                          )}
                        </TableCell>

                        {/* Role */}
                        <TableCell>
                          <span className="text-sm">{employee.role?.r_name || '—'}</span>
                        </TableCell>

                        {/* Devices */}
                        <TableCell className="text-sm">{employee.agents.length}</TableCell>

                        {/* Version */}
                        <TableCell className="text-sm">{employee.agents[0]?.agent_version || '—'}</TableCell>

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
                                  {!employee.agents[0]?.last_seen_at
                                    ? '—'
                                    : formatTimeAgo(employee.agents[0].last_seen_at)}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                {employee.agents[0]?.last_seen_at
                                  ? formatFullDate(employee.agents[0].last_seen_at)
                                  : '—'}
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
              filteredEmployees.find(emp => emp.id === id && emp.status === 'inactive')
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
            Вы уверены, что хотите удалить {employeeToDelete?.name}? Это действие нельзя отменить.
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
