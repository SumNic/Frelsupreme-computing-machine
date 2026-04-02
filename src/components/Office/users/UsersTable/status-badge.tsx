import { Badge } from '@/components/ui/badge';
import { Status } from '@/lib/types';

type UserStatus = 'online' | 'idle' | 'offline';

interface StatusBadgeProps {
  status: Status | UserStatus;
  isOnline?: boolean;
}

export function StatusBadge({ status, isOnline }: StatusBadgeProps) {
  const getStatusStyles = (status: Status | UserStatus) => {
    // Для статусов пользователя (online, idle, offline)
    if (status === 'online') {
      return {
        variant: 'secondary' as const,
        label: 'Онлайн',
        color: 'bg-green-100 text-green-800',
      };
    }
    if (status === 'idle') {
      return {
        variant: 'secondary' as const,
        label: 'Неактивен',
        color: 'bg-yellow-100 text-yellow-800',
      };
    }
    if (status === 'offline') {
      return {
        variant: 'secondary' as const,
        label: 'Офлайн',
        color: 'bg-gray-200 text-gray-800',
      };
    }
    
    // Для статусов сотрудника (not_invited, invited, active, inactive)
    switch (status) {
      case 'not_invited':
        return {
          variant: 'secondary' as const,
          label: 'Не приглашён',
          color: 'bg-gray-200 text-gray-800',
        };
      case 'invited':
        return {
          variant: 'secondary' as const,
          label: 'Приглашение отправлено',
          color: 'bg-yellow-100 text-yellow-800',
        };
      case 'active':
        return {
          variant: 'secondary' as const,
          label: 'Активен',
          color: 'bg-green-100 text-green-800',
        };
      case 'inactive':
        return {
          variant: 'secondary' as const,
          label: 'Неактивен',
          color: 'bg-red-100 text-red-800',
        };
      default:
        return {
          variant: 'secondary' as const,
          label: status,
          color: 'bg-gray-200 text-gray-800',
        };
    }
  };

  const styles = getStatusStyles(status);

  return (
    <div className="flex items-center gap-2">
      {isOnline !== undefined && (
        <div
          className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-300'}`}
          title={isOnline ? 'Онлайн сейчас' : 'Офлайн'}
        />
      )}
      <Badge className={styles.color}>{styles.label}</Badge>
    </div>
  );
}
