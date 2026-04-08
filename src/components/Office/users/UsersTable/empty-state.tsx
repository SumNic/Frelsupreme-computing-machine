'use client';

import { Users } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  onAddEmployee: () => void;
  onImportCsv: () => void;
}

export function EmptyState({ onAddEmployee, onImportCsv }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6">
      <Users className="w-16 h-16 text-gray-300 mb-4" />
      <h3 className="text-xl font-semibold text-foreground mb-2">
        Нет добавленных сотрудников
      </h3>
      <p className="text-gray-600 mb-6 text-center max-w-sm">
        Начните с добавления первого сотрудника, чтобы развернуть на его компьютере агент.
      </p>
      <div className="flex w-full max-w-sm flex-col gap-3 sm:flex-row sm:justify-center">
        <Button onClick={onAddEmployee} className="gap-2 w-full sm:w-auto">
          Добавить сотрудника
        </Button>
        <Button variant="outline" onClick={onImportCsv} className="w-full sm:w-auto">
          Импорт CSV
        </Button>
      </div>
    </div>
  );
}
