'use client';

import { Employee, Status } from '@/lib/types';
import { StatusBadge } from './status-badge';
import { ActionRequired } from './action-required';
import { OnlineStatus } from './online-status';
import { InviteStatusBadge } from './invite-status-badge';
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
  employees: Employee[];
  selectedRows: Set<string>;
  onToggleRow: (employeeId: string) => void;
  onSelectAll: (checked: boolean) => void;
  selectableCount: number;
  onRowClick: (employee: Employee) => void;
  onOpenInstructions: (employee: Employee) => void;
  onResendInvite: (employeeId: string) => void;
  onChangeRole?: (employeeId: string, role: TRole) => void;
  sortBy?: string | null;
  sortOrder?: 'asc' | 'desc' | null;
  onSort?: (key: string) => void;
  allRoles?: TRole[];
}

function truncateHostname(hostname: string, maxLength: number = 15): string {
  if (hostname.length <= maxLength) return hostname;
  return hostname.substring(0, maxLength - 1) + '…';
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
            const isSelected = selectedRows.has(employee.id);
            const hostname = employee.agents[0]?.hostname || '—';
            const truncatedHostname = truncateHostname(hostname);

            return (
              <TableRow
                key={employee.id}
                onClick={() => onRowClick(employee)}
                className="cursor-pointer hover:bg-muted/50"
              >
                {/* Checkbox */}
                <TableCell className="w-12">
                  <div className="flex justify-center">
                    <Checkbox
                      checked={isSelected}
                      onCheckedChange={() => onToggleRow(employee.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="border-2 border-primary rounded"
                    />
                  </div>
                </TableCell>

                {/* Name */}
                <TableCell className="font-medium">{employee.name}</TableCell>

                {/* Email */}
                <TableCell className="text-sm text-muted-foreground">
                  {employee.email}
                </TableCell>

                {/* Status */}
                <TableCell>
                  <StatusBadge
                    status={employee.status}
                    isOnline={
                      employee.agents.length > 0
                        ? employee.agents[0].is_online
                        : undefined
                    }
                  />
                </TableCell>

                {/* Role */}
                <TableCell>
                  {rolesArray.length > 0 ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="sm" className="h-auto p-0">
                          <RoleBadge role={employee.role} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {rolesArray.map((role) => (
                          <DropdownMenuItem
                            key={role.r_id}
                            onClick={() => {
                              if (onChangeRole) {
                                onChangeRole(employee.id, role);
                              }
                            }}
                            className={
                              employee.role.r_id === role.r_id ? 'bg-muted' : ''
                            }
                          >
                            {role.r_name}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <RoleBadge role={employee.role} />
                  )}
                </TableCell>

                {/* Devices */}
                <TableCell className="text-sm">
                  <DevicesCount agents={employee.agents} />
                </TableCell>

                {/* Version */}
                <TableCell className="text-sm">
                  {employee.agents.length > 0 ? (
                    <div className="space-y-1">
                      {employee.agents.map((agent) => (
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
                          {employee.status === 'invited'
                            ? `Отправлено ${formatTimeAgo(employee.invited_at)}`
                            : employee.agents.length > 0
                              ? formatTimeAgo(employee.agents[0].last_seen_at)
                              : '—'}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        {employee.status === 'invited'
                          ? formatFullDate(employee.invited_at)
                          : employee.agents.length > 0
                            ? formatFullDate(employee.agents[0].last_seen_at)
                            : 'Нет данных'}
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
                      {employee.status === 'invited' && (
                        <>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              onResendInvite(employee.id);
                            }}
                          >
                            Отправить заново
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyCode(employee.invite_token.code, e as any);
                            }}
                            className="gap-2"
                          >
                            <Copy className="w-4 h-4" />
                            Скопировать код
                          </DropdownMenuItem>
                        </>
                      )}
                      {employee.status === 'active' && (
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
                      {employee.status === 'inactive' && (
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
                      )}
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
