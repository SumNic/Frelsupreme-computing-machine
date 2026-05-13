'use client';

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

interface FilterSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedStatus: string;
  onStatusChange: (status: string) => void;
  selectedActionStatus: string;
  onActionStatusChange: (status: string) => void;
}

export function FilterSheet({
  open,
  onOpenChange,
  selectedStatus,
  onStatusChange,
  selectedActionStatus,
  onActionStatusChange,
}: FilterSheetProps) {
  const statuses = [
    { value: 'all', label: 'Все' },
    { value: 'not_invited', label: 'Не приглашены' },
    { value: 'invited', label: 'Приглашены' },
    { value: 'active', label: 'Активны' },
    { value: 'inactive', label: 'Неактивны' },
  ];

  const actionStatuses = [
    { value: 'all', label: 'Все статусы' },
    { value: 'not_invited', label: 'Требует выдачи доступа' },
    { value: 'expired', label: 'Код приглашения истёк' },
    { value: 'not_installed', label: 'Не установлен' },
    { value: 'outdated', label: 'Требует обновления' },
    { value: 'offline', label: 'Оффлайн' },
    { value: 'inactive', label: 'Неактивен' },
    { value: 'ok', label: 'Всё ок' },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-lg max-h-[70vh] flex flex-col">
        <SheetHeader>
          <SheetTitle>Фильтры</SheetTitle>
          <SheetDescription>Выберите фильтры для сортировки сотрудников</SheetDescription>
        </SheetHeader>

        <div className="space-y-6 py-4 overflow-y-auto flex-1">
          {/* Status Filter */}
          <div>
            <h3 className="font-semibold text-sm mb-3">По статусу сотрудника</h3>
            <div className="space-y-3">
              {statuses.map((status) => (
                <div key={status.value} className="flex items-center space-x-3">
                  <Checkbox
                    id={`status-${status.value}`}
                    checked={selectedStatus === status.value}
                    onCheckedChange={() => onStatusChange(status.value)}
                  />
                  <Label htmlFor={`status-${status.value}`} className="cursor-pointer">
                    {status.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {/* Action Status Filter */}
          <div>
            <h3 className="font-semibold text-sm mb-3">По требуемым действиям</h3>
            <div className="space-y-3">
              {actionStatuses.map((status) => (
                <div key={status.value} className="flex items-center space-x-3">
                  <Checkbox
                    id={`action-${status.value}`}
                    checked={selectedActionStatus === status.value}
                    onCheckedChange={() => onActionStatusChange(status.value)}
                  />
                  <Label htmlFor={`action-${status.value}`} className="cursor-pointer">
                    {status.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-white border-t pt-4 -mx-6 px-6 py-4">
          <Button
            onClick={() => onOpenChange(false)}
            className="w-full"
          >
            Применить
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
