'use client';

import { Badge } from '@/components/ui/badge';
import { TARGET_AGENT_VERSION } from '@/lib/types';

interface AgentVersionBadgeProps {
  version: string;
  showUpdateStatus?: boolean;
}

export function AgentVersionBadge({
  version,
  showUpdateStatus = false,
}: AgentVersionBadgeProps) {
  // Parse version for comparison
  const [major, minor, patch] = version.split('.').map(Number);
  const [targetMajor, targetMinor, targetPatch] = TARGET_AGENT_VERSION.split('.').map(Number);

  const isOutdated =
    major < targetMajor ||
    (major === targetMajor && minor < targetMinor) ||
    (major === targetMajor && minor === targetMinor && patch < targetPatch);

  if (showUpdateStatus) {
    if (isOutdated) {
      return (
        <Badge variant="secondary" className="bg-yellow-100 text-yellow-800 gap-1">
          <span className="text-xs">⚠</span>
          <span>{version}</span>
        </Badge>
      );
    }
    return (
      <Badge variant="secondary" className="bg-green-100 text-green-800 gap-1">
        <span className="text-xs">✓</span>
        <span>{version}</span>
      </Badge>
    );
  }

  return (
    <span className={isOutdated ? 'text-yellow-700 font-medium' : 'text-gray-700'}>
      {version}
    </span>
  );
}
