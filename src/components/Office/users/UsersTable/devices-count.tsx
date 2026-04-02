'use client';

import { Agent, TARGET_AGENT_VERSION } from '@/lib/types';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface DevicesCountProps {
  agents: Agent[];
}

export function DevicesCount({ agents }: DevicesCountProps) {
  if (agents.length === 0) {
    return <span className="text-gray-500">—</span>;
  }

  // Check if any agents are outdated
  const hasOutdated = agents.some((agent) => {
    const [major, minor, patch] = agent.agent_version.split('.').map(Number);
    const [targetMajor, targetMinor, targetPatch] = TARGET_AGENT_VERSION.split('.').map(Number);
    return (
      major < targetMajor ||
      (major === targetMajor && minor < targetMinor) ||
      (major === targetMajor && minor === targetMinor && patch < targetPatch)
    );
  });

  if (agents.length === 1) {
    const agent = agents[0];
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <span className="cursor-help text-sm">
              {agent.hostname.length > 15
                ? agent.hostname.substring(0, 12) + '…'
                : agent.hostname}{' '}
              ({agent.agent_version})
            </span>
          </TooltipTrigger>
          <TooltipContent>
            <div className="text-sm">
              <div>{agent.hostname} — {agent.agent_version}</div>
              {hasOutdated && <div className="text-yellow-400">⚠ устарел</div>}
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  // Multiple devices
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span className="cursor-help text-sm flex items-center gap-1">
            {agents.length} устройств
            {hasOutdated && <span className="text-yellow-600">⚠</span>}
          </span>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-sm space-y-1">
            {agents.map((agent) => {
              const [major, minor, patch] = agent.agent_version.split('.').map(Number);
              const [targetMajor, targetMinor, targetPatch] = TARGET_AGENT_VERSION.split('.').map(Number);
              const isOutdated =
                major < targetMajor ||
                (major === targetMajor && minor < targetMinor) ||
                (major === targetMajor && minor === targetMinor && patch < targetPatch);

              return (
                <div key={agent.agent_id}>
                  {agent.hostname} — {agent.agent_version}
                  {isOutdated && <span className="text-yellow-400"> ⚠ устарел</span>}
                </div>
              );
            })}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
