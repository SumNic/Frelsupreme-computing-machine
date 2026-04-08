'use client';

import { useEffect, useState } from 'react';
import { ModuleKey } from '@/lib/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Trash2, Plus } from 'lucide-react';
import { showAlert } from '@/shared/utils';
import { TRole } from '@/shared/api/ibronevik.service';
import { useUserStore } from '@/shared/store/user.store';

interface ManageRolesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: TRole[];
  onSaveRole: (role: TRole) => void;
  onDeleteRole: (roleId: string) => Promise<boolean>;
  onAddRole: (role: TRole) => Promise<boolean>;
}

const moduleLabels: Record<ModuleKey, string> = {
  activity: 'Активность',
  git: 'Git интеграция',
  checklist: 'Чек-листы',
  notifications: 'Уведомления',
  reports: 'Отчёты',
};

export function ManageRolesModal({
  open,
  onOpenChange,
  roles,
  onDeleteRole,
  onAddRole,
}: ManageRolesModalProps) {
  const user = useUserStore(state => state.user)
  
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(
    roles.length > 0 ? roles[0].r_id : null
  );
  const [activeTab, setActiveTab] = useState<'list' | 'create'>('list');
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDescription, setNewRoleDescription] = useState('');
  const [newRoleModules, setNewRoleModules] = useState<Record<ModuleKey, boolean>>({
    activity: true,
    git: false,
    checklist: false,
    notifications: true,
    reports: false,
  });

  const selectedRole = roles.find((r) => r.r_id === selectedRoleId);

  useEffect(() => {
    if (roles.length === 0) {
      setSelectedRoleId(null);
      return;
    }

    if (!selectedRoleId || !roles.some(r => r.r_id === selectedRoleId)) {
      setSelectedRoleId(roles[0].r_id);
    }
  }, [roles, selectedRoleId]);

  const handleToggleNewModule = (key: ModuleKey) => {
    setNewRoleModules({
      ...newRoleModules,
      [key]: !newRoleModules[key],
    });
  };

  const handleCreateRole = async () => {
    if (!newRoleName.trim()) {
      showAlert({ text: ['Введите название роли'] }, 2000);
      return;
    }

    if (!newRoleDescription.trim()) {
      showAlert({ text: ['Введите описание роли'] }, 2000);
      return;
    }

    if (!user?.u_id) return

    const newRole: TRole = {
      r_id: `temp:${Date.now()}`,
      r_name: newRoleName,
      r_description: newRoleDescription,
      r_admin_id: String(user.u_id)
    };

    const isSuccess = await onAddRole(newRole);
    if (isSuccess) {
      setNewRoleName('');
      setNewRoleDescription('');
      setNewRoleModules({
        activity: true,
        git: false,
        checklist: false,
        notifications: true,
        reports: false,
      });
      onOpenChange(false);
      setActiveTab('list');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Управление ролями</DialogTitle>
          <DialogDescription>Просмотр, редактирование и создание ролей пользователей</DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as 'list' | 'create')}
          className="w-full flex flex-col flex-1 min-h-0"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="list">Роли</TabsTrigger>
            <TabsTrigger value="create">Новая роль</TabsTrigger>
          </TabsList>

          <TabsContent value="list" className="space-y-4 overflow-y-auto flex-1 min-h-0">
            {/* Role List */}
            <div className="space-y-2">
              {roles.map((role) => (
                <button
                  key={role.r_id}
                  onClick={() => setSelectedRoleId(role.r_id)}
                  className={`w-full p-3 rounded-lg border text-left transition-colors ${
                    selectedRoleId === role.r_id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-border hover:border-blue-300'
                  }`}
                >
                  <div className="font-medium">{role.r_name}</div>
                  {role.r_description && (
                    <div className="text-xs text-gray-600">{role.r_description}</div>
                  )}
                </button>
              ))}
            </div>

            {/* Modules Editor */}
            {selectedRole && (
              <div className="space-y-4 border-t pt-4">
                <h3 className="font-medium">Модули для "{selectedRole.r_name}"</h3>
                <div className="space-y-3">
                  {Object.entries(moduleLabels).map(([key, label]) => (
                    <div key={key} className="flex items-center gap-3">
                      <Checkbox
                        id={`module-${key}`}
                        checked={newRoleModules[key as ModuleKey]}
                        onCheckedChange={() => handleToggleNewModule(key as ModuleKey)}
                      />
                      <label
                        htmlFor={`module-${key}`}
                        className="flex-1 cursor-pointer text-sm"
                      >
                        {label}
                      </label>
                    </div>
                  ))}
                </div>

              </div>
            )}
          </TabsContent>

          <TabsContent value="create" className="space-y-4 overflow-y-auto flex-1 min-h-0">
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium">
                  Название роли <span className="text-red-500">*</span>
                </label>
                <Input
                  placeholder="Например: Аналитик"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  className="mt-1"
                  required
                />
              </div>
              <div>
                <label className="text-sm font-medium">
                  Описание роли <span className="text-red-500">*</span>
                </label>
                <Input
                  placeholder="Например: Ограниченный доступ"
                  value={newRoleDescription}
                  onChange={(e) => setNewRoleDescription(e.target.value)}
                  className="mt-1"
                  required
                />
              </div>

              <div>
                <label className="text-sm font-medium mb-3 block">Модули</label>
                <div className="space-y-3">
                  {Object.entries(moduleLabels).map(([key, label]) => (
                    <div key={key} className="flex items-center gap-3">
                      <Checkbox
                        id={`new-module-${key}`}
                        checked={newRoleModules[key as ModuleKey]}
                        onCheckedChange={() => handleToggleNewModule(key as ModuleKey)}
                      />
                      <label
                        htmlFor={`new-module-${key}`}
                        className="flex-1 cursor-pointer text-sm"
                      >
                        {label}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <div className="flex items-center gap-2">
            {activeTab === 'list' && selectedRole && (
              <Button
                variant="destructive"
                size="sm"
                onClick={async () => {
                  const ok = await onDeleteRole(selectedRole.r_id);
                  if (ok) {
                    onOpenChange(false);
                  }
                }}
                className="gap-2"
              >
                <Trash2 className="w-4 h-4" />
                Удалить роль
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Отмена
            </Button>
            {activeTab === 'create' || selectedRoleId === null ? (
              <Button onClick={handleCreateRole}>
                <Plus className="w-4 h-4 mr-2" />
                Создать роль
              </Button>
            ) : (
              <Button onClick={() => onOpenChange(false)}>Готово</Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
