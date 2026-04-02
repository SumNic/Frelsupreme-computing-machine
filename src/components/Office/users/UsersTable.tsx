'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useMemo, useState, useEffect } from 'react'
import { useFormatDuration } from '@/shared/utils/useFormatDuration'
import { useOfficeStore } from '@/shared/store/office.store'
import type { TFilters } from './users.types'
import { filterUsers } from './users.utils'
import { TWorkerStats } from '@/shared/types/office.types'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { StatusBadge } from './UsersTable/status-badge'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { formatTimeAgo, formatFullDate } from '@/lib/time-utils'
import { SortableHeader } from './UsersTable/sortable-header'
import { Button } from '@/components/ui/button'
import { MoreVertical, Copy, Download, Filter, Mail, Plus, Settings, Upload } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Employee } from '@/lib/types'
import { createEmployeeActions, EMPLOYEE_ACTION_LABELS } from '@/lib/employee-actions'
import { getActionRequired } from '@/lib/action-status'
import { useToast } from '@/hooks/use-toast'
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
import { EmployeesTable } from '@/components/Office/users/UsersTable/employees-table'
import { Role, ModuleKey } from '@/lib/types'

type UsersTableProps = {
  searchQuery?: string
  filters: TFilters
  users?: TWorkerStats[]
}

