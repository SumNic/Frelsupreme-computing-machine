'use client'

import { Employee } from '@/lib/types'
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

interface EmployeeCardProps {
  employee: Employee
  isSelected: boolean
  onToggleSelect: () => void
  onCardClick: () => void
  onCopyCode: (code: string) => void
  onResendInvite: (employeeId: string) => void
}

export function EmployeeCard({
  employee,
  isSelected,
  onToggleSelect,
  onCardClick,
  onCopyCode,
  onResendInvite,
}: EmployeeCardProps) {
  const { toast } = useToast()
  const hostname = employee.agents[0]?.hostname || '—'
  const lastSeen = employee.agents[0]?.last_seen_at ? formatTimeAgo(employee.agents[0].last_seen_at) : '—'
  const isOnline = employee.agents[0]?.is_online || false
  const actionStatus = getActionRequired(employee)

  const handleCopyCode = (e: React.MouseEvent) => {
    e.stopPropagation()
    navigator.clipboard.writeText(employee.invite_token.code)
    toast({
      title: 'Код скопирован',
      description: employee.invite_token.code,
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
            <h3 className="font-semibold text-sm text-foreground truncate">{employee.name}</h3>
            <p className="text-xs text-gray-600 truncate">{employee.email}</p>
          </div>

          {/* Status and Role */}
          <div className="mt-2 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <StatusBadge status={employee.status} />
              <RoleBadge role={employee.role} />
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
          {(employee.status === 'invited' || employee.status === 'active') && (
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
              {employee.status === 'invited' && (
                <>
                  <DropdownMenuItem
                    onClick={e => {
                      e.stopPropagation()
                      onResendInvite(employee.id)
                    }}
                  >
                    Отправить заново
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onCopyCode(employee.invite_token.code)}>
                    Скопировать код
                  </DropdownMenuItem>
                </>
              )}
              {employee.status === 'active' && (
                <>
                  <DropdownMenuItem>Просмотр</DropdownMenuItem>
                  <DropdownMenuItem>Сбросить агент</DropdownMenuItem>
                </>
              )}
              {employee.status === 'inactive' && (
                <>
                  <DropdownMenuItem>Диагностика</DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  )
}
