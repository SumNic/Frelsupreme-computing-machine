'use client';

import { useState } from 'react';
import { Role, ModuleKey } from '@/lib/types';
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
import { useToast } from '@/hooks/use-toast';

interface ManageRolesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: Role[];
  onSaveRole: (role: Role) => void;
  onDeleteRole: (roleId: string) => void;
  onAddRole: (role: Role) => void;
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
  onSaveRole,
  onDeleteRole,
  onAddRole,
}: ManageRolesModalProps) {
  const { toast } = useToast();
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(
    roles.length > 0 ? roles[0].id : null
  );
  const [isCreating, setIsCreating] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleModules, setNewRoleModules] = useState<any>({ //TODO type
    activity: true,
    git: false,
    checklist: false,
    notifications: true,
    reports: false,
  });

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  const handleToggleModule = (key: ModuleKey) => {
    if (selectedRole) {
      const updated = {
        ...selectedRole,
        modules: {
          ...selectedRole.modules,
          [key]: !selectedRole.modules[key],
        },
      };
      onSaveRole(updated);
    }
  };

  const handleToggleNewModule = (key: ModuleKey) => {
    setNewRoleModules({
      ...newRoleModules,
      [key]: !newRoleModules[key],
    });
  };

  const handleCreateRole = () => {
    if (!newRoleName.trim()) {
      toast({
        title: 'Ошибка',
        description: 'Введите название роли',
        variant: 'destructive',
      });
      return;
    }

    const newRole: Role = {
      id: String(Math.max(...roles.map((r) => +r.id), 0) + 1),
      name: newRoleName,
      modules: newRoleModules,
    };

    onAddRole(newRole);
    setNewRoleName('');
    setNewRoleModules({
      activity: true,
      git: false,
      checklist: false,
      notifications: true,
      reports: false,
    });
    setIsCreating(false);
    toast({
      title: 'Роль создана',
      description: `Роль "${newRoleName}" успешно создана`,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Управление ролями</DialogTitle>
          <DialogDescription>Просмотр, редактирование и создание ролей пользователей</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="list" className="w-full flex flex-col flex-1">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="list">Роли</TabsTrigger>
            <TabsTrigger value="create">Новая роль</TabsTrigger>
          </TabsList>

          <TabsContent value="list" className="space-y-4 overflow-y-auto flex-1">
            {/* Role List */}
            <div className="space-y-2">
              {roles.map((role) => (
                <button
                  key={role.id}
                  onClick={() => setSelectedRoleId(role.id)}
                  className={`w-full p-3 rounded-lg border text-left transition-colors ${
                    selectedRoleId === role.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-border hover:border-blue-300'
                  }`}
                >
                  <div className="font-medium">{role.name}</div>
                  {role.description && (
                    <div className="text-xs text-gray-600">{role.description}</div>
                  )}
                </button>
              ))}
            </div>

            {/* Modules Editor */}
            {selectedRole && (
              <div className="space-y-4 border-t pt-4">
                <h3 className="font-medium">Модули для "{selectedRole.name}"</h3>
                <div className="space-y-3">
                  {Object.entries(moduleLabels).map(([key, label]) => (
                    <div key={key} className="flex items-center gap-3">
                      <Checkbox
                        id={`module-${key}`}
                        checked={selectedRole.modules[key as ModuleKey]}
                        onCheckedChange={() => handleToggleModule(key as ModuleKey)}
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

                {/* Delete Button */}
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    onDeleteRole(selectedRole.id);
                    setSelectedRoleId(roles[0]?.id || null);
                    toast({
                      title: 'Роль удалена',
                      description: `Роль "${selectedRole.name}" удалена`,
                    });
                  }}
                  className="gap-2 mt-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Удалить роль
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="create" className="space-y-4 overflow-y-auto flex-1">
            <div className="space-y-3">
              <div>
                <label className="text-sm font-medium">Название роли</label>
                <Input
                  placeholder="Например: Аналитик"
                  value={newRoleName}
                  onChange={(e) => setNewRoleName(e.target.value)}
                  className="mt-1"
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

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Отмена
          </Button>
          {isCreating || selectedRoleId === null ? (
            <Button onClick={handleCreateRole}>
              <Plus className="w-4 h-4 mr-2" />
              Создать роль
            </Button>
          ) : (
            <Button onClick={() => onOpenChange(false)}>Готово</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
