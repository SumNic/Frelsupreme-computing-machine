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
  async sendMail(payload: { email: string; subject: string; text: string }) {
    return checkError(
      await $api.post('/send-email', {
        email: payload.email,
        subject: payload.subject,
        text: payload.text,
      })
    )
  }

  async sendBulkMail(emails: string[], confirmUrl: string) {
    return checkError(
      await $api.post('/send-email', {
        emails,
        subject: 'Приглашение от CtrlDesk',
        text: `Для скачивания инсталлятора перейдите по ссылке ${confirmUrl}`,
      })
    )
  }
}

const MailApiService = new ApiService()

export { MailApiService }
