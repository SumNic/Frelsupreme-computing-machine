import axios, { AxiosResponse, AxiosError } from 'axios'
import {
  TGetManagerBucketsEventsRequest,
  TGetManagerBucketsEventsResponse,
  TgetManagerBucketsRequest,
  TGetManagerBucketsResponse,
  TGetManagerWorkersRequest,
  TGetManagerWorkersResponse,
  TGetUsersRequest,
  TGetUsersResponse,
  TCreateUserRequest,
  TCreateUserResponse,
  TUpdateUserRequest,
  TUpdateUserResponse,
  TDeleteUserRequest,
  TDeleteUserResponse,
} from '../types/api.types'

export type TRole = {
  id: string
  name: string
  description?: string
  data?: unknown[]
}

export type TCreateRoleRequest = {
  name: string
  description?: string
  data?: unknown[]
}

export type TUpdateRoleRequest = {
  id: string
  name?: string
  description?: string
  data?: unknown[]
}

export type TDeleteRoleRequest = {
  id: string
}

export type TCreateRoleResponse = {
  status: 'success' | 'error'
  data?: {
    t_id: string
    affected_fields?: string[]
    forbidden_fields?: string[]
  }
  message?: string
}

export type TGetRoleResponse = {
  status: 'success' | 'error'
  data?: {
    trip: {
      t_id: string
      t_options?: Record<string, unknown>
      [key: string]: unknown
    }
  }
  message?: string
}

export type TGetAllRolesResponse = {
  status: 'success' | 'error'
  data?: {
    roles: TRole[]
  }
  message?: string
}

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
   * GET /0/user - Получение списка пользователей или конкретного пользователя
   */
  async getUsers({ u_id }: TGetUsersRequest) {
    try {
      const endpoint = u_id ? `/user/${u_id}` : '/user'
      const auth = getAuthPayload()
      return checkError(
        await $api.get<TGetUsersResponse>(endpoint, {
          // token,
          // u_hash,
        })
      )
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to fetch users from backend',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }

  /**
   * POST /0/user - Создание нового пользователя
   */
  async createUser(data: TCreateUserRequest) {
    try {
      const uuid = data.uuid || crypto.randomUUID()
      return checkError(
        await $api.post<TCreateUserResponse>('/user', {
          uuid,
          username: data.username,
          // data: data.data
        })
      )
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to create user',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }

  /**
   * PUT /0/user/{u_id} - Обновление пользователя
   */
  async updateUser({ uuid, username, ...data }: TUpdateUserRequest) {
    try {
      return checkError(
        await $api.put<TUpdateUserResponse>(`/user`, {
          uuid,
          username,
          ...data,
        })
      )
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to update user',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }

  /**
   * DELETE /0/user/{u_id} - Удаление пользователя
   */
  async deleteUser({ u_id, token, u_hash }: TDeleteUserRequest) {
    try {
      const auth = getAuthPayload()
      return checkError(
        await $api.delete<TDeleteUserResponse>(`/user/${u_id}`, {
          data: {
            token,
            u_hash,
          },
        })
      )
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to delete user',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }

  async getManagerWorkers({ team_id }: TGetManagerWorkersRequest) {
    try {
      const auth = getAuthPayload()
      return checkError(
        await $api.post<TGetManagerWorkersResponse>('/manager/workers', {
          token: auth.token,
          u_hash: auth.u_hash,
          team_id,
        })
      )
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData: any = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to fetch from backend',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }

  async getManagerBuckets({ users, team_id }: TgetManagerBucketsRequest) {
    try {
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
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to fetch from backend',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }

  async getManagerBucketsEvents({ buckets, start, end, limit }: TGetManagerBucketsEventsRequest) {
    try {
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
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to fetch from backend',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }

  /**
   * POST /api/role - Создание роли через рейс (trip)
   */
  async createRole({ name, description, data }: TCreateRoleRequest) {
    try {
      const auth = getAuthPayload()
      return checkError<TCreateRoleResponse>(
        await $api.post('/role', {
          token: auth.token,
          u_hash: auth.u_hash,
          data: {
            role_data: {
              name,
              description,
              data,
            },
          },
        })
      )
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to create role',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }

  /**
   * GET /api/role?list - Получение всех ролей
   */
  async getAllRoles() {
    try {
      return checkError<TGetAllRolesResponse>(await $api.get('/role', { params: { list: '' } }))
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to get all roles',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }

  /**
   * PUT /api/role - Обновление роли
   */
  async updateRole({ id, name, description, data }: TUpdateRoleRequest) {
    try {
      const auth = getAuthPayload()
      return checkError<TCreateRoleResponse>(
        await $api.put('/role', {
          t_id: id,
          data: {
            role_data: { name, description, data },
          },
          token: auth.token,
          u_hash: auth.u_hash,
        })
      )
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to update role',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }

  /**
   * DELETE /api/role?t_id=xxx - Удаление роли
   */
  async deleteRole({ id }: TDeleteRoleRequest) {
    try {
      const auth = getAuthPayload()
      return checkError<TCreateRoleResponse>(
        await $api.delete('/role', {
          params: {
            t_id: id,
            token: auth.token,
            u_hash: auth.u_hash,
          },
        })
      )
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorData = error.response?.data || {}
        const structuredError: any = {
          status: 'error',
          code: error.response?.status?.toString() || '500',
          message: errorData?.message || errorData?.error || error.message || 'Failed to delete role',
          data: errorData?.data || [],
        }
        throw structuredError
      }
      throw error
    }
  }
}

const GFPSApiService = new ApiService()

export { GFPSApiService }
