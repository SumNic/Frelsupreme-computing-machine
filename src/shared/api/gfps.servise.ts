import axios, { AxiosResponse } from 'axios'

import {
  TGetManagerBucketsEventsRequest,
  TGetManagerBucketsEventsResponse,
  TgetManagerBucketsRequest,
  TGetManagerBucketsResponse,
  TGetManagerWorkersRequest,
  TGetManagerWorkersResponse,
  TGetManagerInvitationsRequest,
  TCreateManagerInvitationsRequest,
  TManagerInvitationsResponse,
  TUpdateUserRequest,
  TUpdateUserResponse,
  TDeleteUserRequest,
  TDeleteUserResponse,
  TUpdateManagerInvitationsRequest,
} from '../types/gfps.types'

const API_URL = '/api'

const $api = axios.create({
  baseURL: API_URL,
  withCredentials: false,
  headers: {
    'Content-Type': 'application/json',
  },
})

export type TError = {
  message: string
  errors: Record<string, string[]>
  status: number
}

const checkError = <T>(res: AxiosResponse<T>): AxiosResponse<T> => {
  const data = res.data as any
  if (data?.status === 'error') {
    // Создаем структурированную ошибку
    const error: any = {
      status: 'error',
      code: data?.code || res.status.toString(),
      message: data?.message || 'Unknown error',
      data: data?.data || [],
    }
    throw error
  }
  return res
}

/** Токены и u_id для GFPS (бэкенд может проверять членство по u_id) */
function getAuthPayload() {
  if (typeof localStorage === 'undefined') return { token: null, u_hash: null, u_id: null }
  return {
    token: localStorage.getItem('token'),
    u_hash: localStorage.getItem('u_hash'),
    u_id: localStorage.getItem('u_id'),
  }
}

class ApiService {
  /**
   * PUT /1/manager/users/{u_id} - Обновление сотрудника
   */
  async updateUser({ u_id, team_id, data }: TUpdateUserRequest) {
    const auth = getAuthPayload()
    return checkError(
      await $api.put<TUpdateUserResponse>(`/manager/users/${u_id}`, {
        token: auth.token,
        u_hash: auth.u_hash,
        team_id,
        ...data,
      })
    )
  }

  /**
   * DELETE /1/manager/users/{u_id} - Удаление сотрудника
   */
  async deleteUser({ u_id, token, u_hash }: TDeleteUserRequest) {
    const auth = getAuthPayload()
    return checkError(
      await $api.delete<TDeleteUserResponse>(`/manager/users/${u_id}`, {
        data: {
          token,
          u_hash,
        },
      })
    )
  }

  /**
   * GET /1/manager/workers - Получение списка сотрудников
   */
  async getManagerWorkers({ team_id }: TGetManagerWorkersRequest) {
    const auth = getAuthPayload()
    return checkError(
      await $api.post<TGetManagerWorkersResponse>('/manager/workers', {
        token: auth.token,
        u_hash: auth.u_hash,
        team_id,
      })
    )
  }

  /**
   * POST /api/1/manager/invitations - Получение списка инвайтов
   */
  async getManagerInvitations({ team_id }: TGetManagerInvitationsRequest) {
    const auth = getAuthPayload()
    return checkError(
      await $api.post<TManagerInvitationsResponse>('/manager/invitations', {
        token: auth.token,
        u_hash: auth.u_hash,
        ...(team_id ? { team_id } : {}),
      })
    )
  }

  /**
   * POST /api/1/manager/invitations - Создание инвайтов (также используется для создания сотрудников)
   */
  async createManagerInvitations({ team_id, invitations, token, u_hash }: TCreateManagerInvitationsRequest) {
    const auth = getAuthPayload()
    return checkError(
      await $api.post<TManagerInvitationsResponse>('/manager/invitations', {
        token: token ?? auth.token,
        u_hash: u_hash ?? auth.u_hash,
        ...(team_id ? { team_id } : {}),
        invitations,
      })
    )
  }

  /**
   * PUT /api/1/manager/invitations - Редактирование инвайта
   */
  async updateManagerInvitations({ payload, token, u_hash }: TUpdateManagerInvitationsRequest) {
    const auth = getAuthPayload()
    return checkError(
      await $api.put<TManagerInvitationsResponse>('/manager/invitations', {
        ...payload,
        token: token ?? auth.token,
        u_hash: u_hash ?? auth.u_hash,
      })
    )
  }

  async getManagerBuckets({ users, team_id }: TgetManagerBucketsRequest) {
    const auth = getAuthPayload()
    return checkError(
      await $api.post<TGetManagerBucketsResponse>('/manager/buckets', {
        token: auth.token,
        u_hash: auth.u_hash,
        data: JSON.stringify({
          users,
          team_id,
        }),
      })
    )
  }

  async getManagerBucketsEvents({ buckets, start, end, limit }: TGetManagerBucketsEventsRequest) {
    const auth = getAuthPayload()
    return checkError(
      await $api.post<TGetManagerBucketsEventsResponse>('/manager/events', {
        token: auth.token,
        u_hash: auth.u_hash,
        ...(auth.u_id ? { u_id: auth.u_id } : {}),
        data: JSON.stringify({
          buckets,
          start,
          end,
          limit,
        }),
      })
    )
  }
}

const GFPSApiService = new ApiService()

export { GFPSApiService }
