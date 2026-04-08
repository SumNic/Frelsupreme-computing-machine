export type TWorker = {
  id: number
}
export type TWorkerDocument = {
  id: number
  username?: string
  firstName?: string
  lastName?: string
  middleName?: string
  uuid: string
  created: string
  email?: string
  role_id?: string
  team?: string[]
  client_version?: string
}

export type TBucket = {
  hash: string
  type: string
  id?: string
}
export type TBucketDocument = {
  id: string
  client: string
  hostname: string
  type: string
  data: {}
  created: string
}

export type TEvent = {
  id: number
  app: string
  title: string
  duration: number
}
export type TEventDocument = {
  id: number
  duration: number
  timestamp: string
  data: {
    app?: string
    title: string
    status?: string
    url?: string
  }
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
    users?: TWorkerDocument[]
    user?: TWorkerDocument
  }
}

export type TInvitationStatus = 'pending' | 'claimed' | 'superseded' | 'revoked'

export type TInvitation = {
  id: number
  token: string | null
  team_id: string | null
  email: string
  role_id: string | null
  firstName: string | null
  lastName: string | null
  middleName: string | null
  data?: {
    is_sent: string
  } | null
  status: TInvitationStatus
  installed: boolean
  installed_at: string | null
  superseded_at: string | null
  revoked_at: string | null
  user_id: string | null
  user: TWorkerDocument | null
  created: string
}

export type TGetManagerInvitationsRequest = {
  token?: string
  u_hash?: string
  team_id?: string
}

export type TCreateManagerInvitationItem = {
  email: string
  role_id?: string
  firstName?: string
  lastName?: string
  middleName?: string
}

export type TCreateManagerInvitationsRequest = {
  token?: string
  u_hash?: string
  team_id?: string
  invitations: TCreateManagerInvitationItem[]
}

export type DataForInvitation = {
  data: {
    is_sent: string
  }
}

export type TUpdateManagerInvitationsRequest = {
  token?: string
  u_hash?: string
  payload: Record<string, DataForInvitation>
}

export type TManagerInvitationsResponse = {
  status?: string
  message?: string
  data?: {
    invitations: TInvitation[]
  }
}

export type TUpdateUserRequest = {
  u_id: number
  team_id: string
  data: Partial<TWorkerDocument>
}

export type TUpdateUserResponse = {
  status?: string
  data: {
    user?: TWorkerDocument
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
