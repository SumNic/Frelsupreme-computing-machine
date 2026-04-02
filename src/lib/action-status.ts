import { Employee, TARGET_AGENT_VERSION } from './types';

export type ActionStatusType = 'error' | 'warning' | 'success';

export interface ActionStatus {
  action: string;
  type: ActionStatusType;
  tooltip: string;
  category: 'not_invited' | 'expired' | 'not_installed' | 'outdated' | 'offline' | 'inactive' | 'ok';
}

export function getActionRequired(employee: Employee): ActionStatus {
  const { status, invited_at, agents, invite_token } = employee;
  const now = new Date();

  if (status === 'not_invited') {
    return {
      action: '⚠ Выдать доступ',
      type: 'warning',
      tooltip: 'Сотруднику не был выдан доступ',
      category: 'not_invited',
    };
  } else if (status === 'invited') {
    if (invite_token.invite_status === 'expired') {
      return {
        action: '⚠ Код истёк',
        type: 'error',
        tooltip: 'Код приглашения истёк, нужно перевыдать',
        category: 'expired',
      };
    } else {
      const daysInvited = Math.floor(
        (now.getTime() - new Date(invited_at).getTime()) / 86400000
      );
      if (daysInvited > 2) {
        return {
          action: `⚠ Не установил (${daysInvited} дн)`,
          type: 'warning',
          tooltip: 'Сотрудник не установил агент более 2 дней',
          category: 'not_installed',
        };
      } else {
        return {
          action: '✔ Приглашение отправлено',
          type: 'success',
          tooltip: 'Ожидание установки агента',
          category: 'ok',
        };
      }
    }
  } else if (status === 'active') {
    if (!agents || agents.length === 0) {
      return {
        action: '⚠ Требует проверки',
        type: 'error',
        tooltip: 'Статус активен, но нет агентов',
        category: 'inactive',
      };
    } else {
      const [targetMajor, targetMinor, targetPatch] = TARGET_AGENT_VERSION.split('.')
        .map(Number)
        .slice(0, 3);
      const hasOutdated = agents.some((agent) => {
        if (!agent.agent_version) return false;
        const parts = agent.agent_version.split('.');
        if (parts.length < 3) return false;
        const [major, minor, patch] = parts.map(Number);
        return (
          major < targetMajor ||
          (major === targetMajor && minor < targetMinor) ||
          (major === targetMajor && minor === targetMinor && patch < targetPatch)
        );
      });

      if (hasOutdated) {
        return {
          action: '⚠ Требует обновления',
          type: 'warning',
          tooltip: `Один или несколько агентов требуют обновления до ${TARGET_AGENT_VERSION}`,
          category: 'outdated',
        };
      } else {
        const lastAgent = agents[agents.length - 1];
        if (lastAgent?.last_seen_at) {
          const minsOffline = Math.floor(
            (now.getTime() - new Date(lastAgent.last_seen_at).getTime()) / 60000
          );
          if (minsOffline > 30) {
            return {
              action: `⚠ Оффлайн ${Math.floor(minsOffline / 60)}h`,
              type: 'warning',
              tooltip: `Агент оффлайн более ${Math.floor(minsOffline / 60)} часов`,
              category: 'offline',
            };
          } else {
            return {
              action: '✔ Всё ок',
              type: 'success',
              tooltip: 'Все агенты работают нормально',
              category: 'ok',
            };
          }
        }
      }
    }
  } else if (status === 'inactive') {
    return {
      action: '⚠ Требует проверки',
      type: 'error',
      tooltip: 'Последняя активность давно, может потребоваться диагностика',
      category: 'inactive',
    };
  }

  return {
    action: '',
    type: 'success',
    tooltip: '',
    category: 'ok',
  };
}
