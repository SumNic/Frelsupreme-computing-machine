
export type TTeamMember = {
  u_id: string
  u_name: string
  u_email: string
  u_role: string
  joined_at?: string
}

export type TTeamDetails = {
  team_name?: string
  group_invite_code?: string
  nonce?: string
  [key: string]: unknown
}

export type TTeam = {
  c_id: string
  cm_id: string
  c_name: string
  c_state: string
  c_details: TTeamDetails
  admin_id?: string  // опционально, может отсутствовать
  u_id?: string[]    // массив ID пользователей команды (первый элемент - администратор)
  created_at?: string
  members?: TTeamMember[]
}

export type TCreateTeamRequest = {
  name: string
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
  subscription: import('./user.types').TSubscription | null
}