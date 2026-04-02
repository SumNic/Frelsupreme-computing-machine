'use client';

import { Badge } from '@/components/ui/badge';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface InviteStatusBadgeProps {
  status: 'new' | 'used' | 'expired';
  usedByAgentId?: string;
}

export function InviteStatusBadge({ status, usedByAgentId }: InviteStatusBadgeProps) {
  const statusConfig = {
    new: {
      label: 'Новый',
      variant: 'secondary' as const,
      tooltip: 'Код приглашения создан, не использован',
    },
    used: {
      label: 'Использован',
      variant: 'default' as const,
      tooltip: usedByAgentId
        ? `Использован агентом: ${usedByAgentId.substring(0, 8)}...`
        : 'Код приглашения уже использован',
    },
    expired: {
      label: 'Истёк',
      variant: 'destructive' as const,
      tooltip: 'Код приглашения истёк (7+ дней), требуется перевыдача',
    },
  };

  const config = statusConfig[status];

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant={config.variant}>{config.label}</Badge>
        </TooltipTrigger>
        <TooltipContent>{config.tooltip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
