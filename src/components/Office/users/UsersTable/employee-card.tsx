'use client'

import { TWorkerStats } from '@/shared/types/office.types'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { StatusBadge } from './status-badge'
import { RoleBadge } from './role-badge'
import { formatTimeAgo } from '@/lib/time-utils'
import { getActionRequired } from '@/lib/action-status'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Copy, MoreVertical, AlertTriangle, Check } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useRolesStore } from '@/shared/store/roles.store'
import {
  getWorkerDisplayName,
  getWorkerEmail,
  getWorkerInviteToken,
  getWorkerLastSeen,
  getWorkerStatus,
} from '@/shared/utils/worker-utils'

interface EmployeeCardProps {
  employee: TWorkerStats
  isSelected: boolean
  onToggleSelect: () => void
  onCardClick: () => void
  onCopyCode: (code: string) => void
  onResendInvite: (employeeId: string) => void
  onView?: (employee: TWorkerStats) => void
  onInstruction?: (employee: TWorkerStats) => void
}

export function EmployeeCard({
  employee,
  isSelected,
  onToggleSelect,
  onCardClick,
  onCopyCode,
  onResendInvite,
  onView,
  onInstruction,
}: EmployeeCardProps) {
  const { toast } = useToast()
  const hostname = employee.agent?.hostname || '—'
  const lastSeenRaw = getWorkerLastSeen(employee)
  const lastSeen = lastSeenRaw && lastSeenRaw.getTime() > 0 ? formatTimeAgo(lastSeenRaw) : '—'
  const isOnline = employee.status === 'online'
  const actionStatus = getActionRequired(employee)
  const status = getWorkerStatus(employee)

  const roles = useRolesStore(store => store.roles)
  const role = roles.find(r => r.r_id === String(employee.worker.role_id))

  const handleCopyCode = (e: React.MouseEvent) => {
    e.stopPropagation()
    navigator.clipboard.writeText(getWorkerInviteToken(employee))
    toast({
      title: 'Код скопирован',
      description: getWorkerInviteToken(employee),
    })
  }

  return (
    <div
      onClick={onCardClick}
      className="border border-border rounded-lg p-4 bg-white hover:bg-gray-50 cursor-pointer transition-colors"
    >
      <div className="flex items-start gap-3">
        {/* Checkbox */}
        <div
          className={`shrink-0 w-6 h-6 rounded border-2 flex items-center justify-center mt-1 transition-colors ${
            isSelected ? 'bg-primary border-primary' : 'border-gray-400 bg-white hover:border-primary'
          }`}
        >
          <Checkbox
            checked={isSelected}
            onCheckedChange={onToggleSelect}
            onClick={e => e.stopPropagation()}
            className="border-0 w-5 h-5"
          />
        </div>

        {/* Main Content */}
        <div className="flex-1 min-w-0">
          {/* Name and Email */}
          <div className="flex-1">
            <h3 className="font-semibold text-sm text-foreground truncate">{getWorkerDisplayName(employee)}</h3>
            <p className="text-xs text-gray-600 truncate">{getWorkerEmail(employee)}</p>
          </div>

          {/* Status and Role */}
          <div className="mt-2 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={status} />
              {role && <RoleBadge role={role} />}
            </div>

            {/* Action Required */}
            {actionStatus.action && (
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div
                      className={`flex items-center gap-1 text-xs px-2 py-1 rounded w-fit ${
                        actionStatus.type === 'error'
                          ? 'bg-red-100 text-red-700'
                          : actionStatus.type === 'warning'
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-green-100 text-green-700'
                      }`}
                    >
                      {actionStatus.type === 'success' ? (
                        <Check className="w-3 h-3" />
                      ) : (
                        <AlertTriangle className="w-3 h-3" />
                      )}
                      <span className="font-medium">{actionStatus.action}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>{actionStatus.tooltip}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            )}

            {/* Online Status and Hostname */}
            <div className="flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1">
                <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`} />
                <span className="text-gray-600">{isOnline ? 'Online' : 'Offline'}</span>
              </div>

              {/* Hostname */}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="text-gray-600 truncate max-w-37.5 cursor-help">
                      {hostname.length > 12 ? hostname.substring(0, 11) + '…' : hostname}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>{hostname}</TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>

            {/* Last Seen */}
            <p className="text-xs text-gray-500">{lastSeen}</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-1 shrink-0">
          {/* Copy Code Button */}
          {(status === 'invited' || status === 'active') && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button size="sm" variant="ghost" onClick={handleCopyCode} className="h-8 w-8 p-0">
                    <Copy className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Скопировать код</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

          {/* More Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
              <Button size="sm" variant="ghost" className="h-8 w-8 p-0">
                <MoreVertical className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onClick={e => {
                  e.stopPropagation()
                  onView?.(employee)
                }}
              >
                Просмотр
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={e => {
                  e.stopPropagation()
                  onInstruction?.(employee)
                }}
              >
                Инструкция
              </DropdownMenuItem>
              {status === 'invited' && (
                <>
                  <DropdownMenuItem
                    onClick={e => {
                      e.stopPropagation()
                      onResendInvite(String(employee.worker.id))
                    }}
                  >
                    Отправить заново
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onCopyCode(getWorkerInviteToken(employee))}>
                    Скопировать код
                  </DropdownMenuItem>
                </>
              )}
              {status === 'active' && (
                <>
                  <DropdownMenuItem>Сбросить агент</DropdownMenuItem>
                </>
              )}
              {/* {status === 'inactive' && (
                <>
                  <DropdownMenuItem>Диагностика</DropdownMenuItem>
                </>
              )} */}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  )
}
