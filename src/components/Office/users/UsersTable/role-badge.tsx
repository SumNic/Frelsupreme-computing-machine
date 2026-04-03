import { Badge } from '@/components/ui/badge';
import { TRole } from '@/shared/api/ibronevik.service';

interface RoleBadgeProps {
  role: TRole;
}

export function RoleBadge({ role }: RoleBadgeProps) {
  const roleColors: Record<number, string> = {
    1: 'bg-blue-100 text-blue-800', // Разработчик
    2: 'bg-green-100 text-green-800', // Бухгалтер
    3: 'bg-purple-100 text-purple-800', // Менеджер
    4: 'bg-gray-100 text-gray-800', // Пользователь
  };

  return (
    <Badge className={roleColors[+role?.r_id] || 'bg-gray-100 text-gray-800'}>
      {role?.r_name}
    </Badge>
  );
}
