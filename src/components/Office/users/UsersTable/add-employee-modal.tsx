'use client';

import { useState } from 'react';
import { GFPSApiService } from '@/shared/api/gfps.servise';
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
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TRole } from '@/shared/api/ibronevik.service';
import { useTeamStore } from '@/shared/store/team.store';

interface AddEmployeeModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (uuid: string, name: string, email: string, roleId?: string) => void;
  roles?: TRole[];
}

export function AddEmployeeModal({
  open,
  onOpenChange,
  onAdd,
  roles = [],
}: AddEmployeeModalProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    roles.length > 0 ? roles[0].r_id.toString() : ''
  );
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [isLoading, setIsLoading] = useState(false);

  const currentTeam = useTeamStore(state => state.currentTeam)

  const validateForm = () => {
    const newErrors: { name?: string; email?: string } = {};

    if (!name.trim()) {
      newErrors.name = 'Имя обязательно';
    }

    if (!email.trim()) {
      newErrors.email = 'Email обязателен';
    } else if (!email.includes('@')) {
      newErrors.email = 'Введите корректный email';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (validateForm()) {
      setIsLoading(true);
      try {
        const selectedRole = selectedRoleId ? roles.find(r => r.r_id.toString() === selectedRoleId) : roles[0];
        const generatedUuid = crypto.randomUUID();
        const response = await GFPSApiService.createUser({
          uuid: generatedUuid,
          username: name,
          team: currentTeam?.c_id ? currentTeam.c_id : undefined,
          data: {
            email,
            role: selectedRole?.r_name || '',
          },
        });
        // Используем uuid из ответа сервера, если есть, иначе сгенерированный
        const userUuid = (response.data as any)?.u_id || generatedUuid;
        onAdd(userUuid, name, email, selectedRoleId);
        setName('');
        setEmail('');
        setSelectedRoleId(roles.length > 0 ? roles[0].r_id.toString() : '');
        setErrors({});
      } catch (error) {
        console.error('Failed to create user:', error);
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      setName('');
      setEmail('');
      setSelectedRoleId(roles.length > 0 ? roles[0].r_id.toString() : '');
      setErrors({});
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-106.25 max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Добавить сотрудника</DialogTitle>
          <DialogDescription>Добавьте нового сотрудника и выберите его роль</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-4 overflow-y-auto flex-1">
          <div className="grid gap-2">
            <Label htmlFor="name">Полное имя</Label>
            <Input
              id="name"
              placeholder="Например: Иван Иванов"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={errors.name ? 'border-red-500' : ''}
            />
            {errors.name && (
              <p className="text-sm text-red-500">{errors.name}</p>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="ivan@company.ru"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={errors.email ? 'border-red-500' : ''}
            />
            {errors.email && (
              <p className="text-sm text-red-500">{errors.email}</p>
            )}
          </div>

          {roles.length > 0 && (
            <div className="grid gap-2">
              <Label htmlFor="role">Роль</Label>
              <Select value={selectedRoleId} onValueChange={setSelectedRoleId}>
                <SelectTrigger id="role" className="w-full">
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
            onClick={() => handleOpenChange(false)}
            disabled={isLoading}
          >
            Отмена
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading}>
            {isLoading ? 'Добавление...' : 'Добавить'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
