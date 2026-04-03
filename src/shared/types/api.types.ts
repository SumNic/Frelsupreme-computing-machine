import { TBucketDocument, TEventDocument, TWorkerDocument } from './gfps.types'
import { TUser } from './user.types'

export type TRegisterRequest = FormData
export type TRegisterResponse = {
  u_id: number
  'email status': boolean
  token?: string
  u_hash?: string
}

export type TLoginRequest = FormData
export type TLoginResponse = {
  auth_hash: string
  auth_user: TUser
}

export type TRemindRequest = FormData
export type TRemindResponse = {
  code: string
  status: string
}

export type TTokenResponse = {
  code: string
  status: string
  data: {
    token: string
    u_hash: string
  }
  auth_user: {
    u_id: string
    u_name: string
    u_family: string
    u_middle: string
    u_email: string
    u_phone: string
    u_role: string
    u_check_state: string | null
    u_ban: {
      auth: number
      order: number
      blog_topic: number
      blog_post: number
    }
    u_active: string
    u_photo: string
    u_birthday: string | null
    u_lang: string | null
    u_currency: string | null
    u_gps_software: string | null
  }
}

export type TGetUserRequest = {
  token: string
  u_hash: string
}
export type TGetUserResponse = {
  auth_user?: TUser
  user?: {
    [u_id: string]: TUser
  }
  data?: {
    user?: {
      [u_id: string]: TUser
    }
  }
}

export type TEditUserRequest = Partial<TUser> & {
  token: string
  u_hash: string
}
export type TEditUserResponse = {
  status?: string
  message?: string | string[]
  data?: any
}

// Типы для /0/user (GFPS API)
export type TGetUsersRequest = {
  token?: string
  u_hash?: string
  u_id?: string
}
export type TGetUsersResponse = {
  status?: string
  data?: {
    users?: TUser[]
    user?: TUser
  }
}

export type TCreateUserRequest = {
  uuid?: string
  username: string
  team?: string
  data: {
    email: string
    role: string
  }
}
export type TCreateUserResponse = {
  status?: string
  message?: string
  data?: {
    u_id: string
    user?: TUser
  }
}

export type TUpdateUserRequest = {
  uuid: string
  username?: string
  data: {
    email?: string
    role?: string
  }
}
export type TUpdateUserResponse = {
  status?: string
  message?: string
  data?: {
    user?: TUser
  }
}

export type TDeleteUserRequest = {
  u_id: string
  token: string
  u_hash: string
}
export type TDeleteUserResponse = {
  status?: string
  message?: string
}

export type TGetUserSubscriptionResponse = {
  data: {
    subscription: any[]
  }
}

export type TCreateSubscriptionRequest = {
  tariff: string
  start_date?: string
  end_date?: string
  auto_renew?: '0' | '1'
}
export type TCreateSubscriptionResponse = {
  data: {
    subs_id: string
  }
}

export type TEditSubscriptionRequest = {
  subs_id: string
  tariff?: string
  start_date?: string
  end_date?: string
  auto_renew?: '0' | '1'
}

export type TEditSubscriptionResponse = {
  data?: any
}

export type TDeleteSubscriptionResponse = {
  data?: any
}

export type TCreatePaymentRequest = {
  subs_id: string
  sum: string
  currency?: string
  payment_service?: string
  payment_way?: number
  appUrl?: string
}
export type TCreatePaymentResponse = {
  confirmation_url: string
  p_id: number
}

export type TPayment = {
  p_id: string | number
  payment_status: string | number
  subs_id?: string
  sum: string
  currency: string
}

export type TGetPaymentResponse = {
  data: {
    payment: TPayment[]
  }
}

export type TGetManagerWorkersRequest = {
  team_id: number
}
export type TGetManagerWorkersResponse = {
  data: {
    workers: TWorkerDocument[]
  }
}

export type TgetManagerBucketsRequest = {
  users: number[]
  team_id: number
}
export type TGetManagerBucketsResponse = {
  data: {
    buckets: Record<
      number,
      {
        [hash: string]: TBucketDocument
      }
    >
  }
}

export type TGetManagerBucketsEventsRequest = {
  buckets: string[]
  limit?: number
  start?: Date
  end?: Date
}
export type TGetManagerBucketsEventsResponse = {
  data: {
    events: {
      [hash: string]: TEventDocument[]
    }
  }
}
