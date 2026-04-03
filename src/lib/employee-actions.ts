import { Employee } from '@/lib/types';
import { showAlert } from '@/shared/utils';

export const EMPLOYEE_ACTION_LABELS = {
  SEND_INVITATIONS: 'Отправить приглашения',
  RESEND_INVITATIONS: 'Отправить заново',
  COPY_CODES: 'Скопировать коды',
} as const;

export interface EmployeeActionsContext {
  filteredEmployees: Employee[];
  selectedRows: Set<string>;
  onClearSelection: () => void;
}

export function createEmployeeActions(context: EmployeeActionsContext) {
  const { filteredEmployees, selectedRows, onClearSelection } = context;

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
        showAlert({ text: ['Выберите сотрудников для отправки приглашений'],
          
        }, 2000);
        return false;
      }

      // Check for missing emails
      const employeesWithoutEmail = selectedEmployees.filter((emp) => !emp.email);
      if (employeesWithoutEmail.length > 0) {
        showAlert({ text: [`${employeesWithoutEmail.length} сотруднику не указан email`] }, 2000);
        return false;
      }

      try {
        // Simulate sending emails
        await new Promise((resolve) => setTimeout(resolve, 1000));
        showAlert({ text: [`Приглашения отправлены ${selectedEmployees.length} сотрудникам`] }, 2000);
        onClearSelection();
        return true;
      } catch (error) {
        showAlert({ text: ['Не удалось отправить приглашения'] }, 2000);
        return false;
      }
    },

    resendInvitations: () => {
      const selectedEmployees = filteredEmployees.filter(
        (emp) => selectedRows.has(emp.id) && emp.status === 'invited'
      );

      if (selectedEmployees.length === 0) {
        showAlert({ text: ['Выберите приглашённых сотрудников'] }, 2000);
        return false;
      }

      showAlert({ text: [`Приглашения отправлены повторно ${selectedEmployees.length} сотрудникам`] }, 2000);
      onClearSelection();
      return true;
    },

    copyCodes: () => {
      const selectedEmployees = filteredEmployees.filter(
        (emp) => selectedRows.has(emp.id) && emp.status === 'invited'
      );

      if (selectedEmployees.length === 0) {
        showAlert({ text: ['Выберите приглашённых сотрудников'] }, 2000);
        return false;
      }

      const codes = selectedEmployees
        .map((emp) => `${emp.name} — ${emp.invite_token.code}`)
        .join('\n');

      navigator.clipboard.writeText(codes);
      showAlert({ text: [`${selectedEmployees.length} кодов скопировано в буфер обмена`] }, 2000);
      onClearSelection();
      return true;
    },
  };
}

export type EmployeeActions = ReturnType<typeof createEmployeeActions>;
