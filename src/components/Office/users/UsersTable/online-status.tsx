'use client';

import { formatTimeAgo, getOnlineStatus } from '@/lib/time-utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface OnlineStatusProps {
  lastSeenAt: Date | null;
  showLabel?: boolean;
}

export function OnlineStatus({ lastSeenAt, showLabel = true }: OnlineStatusProps) {
  const status = getOnlineStatus(lastSeenAt);
  const timeAgo = lastSeenAt ? formatTimeAgo(lastSeenAt) : 'никогда';

  const statusConfig = {
    online: {
      dot: 'bg-green-500',
      label: 'Online',
      tooltipText: 'Онлайн сейчас',
    },
    offline: {
      dot: 'bg-yellow-500',
      label: 'Offline',
      tooltipText: `Был ${timeAgo}`,
    },
    inactive: {
      dot: 'bg-red-500',
      label: 'Inactive',
      tooltipText: `Был ${timeAgo}`,
    },
  };

  const config = statusConfig[status];

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${config.dot} animate-pulse`} />
            {showLabel && <span className="text-sm text-gray-600">{config.label}</span>}
          </div>
        </TooltipTrigger>
        <TooltipContent>{config.tooltipText}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