export default function UsersTable({ searchQuery = '', filters, users: usersProp }: UsersTableProps) {
  const usersFromStore = useOfficeStore(state => state.users)
  const users = usersProp !== undefined ? usersProp : usersFromStore

  const [selectedUsers, setSelectedUsers] = useState<Set<number>>(new Set())

  const t = useTranslations('UsersTable')
  const router = useRouter()
  const formatDuration = useFormatDuration()

  const { toast } = useToast()
  const [employees, setEmployees] = useState<Employee[]>([])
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
  const [roles, setRoles] = useState<Role[]>([])
  const [serverRoles, setServerRoles] = useState<TRole[]>([])
  const [showManageRoles, setShowManageRoles] = useState(false)
  const [actionStatusFilter, setActionStatusFilter] = useState<string>('all')
  const [isSendingBulk, setIsSendingBulk] = useState(false)
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null)
  const [isLoadingRoles, setIsLoadingRoles] = useState(false)

  // Загрузка ролей при монтировании
  useEffect(() => {
    loadRoles()
  }, [])

  const loadRoles = async () => {
    setIsLoadingRoles(true)
    try {
      const response = await Servise.getAllRoles()
      // response - AxiosResponse, response.data - TGetAllRolesResponse
      const loadedRoles = response.data?.data?.roles ?? []
      setServerRoles(loadedRoles)
      // Преобразуем серверные роли в локальный формат
      const localRoles: Role[] = loadedRoles.map((serverRole) => ({
        id: serverRole.id.toString(),
        name: serverRole.name,
        description: serverRole.description ?? '',
        modules: getModulesFromData(serverRole.data),
      }))
      setRoles(localRoles)
    } catch (error: any) {
      console.error('[UsersTable] Ошибка при загрузке ролей:', error)
    } finally {
      setIsLoadingRoles(false)
    }
  }

  // Получение модулей из данных роли
  const getModulesFromData = (data?: any[]): Record<ModuleKey, boolean> => {
  const defaultModules: Record<ModuleKey, boolean> = {
    activity: false,
    git: false,
    checklist: false,
    notifications: false,
    reports: false,
  }

  if (!data) return defaultModules

  return data.reduce((acc, item) => {
    if (item?.key) {
      acc[item.key as ModuleKey] = !!item.enabled
    }
    return acc
  }, { ...defaultModules })
}

  // Преобразование локальной роли в формат для сервера
  const toServerRoleData = (role: Role) => {
    return {
      name: role.name,
      description: role.description,
      data: [{ type: 'modules', modules: role.modules }],
    }
  }

  // Обработчики
  const handleAddEmployee = (uuid: string, name: string, email: string, roleId?: string) => {
    const selectedRole = roleId ? roles.find(r => r.id === roleId) : roles[0]
    const newEmployee: Employee = {
      uuid,
      id: `emp-${Date.now()}`,
      name,
      email,
      status: 'not_invited',
      last_action: 'invited',
      agents: [],
      invite_token: {
        code: `${Math.random().toString(36).substring(2, 5).toUpperCase()}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
        invite_status: 'new',
        created_at: new Date(),
      },
      invited_at: new Date(),
      role: selectedRole || roles[0],
    }
    setEmployees([...employees, newEmployee])
    toast({
      title: 'Сотрудник добавлен',
      description: `${name} добавлен с ролью "${selectedRole?.name}"`,
    })
    setShowAddModal(false)
  }

  const handleOpenInstructions = (employee: Employee) => {
    setInstructionEmployee(employee)
    setShowInstructionModal(true)
  }

  const handleResendInvite = (employeeId: string) => {
    setEmployees(
      employees.map(emp =>
        emp.id === employeeId
          ? {
              ...emp,
              status: 'invited',
              last_action: 'invited',
              invite_token: {
                ...emp.invite_token,
                invite_status: 'new',
                created_at: new Date(),
              },
              invited_at: new Date(),
            }
          : emp
      )
    )
  }

  const handleReissueToken = (employeeId: string) => {
    setEmployees(
      employees.map(emp =>
        emp.id === employeeId
          ? {
              ...emp,
              invite_token: {
                code: `${Math.random().toString(36).substring(2, 5).toUpperCase()}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
                invite_status: 'new',
                created_at: new Date(),
              },
              last_action: 'token_reissued',
            }
          : emp
      )
    )
  }
  const filteredData = filterUsers(users, searchQuery, filters)

  // Convert TWorkerStats to Employee for mobile cards
  const convertWorkerToEmployee = (worker: TWorkerStats): Employee => {
    const statusMap: Record<string, 'active' | 'inactive'> = {
      'online': 'active',
      'idle': 'active',
      'offline': 'inactive',
    }
    
    return {
      uuid: String(worker.uuid),
      id: String(worker.id),
      name: worker.name,
      email: (worker as TWorkerStats & { email?: string }).email || '',
      status: statusMap[worker.status] || 'inactive',
      last_action: 'seen',
      agents: worker.lastActivityTime ? [{
        agent_id: String(worker.id),
        hostname: worker.lastActiveApp || 'Unknown',
        agent_version: '1.0.0',
        first_seen_at: new Date(),
        last_seen_at: worker.lastActivityTime,
        installation_state: 'installed',
        is_online: worker.status === 'online',
      }] : [],
      invite_token: {
        code: 'N/A',
        invite_status: 'used',
        created_at: new Date(),
      },
      invited_at: new Date(),
      role: roles[0],
    }
  }

  // Convert GFPS users to Employee format for mobile cards
  const gfpsEmployees = useMemo(() => {
    return filteredData.map(convertWorkerToEmployee)
  }, [filteredData, roles])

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
  const employeeActions = createEmployeeActions({
    filteredEmployees,
    selectedRows,
    toast,
    onClearSelection: () => setSelectedRows(new Set()),
  })

  const handleBulkResendInvite = async () => {
    setIsSendingBulk(true)
    try {
      await new Promise(resolve => setTimeout(resolve, 500))
      employeeActions.resendInvitations()
    } finally {
      setIsSendingBulk(false)
    }
  }

  const handleBulkCopyCodes = () => {
    employeeActions.copyCodes()
  }

  const handleBulkReissueToken = () => {
    const selectedEmployees = filteredEmployees.filter(emp => selectedRows.has(emp.id) && emp.status === 'inactive')
    selectedEmployees.forEach(emp => handleReissueToken(emp.id))
    toast({
      title: 'Токены переизданы',
      description: `Переиздано токенов: ${selectedEmployees.length}`,
    })
  }

  const handleBulkSendInvitation = async () => {
    setIsSendingBulk(true)
    try {
      await employeeActions.sendInvitations()
    } finally {
      setIsSendingBulk(false)
    }
  }

  const handleMetricClick = (metric: string) => {
    setMetricFilter(metric === metricFilter ? 'all' : metric)
  }

  const handleDeleteEmployee = (employee: Employee) => {
    setEmployeeToDelete(employee)
  }

  const handleUpdateEmployee = (updatedEmployee: Employee) => {
    setEmployees(employees.map(emp => emp.id === updatedEmployee.id ? updatedEmployee : emp))
    setSelectedEmployee(null)
  }

  const handleConfirmDelete = () => {
    if (employeeToDelete) {
      setEmployees(employees.filter(emp => emp.id !== employeeToDelete.id))
      setSelectedEmployee(null)
      toast({
        title: 'Сотрудник удалён',
        description: `${employeeToDelete.name} удалён из системы`,
      })
      setEmployeeToDelete(null)
    }
  }

  const handleMobileCardClick = (employee: Employee) => {
    setMobileSelectedEmployee(employee)
    setShowMobileModal(true)
  }

  const handleChangeRole = (employeeId: string, newRole: Role) => {
    setEmployees(employees.map(emp => (emp.id === employeeId ? { ...emp, role: newRole } : emp)))
    toast({
      title: 'Роль обновлена',
      description: `Роль изменена на "${newRole.name}"`,
    })
  }

  const handleSaveRole = async (updatedRole: Role) => {
    const serverRole = serverRoles.find(r => r.id === updatedRole.id)
    if (!serverRole) return

    try {
      await Servise.updateRole({
        id: serverRole.id,
        name: updatedRole.name,
        description: updatedRole.description,
        data: [{ type: 'modules', modules: updatedRole.modules }],
      })

      // Обновляем локальное состояние
      setServerRoles(roles.map(r => 
        r.id === serverRole.id ? { ...r, name: updatedRole.name, description: updatedRole.description } : r
      ))
      setRoles(roles.map(r => (r.id === updatedRole.id ? updatedRole : r)))

      toast({
        title: 'Роль сохранена',
        description: `Роль "${updatedRole.name}" обновлена`,
      })
    } catch (error: any) {
      console.error('[UsersTable] Ошибка при обновлении роли:', error)
      toast({
        title: 'Ошибка',
        description: error?.message || 'Не удалось обновить роль',
        variant: 'destructive',
      })
    }
  }

  const handleDeleteRole = async (roleId: string) => {
    const serverRole = serverRoles.find(r => r.id === roleId)
    if (!serverRole) return

    try {
      await Servise.deleteRole(serverRole.id)
      setServerRoles(serverRoles.filter(r => r.id !== serverRole.id))
      setRoles(roles.filter(r => r.id !== roleId))

      toast({
        title: 'Роль удалена',
        description: `Роль удалена`,
      })
    } catch (error: any) {
      console.error('[UsersTable] Ошибка при удалении роли:', error)
      toast({
        title: 'Ошибка',
        description: error?.message || 'Не удалось удалить роль',
        variant: 'destructive',
      })
    }
  }

  const handleAddRole = async (newRole: Role) => {
    try {
      const response = await Servise.createRole({
        name: newRole.name,
        description: newRole.description,
        data: [{ type: 'modules', modules: newRole.modules }],
      })

      const tId = response.data?.data?.t_id
      if (tId) {
        const newServerRole: TRole = {
          id: tId,
          name: newRole.name,
          description: newRole.description,
          data: [{ type: 'modules', modules: newRole.modules }],
        }
        setServerRoles([...serverRoles, newServerRole])
        setRoles([...roles, { ...newRole, id: tId }])

        toast({
          title: 'Роль создана',
          description: `Роль "${newRole.name}" успешно создана`,
        })
      }
    } catch (error: any) {
      console.error('[UsersTable] Ошибка при создании роли:', error)
      toast({
        title: 'Ошибка',
        description: error?.message || 'Не удалось создать роль',
        variant: 'destructive',
      })
    }
  }

  const handleSort = (key: string) => {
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
  }

  const sortedEmployees = useMemo(() => {
    if (!sortBy) return filteredEmployees

    const sorted = [...filteredEmployees].sort((a, b) => {
      let aVal: any = ''
      let bVal: any = ''

      if (sortBy === 'status') {
        const statusOrder = { not_invited: 0, invited: 1, active: 2, inactive: 3 }
        aVal = statusOrder[a.status as keyof typeof statusOrder] || 0
        bVal = statusOrder[b.status as keyof typeof statusOrder] || 0
      } else if (sortBy === 'last_seen') {
        aVal = a.agents[0]?.last_seen_at?.getTime() || 0
        bVal = b.agents[0]?.last_seen_at?.getTime() || 0
      } else if (sortBy === 'invited_at') {
        aVal = a.invited_at.getTime()
        bVal = b.invited_at.getTime()
      }

      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1
      } else {
        return aVal < bVal ? 1 : -1
      }
    })

    return sorted
  }, [filteredEmployees, sortBy, sortOrder])

  const handleToggleRow = (employeeId: string) => {
    const newSelected = new Set(selectedRows)
    if (newSelected.has(employeeId)) {
      newSelected.delete(employeeId)
    } else {
      newSelected.add(employeeId)
    }
    setSelectedRows(newSelected)
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedRows(new Set(filteredEmployees.map(emp => emp.id)))
    } else {
      setSelectedRows(new Set())
    }
  }

  const invitedSelected = filteredEmployees.filter(emp => selectedRows.has(emp.id) && emp.status === 'invited').length

  const invitedTotal = filteredEmployees.filter(emp => emp.status === 'invited').length

    

  const toggleSelect = (id: number) => {
    const newSelected = new Set(selectedUsers)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedUsers(newSelected)
  }

  const selectAll = (checked: boolean) => {
    if (checked) {
      setSelectedRows(new Set(filteredEmployees.map(emp => emp.id)))
    } else {
      setSelectedRows(new Set())
    }
  }

  const handleRowClick = (row: TWorkerStats) => {
    router.push(`/user/${row.id}`)
  }

  const handleViewGfpsUser = (row: TWorkerStats) => {
    // Convert TWorkerStats to Employee for the details panel
    const employee: Employee = {
      uuid: row.uuid,
      id: String(row.id),
      name: row.name,
      email: (row as TWorkerStats & { email?: string }).email || '',
      status: row.status === 'online' ? 'active' : row.status === 'idle' ? 'active' : 'inactive',
      last_action: 'seen',
      agents: [],
      invite_token: {
        code: 'N/A',
        invite_status: 'used',
        created_at: new Date(),
      },
      invited_at: new Date(),
      role: roles[0],
    }
    setSelectedEmployee(employee)
  }

  return (
    <div className="bg-background overflow-y-auto">
      {/* Main Content */}
      <div className="md:max-w-7xl md:mx-auto">
        {/* Metrics Cards */}
        {filteredData.length > 0 && (
          <div className="mb-4 md:mb-6">
            <div className="block md:hidden">
              {gfpsEmployees && <MobileMetrics employees={gfpsEmployees} selectedMetric={metricFilter} onMetricClick={handleMetricClick} />}
            </div>
            <div className="hidden md:block">
              {gfpsEmployees && <MetricsCards
                employees={gfpsEmployees}
                onStatusClick={handleMetricClick}
                selectedStatus={metricFilter}
              />}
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
                  disabled={!Array.from(selectedRows).some(id => filteredEmployees.find(emp => emp.id === id && emp.status === 'inactive'))}
                  className="gap-2"
                >
                  Переиздать токен
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Table or List or Empty State */}
        {gfpsEmployees.length === 0 ? (
          <EmptyState onAddEmployee={() => setShowAddModal(true)} />
        ) : filteredEmployees.length > 0 ?(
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
                    toast({
                      title: 'Код скопирован',
                      description: code,
                    })
                  }}
                  onResendInvite={() => {
                    handleResendInvite(employee.id);
                    toast({
                      title: 'Приглашение отправлено',
                      description: `Отправлено ${employee.name}`,
                    });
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
                          onCheckedChange={selectAll}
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
                        onClick={() => setSelectedEmployee(gfpsEmployees.find(e => e.id === employee.id) || employee)}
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
                        <TableCell className="text-sm text-muted-foreground">
                          {employee.email || '—'}
                        </TableCell>

                        {/* Status */}
                        <TableCell>
                          <StatusBadge
                            status={employee.status === 'active' ? 'online' : 'offline'}
                            isOnline={employee.status === 'active'}
                          />
                        </TableCell>

                        {/* Active Time */}
                        <TableCell>
                          {employee.agents.length === 0 || !employee.agents[0].last_seen_at ? (
                            '—'
                          ) : (
                            <span className="text-sm text-gray-600">{formatDuration(Date.now() - employee.agents[0].last_seen_at.getTime())}</span>
                          )}
                        </TableCell>

                        {/* Role */}
                        <TableCell>
                          <span className="text-sm">{employee.role?.name || '—'}</span>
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
                                  {!employee.agents[0]?.last_seen_at ? (
                                    '—'
                                  ) : (
                                    formatTimeAgo(employee.agents[0].last_seen_at)
                                  )}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                {employee.agents[0]?.last_seen_at ? formatFullDate(employee.agents[0].last_seen_at) : '—'}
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
      <AddEmployeeModal
        open={showAddModal}
        onOpenChange={setShowAddModal}
        onAdd={handleAddEmployee}
        roles={roles}
      />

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
          canReissueToken={() => Array.from(selectedRows).some(id => filteredEmployees.find(emp => emp.id === id && emp.status === 'inactive'))}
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
