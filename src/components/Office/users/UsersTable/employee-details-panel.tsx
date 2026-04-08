'use client';

import { useEffect, useState } from 'react';
import { Agent, ModuleKey } from '@/lib/types';
import { TWorkerStats } from '@/shared/types/office.types'
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { X, Copy, CheckCircle2, XCircle, Trash2, Edit } from 'lucide-react';
import { showAlert } from '@/shared/utils';
import { InviteStatusBadge } from './invite-status-badge';
import { RoleBadge } from './role-badge';
import { AgentItem } from './agent-item';
import { GFPSApiService } from '@/shared/api/gfps.servise';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TRole } from '@/shared/api/ibronevik.service';
import {
  getWorkerDisplayName,
  getWorkerEmail,
  getWorkerInviteStatus,
  getWorkerInviteToken,
  getWorkerInvitedAt,
  getWorkerStatus,
} from '@/shared/utils/worker-utils'
import { useTeamStore } from '@/shared/store/team.store';

interface EmployeeDetailsPanelProps {
  employee: TWorkerStats;
  onClose: () => void;
  onDelete?: (employee: TWorkerStats) => void;
  onUpdate?: (employee: TWorkerStats) => void;
  roles?: TRole[];
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('ru-RU', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusColor(status: string): string {
  switch (status) {
    case 'not_invited':
      return 'bg-gray-200 text-gray-800';
    case 'invited':
      return 'bg-yellow-100 text-yellow-800';
    case 'active':
      return 'bg-green-100 text-green-800';
    case 'inactive':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-200 text-gray-800';
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case 'not_invited':
      return 'Не приглашён';
    case 'invited':
      return 'Приглашение отправлено';
    case 'active':
      return 'Активен';
    case 'inactive':
      return 'Неактивен';
    default:
      return status;
  }
}

export function EmployeeDetailsPanel({
  employee,
  onClose,
  onDelete,
  onUpdate,
  roles = [],
}: EmployeeDetailsPanelProps) {
  const [localEmployee, setLocalEmployee] = useState<TWorkerStats | null>(employee);
  const role = roles.find(r => r.r_id === String((localEmployee ?? employee).worker.role_id))
  const [agentsState, setAgentsState] = useState<Agent[]>(
    employee.agent?.id
      ? [
          {
            agent_id: String(employee.agent.id),
            hostname: employee.agent.hostname || 'Unknown',
            agent_version: employee.worker.client_version || '1.0.0',
            first_seen_at: new Date(employee.agent.created),
            last_seen_at: employee.lastActivityTime,
            installation_state: 'installed',
            is_online: employee.status === 'online',
            activeTime: employee.activeTime,
          },
        ]
      : []
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editName, setEditName] = useState(getWorkerDisplayName(employee));
  const [editEmail, setEditEmail] = useState(getWorkerEmail(employee));
  const [editRoleId, setEditRoleId] = useState<string | undefined>(employee.worker.role_id?.toString());
  const [isUpdating, setIsUpdating] = useState(false);
  const [newRoleModules, setNewRoleModules] = useState<Record<ModuleKey, boolean>>({
      activity: true,
      git: false,
      checklist: false,
      notifications: true,
      reports: false,
    });

  const currentTeam = useTeamStore(state => state.currentTeam)
  const hasInvitation = !!(localEmployee ?? employee).worker.invitation

  useEffect(() => {
    setLocalEmployee(employee);
  }, [employee]);

  const displayEmployee = localEmployee ?? employee;

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    showAlert({
      text: ['Код скопирован'],
      svg: null,
    }, 3000);
  };

  const handleUnlinkAgent = (agentId: string) => {
    setAgentsState(agentsState.filter((agent) => agent.agent_id !== agentId));
  };

  const handleUpdateAgentName = (agentId: string, newName: string) => {
    setAgentsState(
      agentsState.map((agent) =>
        agent.agent_id === agentId
          ? { ...agent, custom_name: newName }
          : agent
      )
    );
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const auth = {
        token: localStorage.getItem('token'),
        u_hash: localStorage.getItem('u_hash'),
      };

      await GFPSApiService.deleteUser({
        u_id: displayEmployee.worker.uuid,
        token: auth.token || '',
        u_hash: auth.u_hash || '',
      });

      showAlert({
        text: [`${getWorkerDisplayName(displayEmployee)} удалён`],
        svg: null,
      }, 3000);

      if (onDelete) {
        onDelete(displayEmployee);
      }
      onClose();
    } catch (error: any) {
      showAlert({
        text: [error?.message || 'Не удалось удалить сотрудника'],
        svg: null,
      }, 3000);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleEditClick = () => {
    setEditName(getWorkerDisplayName(displayEmployee));
    setEditEmail(getWorkerEmail(displayEmployee));
    setEditRoleId(displayEmployee.worker.role_id?.toString());
    setShowEditDialog(true);
  };

  const handleUpdateEmployee = async () => {
    if (displayEmployee.worker.id < 0) {
      showAlert({
        text: ['Изменить данные сотрудника можно после того, как он подключится к системе.'],
        svg: null,
      }, 3000);
      return;
    }
    if (!editName.trim() || !editEmail.trim()) {
      showAlert({
        text: ['Заполните все поля'],
        svg: null,
      }, 3000);
      return;
    }

    setIsUpdating(true);
    try {
      const selectedRole = roles?.find(r => r.r_id.toString() === editRoleId);

      if (!currentTeam?.c_id) {
        return showAlert({
        text: ['Не удалось обновить данные сотрудника'],
        svg: null,
      }, 3000);
    
      }

      const fullName = editName.trim().split(' ')
      await GFPSApiService.updateUser({
        u_id: displayEmployee.worker.id,
        team_id: currentTeam?.c_id,
        data: {
          firstName: fullName[0],
          lastName: fullName[1],
          email: editEmail,
          role_id: selectedRole?.r_id,
        },
      });

      showAlert({
        text: ['Данные сотрудника обновлены'],
        svg: null,
      }, 3000);

      const updatedEmployee = {
        ...displayEmployee,
        worker: {
          ...displayEmployee.worker,
          username: editName,
          email: editEmail,
          role_id: selectedRole ? selectedRole.r_id : displayEmployee.worker.role_id,
        },
      };

      setLocalEmployee(updatedEmployee);
      if (onUpdate) {
        onUpdate(updatedEmployee);
      }

      setShowEditDialog(false);
    } catch (error: any) {
      showAlert({
        text: [error?.message || 'Не удалось обновить данные'],
        svg: null,
      }, 3000);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <>
      <div className="fixed right-0 top-0 bottom-0 w-96 bg-background border-l border-border shadow-lg overflow-y-auto z-50">
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between p-6 border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60">
          <h2 className="text-lg font-semibold">Детали сотрудника</h2>
          <Button variant="ghost" size="sm" onClick={onClose} className="h-8 w-8 p-0">
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Basic Info */}
          <div className="space-y-3">
            <h3 className="font-semibold text-foreground">{getWorkerDisplayName(displayEmployee)}</h3>
            <p className="text-sm text-muted-foreground">{getWorkerEmail(displayEmployee)}</p>
            <div className="flex items-center gap-2">
              <Badge className={getStatusColor(getWorkerStatus(displayEmployee))}>
                {getStatusLabel(getWorkerStatus(displayEmployee))}
              </Badge>
            </div>
          </div>

          {/* Invite Token */}
          {hasInvitation ? (
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">
                Код приглашения
              </label>
              <div className="flex items-center gap-2 p-3 bg-muted rounded-lg border border-border">
                <code className="flex-1 font-mono text-sm text-foreground">
                  {getWorkerInviteToken(displayEmployee)}
                </code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleCopyCode(getWorkerInviteToken(displayEmployee))}
                  className="h-8 w-8 p-0"
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
              <div className="space-y-2">
                <InviteStatusBadge
                  status={getWorkerInviteStatus(displayEmployee)}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">
                Приглашение
              </label>
              <div className="text-sm text-muted-foreground">
                Приглашение отсутствует (установлено админом)
              </div>
            </div>
          )}

          {/* Role Section */}
          <div className="space-y-3 p-4 bg-muted rounded-lg border border-border">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">Роль</label>
              {role && <RoleBadge role={role} />}
              <p className="text-xs text-muted-foreground">
                {role?.r_description}
              </p>
            </div>

            {/* Modules */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">Модули по роли:</label>
              <div className="space-y-2">
                {Object.entries(newRoleModules).map(([key, enabled]) => (
                  <div key={key} className="flex items-center gap-2 text-sm">
                    {enabled ? (
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                    ) : (
                      <XCircle className="w-4 h-4 text-gray-400" />
                    )}
                    <span className={enabled ? 'text-foreground' : 'text-muted-foreground'}>
                      {key === 'activity' && 'Активность'}
                      {key === 'git' && 'Git интеграция'}
                      {key === 'checklist' && 'Чек-листы'}
                      {key === 'notifications' && 'Уведомления'}
                      {key === 'reports' && 'Отчёты'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Dates */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Даты</label>
            <div className="space-y-2 text-sm text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">Приглашение отправлено:</span> <br />
                {formatDate(getWorkerInvitedAt(displayEmployee))}
              </p>
              {displayEmployee.worker.invitation?.installed_at && (
                <p>
                  <span className="font-medium text-foreground">
                    Первая установка:
                  </span>{' '}
                  <br />
                  {formatDate(new Date(displayEmployee.worker.invitation.installed_at))}
                </p>
              )}
            </div>
          </div>

          {/* Agents */}
          {agentsState.length > 0 && (
            <div className="space-y-3">
              <label className="text-sm font-medium text-foreground">
                Агенты ({agentsState.length})
              </label>
              <div className="space-y-3">
                {agentsState.map((agent) => (
                  <AgentItem
                    key={agent.agent_id}
                    agent={agent}
                    onUnlink={handleUnlinkAgent}
                    onUpdateName={handleUpdateAgentName}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 border-t border-border px-6 py-4 bg-white z-50 flex flex-wrap gap-3 items-center">
          <Button
            onClick={handleEditClick}
            className="gap-2"
            variant="default"
          >
            <Edit className="w-4 h-4" />
            Редактировать
          </Button>

          <Button
            variant="destructive"
            onClick={handleDelete}
            disabled={isDeleting}
            className="gap-2"
          >
            <Trash2 className="w-4 h-4" />
            {isDeleting ? 'Удаление...' : 'Удалить'}
          </Button>

          {/* <Button variant="outline" onClick={onClose} className="ml-auto">
            Закрыть
          </Button> */}
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-106.25">
          <DialogHeader>
            <DialogTitle>Редактировать сотрудника</DialogTitle>
            <DialogDescription>
              Измените данные сотрудника
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-name">Имя</Label>
              <Input
                id="edit-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Иван Иванов"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="ivan@company.ru"
              />
            </div>
            {roles && roles.length > 0 && (
              <div className="grid gap-2">
                <Label htmlFor="edit-role">Роль</Label>
                <Select value={editRoleId} onValueChange={setEditRoleId}>
                  <SelectTrigger id="edit-role" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((role) => (
                      <SelectItem key={role.r_id} value={role.r_id.toString()}>
                        {role.r_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowEditDialog(false)}
              disabled={isUpdating}
            >
              Отмена
            </Button>
            <Button
              onClick={handleUpdateEmployee}
              disabled={isUpdating}
            >
              {isUpdating ? 'Сохранение...' : 'Сохранить'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
