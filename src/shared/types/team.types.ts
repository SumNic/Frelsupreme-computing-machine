export type TTeamMember = {
  u_id: string
  u_name: string
  u_email: string
  u_role: string
  joined_at?: string
}

/**
 * Структура кода приглашения в car.json.codes
 */
export type TInviteCodeData = {
  u_id?: number // опционально - для конкретного юзера
  e_time?: number // опционально - время истечения (unix timestamp)
  count?: {
    max?: number // опционально - макс использований
    cur?: number // текущее количество использований
  }
}

/**
 * Коды приглашения хранятся в car.json.codes
 */
export type TInviteCodes = {
  [code: string]: TInviteCodeData
}

export type TTeamDetails = {
  team_name?: string
  group_invite_code?: string
  codes?: TInviteCodes // Новая система кодов
  nonce?: string
  [key: string]: unknown
}

export type TTeam = {
  c_id: string
  cm_id: string
  c_name: string
  c_state: string
  c_details: TTeamDetails
  admin_id?: string // опционально, может отсутствовать
  u_id?: string[] // массив ID пользователей команды (первый элемент - администратор)
  members?: TTeamMember[]
  registration_plate?: string // уникальный код команды (формат: TEAM-XXXXX)
}

export type TCreateTeamRequest = {
  name: string
  description?: string
  allowInviteCodes?: boolean
}

export type TCreateTeamResponse = {
  data: {
    created_car?: {
      c_id: string | number
      cm_id?: string | number
    }
    c_id?: string | number
    cm_id?: string | number
  }
}

export type TGetTeamResponse = {
  data: {
    car: TTeam
  }
}

export type TGetUserTeamsResponse = {
  data: {
    car: Record<string, TTeam> | TTeam[]
  }
}

export type TJoinTeamRequest = {
  invite_code: string
}

export type TJoinTeamResponse = {
  data: {
    c_id: string
    success: boolean
  }
}

export type TGenerateInviteCodeResponse = {
  data: {
    invite_code: string
  }
}

/**
 * Статус подписки команды
 * Подписка хранится в подписке администратора команды
 */
export type TTeamSubscriptionStatus = {
  isActive: boolean
  daysLeft: number
  isAdmin: boolean
  subscription: TSubscription | null
}

/**
 * Запрос на генерацию кода приглашения
 */
export type TGenerateCarInviteCodeRequest = {
  c_id: string
  code?: string // опционально - конкретный код, если не указан - генерируется
  u_id?: number // опционально - для конкретного юзера
  e_time?: number // опционально - время истечения
  max_uses?: number // опционально - макс использований
}

/**
 * Ответ на генерацию кода приглашения
 */
export type TGenerateCarInviteCodeResponse = {
  code: string
  status: string
  data: {
    code: string // сгенерированный код
    c_id: string
  }
}

/**
 * Запрос на присоединение по коду через шаблон
 */
export type TJoinByCarCodeRequest = {
  c_id: string
  code: string
}

/**
 * Ответ на присоединение по коду
 */
export type TJoinByCarCodeResponse = {
  code: string
  status: string
  data?: {
    affected_rows?: number
    success?: boolean
  }
}

/**
 * Ответ API GET/POST участников машины (car/{c_id}/members)
 */
export type TGetTeamMembersResponse = {
  data?: {
    members?: TTeamMember[]
    [key: string]: unknown
  }
  members?: TTeamMember[]
  [key: string]: unknown
}

export enum SubscriptionStatus {
  Active = '1',
  Canceled = '2',
  Expired = '3',
  Trial = '4',
}

export type TSubscription = {
  u_id: string
  auto_renew: string
  cancellation_date: string
  end_date: string
  p_id: string | null
  paid: boolean
  start_date: string
  subs_id: string
  subs_status: SubscriptionStatus | null
  tariff: string
}
