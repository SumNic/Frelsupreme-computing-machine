import { Employee } from '@/lib/types';

export const EMPLOYEE_ACTION_LABELS = {
  SEND_INVITATIONS: 'Отправить приглашения',
  RESEND_INVITATIONS: 'Отправить заново',
  COPY_CODES: 'Скопировать коды',
} as const;

export interface EmployeeActionsContext {
  filteredEmployees: Employee[];
  selectedRows: Set<string>;
  toast: (config: any) => void;
  onClearSelection: () => void;
}

export function createEmployeeActions(context: EmployeeActionsContext) {
  const { filteredEmployees, selectedRows, toast, onClearSelection } = context;

  return {
    canSendInvitations: () => {
      const selected = filteredEmployees.filter(
        (emp) => selectedRows.has(emp.id) && (emp.status === 'invited' || emp.status === 'active')
      );
      return selected.length > 0;
    },

    canResendInvitations: () => {
      const selected = filteredEmployees.filter(
        (emp) => selectedRows.has(emp.id) && emp.status === 'invited'
      );
      return selected.length > 0;
    },

    canCopyCodes: () => {
      const selected = filteredEmployees.filter(
        (emp) => selectedRows.has(emp.id) && emp.status === 'invited'
      );
      return selected.length > 0;
    },

    sendInvitations: async () => {
      const selectedEmployees = filteredEmployees.filter(
        (emp) => selectedRows.has(emp.id) && (emp.status === 'invited' || emp.status === 'active')
      );

      if (selectedEmployees.length === 0) {
        toast({
          title: 'Нет выбранных сотрудников',
          description: 'Выберите сотрудников для отправки приглашений',
          variant: 'destructive',
        });
        return false;
      }

      // Check for missing emails
      const employeesWithoutEmail = selectedEmployees.filter((emp) => !emp.email);
      if (employeesWithoutEmail.length > 0) {
        toast({
          title: 'Ошибка',
          description: `${employeesWithoutEmail.length} сотруднику не указан email`,
          variant: 'destructive',
        });
        return false;
      }

      try {
        // Simulate sending emails
        await new Promise((resolve) => setTimeout(resolve, 1000));
        toast({
          title: 'Успешно',
          description: `Приглашения отправлены ${selectedEmployees.length} сотрудникам`,
        });
        onClearSelection();
        return true;
      } catch (error) {
        toast({
          title: 'Ошибка',
          description: 'Не удалось отправить приглашения',
          variant: 'destructive',
        });
        return false;
      }
    },

    resendInvitations: () => {
      const selectedEmployees = filteredEmployees.filter(
        (emp) => selectedRows.has(emp.id) && emp.status === 'invited'
      );

      if (selectedEmployees.length === 0) {
        toast({
          title: 'Нет приглашённых сотрудников',
          description: 'Выберите приглашённых сотрудников',
          variant: 'destructive',
        });
        return false;
      }

      toast({
        title: 'Успешно',
        description: `Приглашения отправлены повторно ${selectedEmployees.length} сотрудникам`,
      });
      onClearSelection();
      return true;
    },

    copyCodes: () => {
      const selectedEmployees = filteredEmployees.filter(
        (emp) => selectedRows.has(emp.id) && emp.status === 'invited'
      );

      if (selectedEmployees.length === 0) {
        toast({
          title: 'Нет кодов для копирования',
          description: 'Выберите приглашённых сотрудников',
          variant: 'destructive',
        });
        return false;
      }

      const codes = selectedEmployees
        .map((emp) => `${emp.name} — ${emp.invite_token.code}`)
        .join('\n');

      navigator.clipboard.writeText(codes);
      toast({
        title: 'Коды скопированы',
        description: `${selectedEmployees.length} кодов скопировано в буфер обмена`,
      });
      onClearSelection();
      return true;
    },
  };
}

export type EmployeeActions = ReturnType<typeof createEmployeeActions>;
