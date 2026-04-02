'use client';

import { Employee, TARGET_AGENT_VERSION } from '@/lib/types';
import { AlertTriangle, Check } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface ActionRequiredProps {
  employee: Employee;
}

export function ActionRequired({ employee }: ActionRequiredProps) {
  const { status, invited_at, agents, invite_token } = employee;
  const now = new Date();

  let action = '';
  let type: 'warning' | 'error' | 'success' = 'success';
  let tooltip = '';

  if (status === 'not_invited') {
    action = '⚠ Выдать доступ';
    type = 'warning';
    tooltip = 'Сотруднику не был выдан доступ';
  } else if (status === 'invited') {
    if (invite_token.invite_status === 'expired') {
      action = '⚠ Код истёк';
      type = 'error';
      tooltip = 'Код приглашения истёк, нужно перевыдать';
    } else {
      const daysInvited = Math.floor((now.getTime() - invited_at.getTime()) / 86400000);
      if (daysInvited > 2) {
        action = `⚠ Не установил (${daysInvited} дн)`;
        type = 'warning';
        tooltip = 'Сотрудник не установил агент более 2 дней';
      } else {
        action = '✔ Приглашение отправлено';
        type = 'success';
        tooltip = 'Ожидание установки агента';
      }
    }
  } else if (status === 'active') {
    if (!agents || agents.length === 0) {
      action = '⚠ Требует проверки';
      type = 'error';
      tooltip = 'Статус активен, но нет агентов';
    } else {
      // Check for outdated versions first
      const [targetMajor, targetMinor, targetPatch] = TARGET_AGENT_VERSION.split('.').map(Number);
      const hasOutdated = agents.some((agent) => {
        if (!agent.agent_version) return false;
        const [major, minor, patch] = agent.agent_version.split('.').map(Number);
        return (
          major < targetMajor ||
          (major === targetMajor && minor < targetMinor) ||
          (major === targetMajor && minor === targetMinor && patch < targetPatch)
        );
      });

      if (hasOutdated) {
        action = '⚠ Требует обновления';
        type = 'warning';
        tooltip = `Один или несколько агентов требуют обновления до ${TARGET_AGENT_VERSION}`;
      } else {
        const lastAgent = agents[agents.length - 1];
        if (lastAgent.last_seen_at) {
          const minsOffline = Math.floor((now.getTime() - lastAgent.last_seen_at.getTime()) / 60000);
          if (minsOffline > 30) {
            action = `⚠ Оффлайн ${Math.floor(minsOffline / 60)}h`;
            type = 'warning';
            tooltip = `Агент оффлайн более ${Math.floor(minsOffline / 60)} часов`;
          } else {
            action = '✔ Всё ок';
            type = 'success';
            tooltip = 'Все агенты работают нормально';
          }
        }
      }
    }
  } else if (status === 'inactive') {
    action = '⚠ Требует проверки';
    type = 'error';
    tooltip = 'Последняя активность давно, может потребоваться диагностика';
  }

  const colorClasses = {
    warning: 'text-yellow-600',
    error: 'text-red-600',
    success: 'text-green-600',
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className={`flex items-center gap-2 cursor-help ${colorClasses[type]}`}>
            {type === 'success' ? (
              <Check className="w-4 h-4" />
            ) : (
              <AlertTriangle className="w-4 h-4" />
            )}
            <span className="text-sm font-medium">{action}</span>
          </div>
        </TooltipTrigger>
        <TooltipContent>{tooltip}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
