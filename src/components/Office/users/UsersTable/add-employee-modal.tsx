'use client';

import { useState } from 'react';
import { GFPSApiService } from '@/shared/api/gfps.servise';
import Servise from '@/shared/api/ibronevik.service';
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
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedRoleId, setSelectedRoleId] = useState<string>(
    roles.length > 0 ? roles[0].r_id : ''
  );
  const [errors, setErrors] = useState<{ firstName?: string; lastName?: string; email?: string }>({});
  const [isLoading, setIsLoading] = useState(false);

  const currentTeam = useTeamStore(state => state.currentTeam)

  const validateForm = () => {
    const newErrors: { firstName?: string; lastName?: string; email?: string } = {};

    if (!firstName.trim()) {
      newErrors.firstName = 'Имя обязательно';
    }

    if (!lastName.trim()) {
      newErrors.lastName = 'Фамилия обязательна';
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
        const selectedRole = selectedRoleId ? roles.find(r => r.r_id === selectedRoleId) : roles[0];
        if (!currentTeam?.c_id) {
          throw new Error('Не выбрана команда');
        }
        const response = await GFPSApiService.createManagerInvitations({
          team_id: String(currentTeam.c_id),
          invitations: [
            {
              email,
              role_id: selectedRole ? String(selectedRole.r_id) : undefined,
              firstName: firstName.trim(),
              lastName: lastName.trim(),
            },
          ],
        });

        const invitation = response.data?.data?.invitations?.[0];

        onAdd(String(invitation?.id ?? crypto.randomUUID()), `${firstName} ${lastName}`, email, selectedRoleId);
        setFirstName('');
        setLastName('');
        setEmail('');
        setSelectedRoleId(roles.length > 0 ? roles[0].r_id : '');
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
      setFirstName('');
      setLastName('');
      setEmail('');
      setSelectedRoleId(roles.length > 0 ? roles[0].r_id : '');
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
            <Label htmlFor="first-name">Имя</Label>
            <Input
              id="first-name"
              placeholder="Например: Иван"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className={errors.firstName ? 'border-red-500' : ''}
            />
            {errors.firstName && (
              <p className="text-sm text-red-500">{errors.firstName}</p>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="last-name">Фамилия</Label>
            <Input
              id="last-name"
              placeholder="Например: Иванов"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className={errors.lastName ? 'border-red-500' : ''}
            />
            {errors.lastName && (
              <p className="text-sm text-red-500">{errors.lastName}</p>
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
                    <SelectItem key={role.r_id} value={role.r_id}>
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
