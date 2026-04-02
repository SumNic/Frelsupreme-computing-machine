// Типы для Admin Dashboard

import { TRole } from "@/shared/api/ibronevik.service";

export type Status = 'not_invited' | 'invited' | 'active' | 'inactive';
export type InstallationState = 'not_installed' | 'installed';
export type InviteStatus = 'new' | 'used' | 'expired';
export type LastAction = 'invited' | 'installed' | 'seen' | 'reinstalled' | 'token_reissued';
export type ModuleKey = 'activity' | 'git' | 'checklist' | 'notifications' | 'reports';

// Target agent version for all employees (default)
export const TARGET_AGENT_VERSION = '1.2.0';

export interface Role {
  id: string;
  name: string;
  description?: string;
  modules: ModuleConfig;
  created_at?: Date;
}

export interface ModuleConfig {
  activity: boolean;
  git: boolean;
  checklist: boolean;
  notifications: boolean;
  reports: boolean;
}

export interface Agent {
  agent_id: string;
  hostname: string;
  custom_name?: string; // пользовательское имя устройства
  agent_version: string; // семантическая версия: "1.2.0"
  first_seen_at: Date;
  last_seen_at: Date;
  installation_state: InstallationState;
  is_online: boolean; // computed: last_seen_at < 5 минут назад
}

export interface InviteToken {
  code: string; // формат: "ABC-123"
  invite_status: InviteStatus;
  used_by_agent_id?: string; // uuid агента, который использовал токен
  created_at: Date;
}

export interface Employee {
  uuid: string;
  id: string;
  name: string;
  email: string;
  status: Status;
  last_action: LastAction;
  agents: Agent[];
  invite_token: InviteToken;
  invited_at: Date;
  installed_at?: Date; // дата первой регистрации агента
  role: Role; // роль сотрудника (определяет дефолтные модули)
}
