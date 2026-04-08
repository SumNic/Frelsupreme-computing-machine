'use client';

import { TWorkerStats } from '@/shared/types/office.types'
import { getWorkerDisplayName, getWorkerEmail, getWorkerLastSeen, getWorkerStatus } from '@/shared/utils/worker-utils'
import { StatusBadge } from './status-badge';
import { ActionRequired } from './action-required';
import { SortableHeader } from './sortable-header';
import { RoleBadge } from './role-badge';
import { DevicesCount } from './devices-count';
import { AgentVersionBadge } from './agent-version-badge';
import { formatTimeAgo, formatFullDate } from '@/lib/time-utils';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { MoreVertical, Copy } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { TRole } from '@/shared/api/ibronevik.service';

interface EmployeesTableProps {
  employees: TWorkerStats[];
  selectedRows: Set<string>;
  onToggleRow: (employeeId: string) => void;
  onSelectAll: (checked: boolean) => void;
  selectableCount: number;
  onRowClick: (employee: TWorkerStats) => void;
  onOpenInstructions: (employee: TWorkerStats) => void;
  onResendInvite: (employeeId: string) => void;
  onChangeRole?: (employeeId: string, role: TRole) => void;
  sortBy?: string | null;
  sortOrder?: 'asc' | 'desc' | null;
  onSort?: (key: string) => void;
  allRoles?: TRole[];
}

export function EmployeesTable({
  employees,
  selectedRows,
  onToggleRow,
  onSelectAll,
  selectableCount,
  onRowClick,
  onOpenInstructions,
  onResendInvite,
  onChangeRole,
  sortBy = null,
  sortOrder = null,
  onSort = () => {},
  allRoles = [],
}: EmployeesTableProps) {
  const { toast } = useToast();
  
  // Ensure allRoles has a default value
  const rolesArray = allRoles || [];

  const selectedTotal = Array.from(selectedRows).length;

  const handleCopyCode = (code: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(code);
    toast({
      title: 'Код скопирован',
      description: code,
    });
  };

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="w-12">
              <div className="flex justify-center">
                <Checkbox
                  checked={
                    employees.length > 0 &&
                    selectedTotal === employees.length
                  }
                  onCheckedChange={onSelectAll}
                  className="border-2 border-primary rounded"
                />
              </div>
            </TableHead>
            <TableHead>Имя</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>
              <SortableHeader
                label="Статус"
                sortKey="status"
                currentSort={sortBy}
                currentOrder={sortOrder}
                onSort={onSort}
              />
            </TableHead>
            <TableHead>Роль</TableHead>
            <TableHead>Устройства</TableHead>
            <TableHead>Версия</TableHead>
            <TableHead>Действие требуется</TableHead>
            <TableHead>
              <SortableHeader
                label="Последняя активность"
                sortKey="last_seen"
                currentSort={sortBy}
                currentOrder={sortOrder}
                onSort={onSort}
              />
            </TableHead>
            <TableHead className="w-12">Действия</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {employees.map((employee) => {
            const isSelected = selectedRows.has(String(employee.worker.id));
            const role = rolesArray.find(r => r.r_id === String(employee.worker.role_id));
            const agents =
              employee.agent?.id
                ? [
                    {
                      agent_id: String(employee.agent.id),
                      hostname: employee.agent.hostname || 'Unknown',
                      agent_version: employee.worker.client_version || '1.0.0',
                      first_seen_at: new Date(employee.agent.created),
                      last_seen_at: employee.lastActivityTime,
                      installation_state: 'installed' as const,
                      is_online: employee.status === 'online',
                      activeTime: employee.activeTime,
                    },
                  ]
                : [];

            return (
              <TableRow
                key={employee.worker.id}
                onClick={() => onRowClick(employee)}
                className="cursor-pointer hover:bg-muted/50"
              >
                {/* Checkbox */}
                <TableCell className="w-12">
                  <div className="flex justify-center">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => onToggleRow(String(employee.worker.id))}
                      onClick={(e) => e.stopPropagation()}
                      className="border-2 border-primary rounded"
                    />
                  </div>
                </TableCell>

                {/* Name */}
                <TableCell className="font-medium">{getWorkerDisplayName(employee)}</TableCell>

                {/* Email */}
                <TableCell className="text-sm text-muted-foreground">
                  {getWorkerEmail(employee)}
                </TableCell>

                {/* Status */}
                <TableCell>
                  <StatusBadge
                    status={getWorkerStatus(employee)}
                    isOnline={employee.status === 'online'}
                  />
                </TableCell>

                {/* Role */}
                <TableCell>
                  {rolesArray.length > 0 ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="sm" className="h-auto p-0">
                          {role ? <RoleBadge role={role} /> : <span className="text-sm">—</span>}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {rolesArray.map((role) => (
                          <DropdownMenuItem
                            key={role.r_id}
                            onClick={() => {
                              if (onChangeRole) {
                                onChangeRole(String(employee.worker.id), role);
                              }
                            }}
                            className={
                              role.r_id === String(employee.worker.role_id) ? 'bg-muted' : ''
                            }
                          >
                            {role.r_name}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    (role ? <RoleBadge role={role} /> : <span className="text-sm">—</span>)
                  )}
                </TableCell>

                {/* Devices */}
                <TableCell className="text-sm">
                  <DevicesCount agents={agents} />
                </TableCell>

                {/* Version */}
                <TableCell className="text-sm">
                  {agents.length > 0 ? (
                    <div className="space-y-1">
                      {agents.map((agent) => (
                        <div key={agent.agent_id}>
                          <AgentVersionBadge version={agent.agent_version} showUpdateStatus={true} />
                        </div>
                      ))}
                    </div>
                  ) : (
                    '—'
                  )}
                </TableCell>

                {/* Action Required */}
                <TableCell>
                  <ActionRequired employee={employee} />
                </TableCell>

                {/* Last Activity */}
                <TableCell>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="text-sm text-gray-600 cursor-help">
                          {(() => {
                            const lastSeen = getWorkerLastSeen(employee)
                            return lastSeen && lastSeen.getTime() > 0 ? formatTimeAgo(lastSeen) : '—'
                          })()}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {(() => {
                          const lastSeen = getWorkerLastSeen(employee)
                          return lastSeen && lastSeen.getTime() > 0 ? formatFullDate(lastSeen) : 'Нет данных'
                        })()}
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </TableCell>

                {/* Actions Menu */}
                <TableCell onClick={(e) => e.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {getWorkerStatus(employee) === 'invited' && (
                        <>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              onResendInvite(String(employee.worker.id));
                            }}
                          >
                            Отправить заново
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              const token = employee.worker.invitation?.token || '';
                              handleCopyCode(token, e as any);
                            }}
                            className="gap-2"
                          >
                            <Copy className="w-4 h-4" />
                            Скопировать код
                          </DropdownMenuItem>
                        </>
                      )}
                      {getWorkerStatus(employee) === 'active' && (
                        <>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenInstructions(employee);
                            }}
                          >
                            Просмотр
                          </DropdownMenuItem>
                        </>
                      )}
                      {/* {getWorkerStatus(employee) === 'inactive' && (
                        <>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenInstructions(employee);
                            }}
                          >
                            Диагностика
                          </DropdownMenuItem>
                        </>
                      )} */}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
