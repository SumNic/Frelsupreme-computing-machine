'use client';

import { Users } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  onAddEmployee: () => void;
}

export function EmptyState({ onAddEmployee }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6">
      <Users className="w-16 h-16 text-gray-300 mb-4" />
      <h3 className="text-xl font-semibold text-foreground mb-2">
        Нет добавленных сотрудников
      </h3>
      <p className="text-gray-600 mb-6 text-center max-w-sm">
        Начните с добавления первого сотрудника, чтобы развернуть на его компьютере агент.
      </p>
      <div className="flex gap-3">
        <Button onClick={onAddEmployee} className="gap-2">
          Добавить сотрудника
        </Button>
        <Button variant="outline">
          Импорт CSV
        </Button>
      </div>
    </div>
  );
}
