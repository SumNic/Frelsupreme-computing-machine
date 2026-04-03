'use client';

import { useState } from 'react';
import { Employee, ModuleKey, TARGET_AGENT_VERSION } from '@/lib/types';
import { TRole } from '@/shared/api/ibronevik.service';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Copy, Edit, Trash2 } from 'lucide-react';
import { StatusBadge } from './status-badge';
import { RoleBadge } from './role-badge';
import { formatFullDate, formatTimeAgo } from '@/lib/time-utils';
import { getActionRequired } from '@/lib/action-status';
import { showAlert } from '@/shared/utils';
import { InviteStatusBadge } from './invite-status-badge';
import { CheckCircle2, XCircle, AlertTriangle, Check } from 'lucide-react';
import { GFPSApiService } from '@/shared/api/gfps.servise';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface MobileEmployeeModalProps {
  employee: Employee | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete?: (employee: Employee) => void;
  onUpdate?: (employee: Employee) => void;
  roles?: TRole[];
}

export function MobileEmployeeModal({
  employee,
  open,
  onOpenChange,
  onDelete,
  onUpdate,
  roles = [],
}: MobileEmployeeModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRoleId, setEditRoleId] = useState<string>('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [newRoleModules, setNewRoleModules] = useState<Record<ModuleKey, boolean>>({
      activity: true,
      git: false,
      checklist: false,
      notifications: true,
      reports: false,
    });

  if (!employee) return null;

  const handleCopyAgentId = (agentId: string) => {
    navigator.clipboard.writeText(agentId);
    showAlert({
      text: [`Agent ID скопирован`],
      svg: null,
    }, 3000);
  };

  const handleCopyInviteCode = () => {
    navigator.clipboard.writeText(employee.invite_token.code);
    showAlert({
      text: ['Код приглашения скопирован'],
      svg: null,
    }, 3000);
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const auth = {
        token: localStorage.getItem('token'),
        u_hash: localStorage.getItem('u_hash'),
      };

      await GFPSApiService.deleteUser({
        u_id: employee.uuid,
        token: auth.token || '',
        u_hash: auth.u_hash || '',
      });

      showAlert({
        text: [`${employee.name} удалён`],
        svg: null,
      }, 3000);

      if (onDelete) {
        onDelete(employee);
      }
      onOpenChange(false);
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
    setEditName(employee.name);
    setEditEmail(employee.email);
    setEditRoleId(employee.role.r_id.toString());
    setShowEditDialog(true);
  };

  const handleUpdateEmployee = async () => {
    if (!editName.trim() || !editEmail.trim()) {
      showAlert({
        text: ['Заполните все поля'],
        svg: null,
      }, 3000);
      return;
    }

    setIsUpdating(true);
    try {
      const selectedRole = roles.find(r => r.r_id.toString() === editRoleId);
      await GFPSApiService.updateUser({
        uuid: employee.uuid,
        username: editName,
        data: {
          email: editEmail,
          role: selectedRole?.r_name || '',
        },
      });

      showAlert({
        text: ['Данные сотрудника обновлены'],
        svg: null,
      }, 3000);

      if (onUpdate) {
        onUpdate({
          ...employee,
          name: editName,
          email: editEmail,
          role: selectedRole || employee.role,
        });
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

  const actionStatus = getActionRequired(employee);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex flex-col max-h-[90vh] gap-0 sm:max-w-md">
          <DialogHeader className="border-b">
            <DialogTitle className="text-lg">{employee.name}</DialogTitle>
            <DialogDescription>Детали сотрудника и управление устройствами</DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto p-2 space-y-6">
            {/* Action Required */}
            {actionStatus.action && (
              <div className={`p-3 rounded-lg border ${
                actionStatus.type === 'error'
                  ? 'bg-red-50 border-red-200'
                  : actionStatus.type === 'warning'
                  ? 'bg-yellow-50 border-yellow-200'
                  : 'bg-green-50 border-green-200'
              }`}>
                <div className={`flex items-center gap-2 ${
                  actionStatus.type === 'error'
                    ? 'text-red-600'
                    : actionStatus.type === 'warning'
                    ? 'text-yellow-600'
                    : 'text-green-600'
                }`}>
                  {actionStatus.type === 'success' ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <AlertTriangle className="w-4 h-4" />
                  )}
                  <div className="flex-1">
                    <p className="text-sm font-medium">{actionStatus.action}</p>
                    <p className="text-xs mt-1 opacity-75">{actionStatus.tooltip}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Basic Info */}
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-gray-600">Email</label>
                <p className="text-sm text-foreground">{employee.email}</p>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-600">Статус</label>
                <div className="mt-1">
                  <StatusBadge status={employee.status} />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-gray-600">Роль</label>
                <div className="mt-1">
                  <RoleBadge role={employee.role} />
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {employee.role.r_description}
                </p>
              </div>
            </div>

            {/* Role Modules */}
            <div className="border-t pt-4 space-y-3">
              <label className="text-sm font-medium">Доступные модули</label>
              <div className="space-y-2">
                {Object.entries(newRoleModules).map(([key, enabled]) => (
                  <div key={key} className="flex items-center gap-2 text-sm">
                    {enabled ? (
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                    ) : (
                      <XCircle className="w-4 h-4 text-gray-400" />
                    )}
                    <span className={enabled ? 'text-foreground' : 'text-gray-400'}>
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

            {/* Invite Token */}
            <div className="border-t pt-4 space-y-3">
              <label className="text-sm font-medium">Код приглашения</label>
              <div className="flex items-center gap-2 p-3 bg-muted rounded-lg border border-border">
                <code className="flex-1 font-mono text-sm text-foreground">
                  {employee.invite_token.code}
                </code>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleCopyInviteCode}
                  className="h-8 w-8 p-0"
                >
                  <Copy className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-600">Статус:</span>
                <InviteStatusBadge
                  status={employee.invite_token.invite_status}
                  usedByAgentId={employee.invite_token.used_by_agent_id}
                />
              </div>
            </div>

            {/* Agents */}
            {employee.agents.length > 0 && (
              <div className="border-t pt-4 space-y-3">
                <label className="text-sm font-medium">Агенты ({employee.agents.length})</label>
                <div className="space-y-3">
                  {employee.agents.map((agent, idx) => (
                    <div key={agent.agent_id} className="border rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium truncate">
                          {agent.hostname}
                        </span>
                        <Badge
                          variant="secondary"
                          className={
                            agent.is_online
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                          }
                        >
                          {agent.is_online ? 'Online' : 'Offline'}
                        </Badge>
                      </div>

                      {/* Version Section */}
                      {agent.agent_version ? (
                        <div className="bg-blue-50 p-2 rounded text-xs space-y-1">
                          <div className="font-medium text-blue-900">Версия: {agent.agent_version}</div>
                          {(() => {
                            const [major, minor, patch] = agent.agent_version.split('.').map(Number);
                            const [targetMajor, targetMinor, targetPatch] = TARGET_AGENT_VERSION.split('.').map(Number);
                            const isOutdated =
                              major < targetMajor ||
                              (major === targetMajor && minor < targetMinor) ||
                              (major === targetMajor && minor === targetMinor && patch < targetPatch);

                            return isOutdated ? (
                              <div className="text-yellow-700">⚠ Требуется: {TARGET_AGENT_VERSION}</div>
                            ) : (
                              <div className="text-green-700">✓ Актуальна</div>
                            );
                          })()}
                        </div>
                      ) : (
                        <div className="bg-gray-50 p-2 rounded text-xs text-gray-600">
                          Версия не доступна
                        </div>
                      )}

                      <div className="text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-gray-600">Agent ID:</span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleCopyAgentId(agent.agent_id)}
                            className="h-6 px-2 text-xs gap-1"
                          >
                            <Copy className="w-3 h-3" />
                            Скопировать
                          </Button>
                        </div>
                        <p className="text-gray-600 font-mono break-all">
                          {agent.agent_id.substring(0, 16)}...
                        </p>
                      </div>

                      <div className="text-xs space-y-1 text-gray-600 border-t pt-2">
                        <p>
                          <span className="font-medium">Первый онлайн:</span>{' '}
                          {formatTimeAgo(agent.first_seen_at)}
                        </p>
                        <p>
                          <span className="font-medium">Последний онлайн:</span>{' '}
                          {formatTimeAgo(agent.last_seen_at)}
                        </p>
                        <p className="text-xs">
                          {formatFullDate(agent.last_seen_at)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Dates */}
            <div className="border-t pt-4 space-y-2 text-xs text-gray-600">
              <p>
                <span className="font-medium">Приглашен:</span>{' '}
                {formatFullDate(employee.invited_at)}
              </p>
              {employee.installed_at && (
                <p>
                  <span className="font-medium">Установлен:</span>{' '}
                  {formatFullDate(employee.installed_at)}
                </p>
              )}
            </div>

          </div>

          <div className="border-t pt-3 pb-3">
            <div className="flex gap-2">
              <Button
                onClick={handleEditClick}
                className="flex-1 gap-2"
              >
                <Edit className="w-4 h-4" />
                Редактировать
              </Button>

              <Button
                onClick={handleDelete}
                variant="destructive"
                disabled={isDeleting}
                className="flex-1 gap-2"
              >
                <Trash2 className="w-4 h-4" />
                {isDeleting ? 'Удаление...' : 'Удалить'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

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
              <Label htmlFor="edit-name-mobile">Имя</Label>
              <Input
                id="edit-name-mobile"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Иван Иванов"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-email-mobile">Email</Label>
              <Input
                id="edit-email-mobile"
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                placeholder="ivan@company.ru"
              />
            </div>
            {roles.length > 0 && (
              <div className="grid gap-2">
                <Label htmlFor="edit-role-mobile">Роль</Label>
                <Select value={editRoleId} onValueChange={setEditRoleId}>
                  <SelectTrigger id="edit-role-mobile" className="w-full">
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
