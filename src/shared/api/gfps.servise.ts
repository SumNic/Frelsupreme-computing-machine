import axios, { AxiosResponse, AxiosError } from 'axios'
import {
  TGetManagerBucketsEventsRequest,
  TGetManagerBucketsEventsResponse,
  TgetManagerBucketsRequest,
  TGetManagerBucketsResponse,
  TGetManagerWorkersRequest,
  TGetManagerWorkersResponse,
} from '../types/api.types'

const API_URL = '/api/1'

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
  async getManagerWorkers({ team_id }: TGetManagerWorkersRequest) {
    try {
      const auth = getAuthPayload()
      return checkError(
        await $api.post<TGetManagerWorkersResponse>('/manager/workers', {
          token: auth.token,
          u_hash: auth.u_hash,
          ...(auth.u_id ? { u_id: auth.u_id } : {}),
          data: JSON.stringify({
            team_id,
          }),
        })
      )
    } catch (error) {
      // Обрабатываем ошибки axios (например, 500)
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
      // Если это уже структурированная ошибка от checkError, пробрасываем дальше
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
}

const GFPSApiService = new ApiService()

export { GFPSApiService }
