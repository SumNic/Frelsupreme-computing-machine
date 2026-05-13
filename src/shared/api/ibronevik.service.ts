import axios, { AxiosResponse } from 'axios'
import {
  TCreatePaymentRequest,
  TCreatePaymentResponse,
  TCreateSubscriptionRequest,
  TCreateSubscriptionResponse,
  TEditUserResponse,
  TGetPaymentResponse,
  TGetUserResponse,
  TGetUserSubscriptionResponse,
  TLoginRequest,
  TLoginResponse,
  TRegisterRequest,
  TRegisterResponse,
  TRemindRequest,
  TRemindResponse,
  TTokenResponse,
} from '../types/api.types'
import { TUser } from '../types/user.types'

export type TRole = {
  r_id: string
  r_name: string
  r_description?: string
  r_admin_id: string
}

export type TCreateRoleRequest = {
  r_name: string
  r_description?: string
  r_admin_id: string
}

export type TUpdateRoleRequest = {
  r_id: string
  r_name: string
  r_description?: string
  r_admin_id?: string
}

export type TDeleteRoleRequest = {
  r_id: string
}

export type TCreateRoleResponse = {
  code: string
  status: 'success' | 'error'
  data: {
    id: number
    rows: number
  }
  message?: string
}

export type TAddEmployeeInvitationRequest = {
  u_id: string
  car_id: string
}

export type TEmployeeInvitationRow = {
  id: string
  is_sent: string
  u_id: string
  car_id: string
  created_at: string
  updated_at: string
}

export type TAddEmployeeInvitationResponse = {
  code: string
  status: 'success' | 'error'
  data: {
    id: number
    rows: number
  }
}

export type TGetEmployeeInvitationsRequest = {
  car_id: string
}

export type TGetEmployeeInvitationsResponse = {
  code: string
  status: 'success' | 'error'
  data: TEmployeeInvitationRow[]
}

export type TDeleteEmployeeInvitationRequest = {
  u_id: string
}

export type TDeleteEmployeeInvitationResponse = {
  code: string
  status: 'success' | 'error'
  data: {
    id: number
    rows: number
  }
}

export type TUpdateEmployeeInvitationRequest = {
  is_sent: string
  u_id: string
}

export type TUpdateEmployeeInvitationResponse = {
  code: string
  status: 'success' | 'error'
  data: {
    id: number
    rows: number
  }
}

export type TGetRoleResponse = {
  code: string
  status: 'success' | 'error'
  data: TRole[]
  message?: string
}

export type TGetAllRolesResponse = {
  status: 'success' | 'error'
  data: {
    roles: TRole[]
  }
  message?: string
}

export type TGetDataResponse = {
  code: string
  status: 'success' | 'error'
  data: {
    data: {
      lang_vls: {
        [key: string]: {
          '1': string
          '2': string
        }
      },
      site_constants: {
        [key: string]: {
          [key: string]: string
        }
      }
    }
  }
}

const IBRONEVIK_AW_ROOT = process.env.NEXT_PUBLIC_IBRONEVIK_API_URL

const $api = axios.create({
  baseURL: `${IBRONEVIK_AW_ROOT?.replace(/\/$/, '')}/api/v1`,
  withCredentials: false, // По умолчанию false, чтобы избежать CORS ошибок
  headers: {
    'Content-Type': 'application/x-www-form-urlencoded',
  },
})

export type TError = {
  message: string
  errors: Record<string, string[]>
  status: number
}

const checkError = <T>(res: AxiosResponse<T>): AxiosResponse<T> => {
  const data = res.data as any

  // Проверяем, является ли ответ ошибкой
  const isError =
    data?.status === 'error' ||
    (data && typeof data === 'object' && Object.keys(data).length === 0 && res.status >= 400) ||
    res.status >= 400

  if (isError) {
    console.error('[checkError] Обнаружена ошибка в ответе:', data)
    console.error('[checkError] Полный ответ:', JSON.stringify(res.data, null, 2))
    console.error('[checkError] Статус HTTP:', res.status)
    console.error('[checkError] Заголовки:', res.headers)

    // Формируем полный объект ошибки с сохранением структуры
    const errorMessage =
      data?.message ||
      (Array.isArray(data?.message) ? data.message.join(', ') : null) ||
      `HTTP Error ${res.status}` ||
      'Ошибка от сервера'
    const errorCode = data?.code || res.status?.toString() || '500'
    const errorData = data?.data || []

    const error: any = {
      message: Array.isArray(errorMessage) ? errorMessage.join(', ') : errorMessage,
      code: errorCode,
      status: 'error',
      data: errorData,
    }

    // Добавляем все остальные поля из data, если они есть
    if (data && typeof data === 'object' && Object.keys(data).length > 0) {
      Object.keys(data).forEach(key => {
        if (!['message', 'code', 'status', 'data'].includes(key)) {
          error[key] = data[key]
        }
      })
    }

    throw error
  }
  return res
}

class ApiService {
  async register(formData: TRegisterRequest) {
    return checkError<TRegisterResponse>(await $api.post('/register', formData))
  }

  async remind(formData: TRemindRequest) {
    return checkError<TRemindResponse>(await $api.post('/remind', formData))
  }

  async login(formData: TLoginRequest) {
    // Проверяем, что токены не используются (они не должны быть в запросе логина)
    const token = localStorage.getItem('token')
    const u_hash = localStorage.getItem('u_hash')
    if (token || u_hash) {
      console.warn('[ApiService.login] ВНИМАНИЕ: В localStorage есть токены при логине!', {
        token: !!token,
        u_hash: !!u_hash,
      })
    }

    try {
      // /auth может работать без withCredentials, сессия создается на сервере
      const response = await $api.post('/auth', formData)
      return checkError<TLoginResponse>(response)
    } catch (error: any) {
      console.error('[ApiService.login] Ошибка при логине:', error)
      console.error('[ApiService.login] Данные ошибки:', error?.data || error?.response?.data || error)
      throw error
    }
  }

  /**
   * Получение токена и проверочного хеша для авторизированного пользователя
   * GET /token/authorized согласно документации Ibronevik
   * auth_hash должен быть передан в течение 10 секунд после авторизации через /auth
   * auth_hash передается как query параметр
   */
  async token(auth_hash: string) {
    if (!auth_hash || auth_hash.trim() === '') {
      throw new Error('auth_hash не может быть пустым')
    }

    try {
      // Пробуем GET /token/authorized с withCredentials: true
      // Если это не работает из-за CORS, попробуем POST /token как fallback
      let response
      try {
        response = await $api.get('/token/authorized', {
          params: {
            auth_hash: auth_hash,
          },
          withCredentials: true, // Требуется для работы сессии между /auth и /token/authorized
        })
      } catch (getError: any) {
        // Если GET не работает из-за CORS, пробуем POST /token (без сессии)
        console.warn('[ApiService.token] GET /token/authorized не работает, пробуем POST /token:', getError?.message)
        const formData = new FormData()
        formData.set('auth_hash', auth_hash)
        response = await $api.post('/token', formData)
      }

      // Проверяем ответ перед вызовом checkError
      if (response.data?.status === 'error') {
        console.error('[ApiService.token] Сервер вернул ошибку:', response.data)
        throw response.data
      }

      return checkError<TTokenResponse>(response)
    } catch (error: any) {
      console.error('[ApiService.token] Ошибка при GET /token/authorized')
      console.error('[ApiService.token] Тип ошибки:', typeof error)
      console.error('[ApiService.token] Ошибка (полная):', error)
      console.error('[ApiService.token] error.data:', error?.data)
      console.error('[ApiService.token] error.response:', error?.response)
      console.error('[ApiService.token] error.response?.data:', error?.response?.data)
      console.error('[ApiService.token] error.response?.status:', error?.response?.status)
      console.error('[ApiService.token] error.config?.url:', error?.config?.url)
      console.error('[ApiService.token] error.config?.params:', error?.config?.params)

      // Если ошибка из checkError (response.data.status === 'error')
      if (error?.status === 'error' || error?.data?.status === 'error') {
        const errorData = error?.data || error
        const errorMessage = errorData?.message || 'Ошибка при получении токена'
        console.error('[ApiService.token] Сообщение об ошибке:', errorMessage)

        // Если ошибка "unauthorized access", возможно проблема в формате auth_hash
        if (
          typeof errorMessage === 'string' &&
          (errorMessage.includes('unauthorized') || errorMessage.includes('Unauthorized'))
        ) {
          console.error('[ApiService.token] Возможные причины:')
          console.error('  1. auth_hash истек (должен быть использован в течение 10 секунд)')
          console.error('  2. auth_hash неправильно закодирован')
          console.error('  3. auth_hash не соответствует последнему запросу /auth')
          console.error('  4. Запрос отправлен слишком поздно после /auth')
        }
      }

      throw error
    }
  }

  async getSiteStatic() {
    return checkError(
      await $api.get(`/data`, {
        params: {
          _: Date.now(),
        },
      })
    )
  }

  async getUser(u_id?: string) {
    // По документации: GET /user/{u_id} или GET /user/authorized для получения данных
    // Но API может требовать POST с параметрами token и u_hash в body
    // Используем POST, так как API Ibronevik обычно требует POST для всех запросов
    let query = '/user'
    if (u_id) {
      query += `/${u_id}`
    } else {
      // Если u_id не указан, используем /user/authorized
      query = '/user/authorized'
    }
    try {
      // Используем POST, так как API Ibronevik требует POST для всех запросов
      const response = await $api.post(query, {
        token: localStorage.getItem('token'),
        u_hash: localStorage.getItem('u_hash'),
      })

      return checkError<TGetUserResponse>(response)
    } catch (error: any) {
      console.error('[ApiService.getUser] Ошибка при запросе:', error)
      console.error('[ApiService.getUser] Тип ошибки:', typeof error)
      console.error('[ApiService.getUser] Данные ошибки:', error?.data || error?.response?.data || error)
      console.error('[ApiService.getUser] Статус ответа:', error?.response?.status)
      console.error('[ApiService.getUser] Полный объект ошибки:', JSON.stringify(error, null, 2))

      // Если ошибка из checkError, она уже имеет правильную структуру
      if (error?.status === 'error') {
        throw error
      }

      // Если это ошибка сети или другая ошибка axios
      const errorData = error?.response?.data || error?.data || {}
      throw {
        message: errorData?.message || error?.message || 'Ошибка при получении данных пользователя',
        code: errorData?.code || error?.code || error?.response?.status?.toString() || '500',
        status: 'error',
        data: errorData?.data || [],
      }
    }
  }

  async editUser(sendData: Partial<TUser> & { u_details?: TUser['u_details'] | any[][] }, u_id?: string) {
    let req = '/user'
    if (u_id) req += `/${u_id}`
    const dataString = JSON.stringify(sendData)
    return checkError<TEditUserResponse>(
      await $api.post(req, {
        data: dataString,
        token: localStorage.getItem('token'),
        u_hash: localStorage.getItem('u_hash'),
      })
    )
  }

  async getUserSubscription(u_id?: string, subs_id?: string) {
    const data: any = {
      token: localStorage.getItem('token'),
      u_hash: localStorage.getItem('u_hash'),
    }
    if (u_id) data.u_id = u_id
    if (subs_id) data.subs_id = subs_id

    return checkError(await $api.post<TGetUserSubscriptionResponse>('/subscription/get', data))
  }

  async createSubscription(sendData: TCreateSubscriptionRequest) {
    return checkError(
      await $api.post<TCreateSubscriptionResponse>('/subscription/create', {
        data: JSON.stringify(sendData),
        token: localStorage.getItem('token'),
        u_hash: localStorage.getItem('u_hash'),
      })
    )
  }

  async updateUserSubscription(subs_id: string, end_date: string) {
    const data: any = {
      '{$subs_id}': subs_id,
      '{$end_date}': end_date,
    }

    return checkError(
      await $api.post<TGetUserSubscriptionResponse>('/query/template/2', {
        data: JSON.stringify(data),
        token: localStorage.getItem('token'),
        u_hash: localStorage.getItem('u_hash'),
      })
    )
  }

  async deleteSubscriptionBySubsId(subs_id: string) {
    const data: any = {
      '{$subs_id}': subs_id,
    }

    return checkError(
      await $api.post<TGetUserSubscriptionResponse>('/query/template/5', {
        data: JSON.stringify(data),
        token: localStorage.getItem('token'),
        u_hash: localStorage.getItem('u_hash'),
      })
    )
  }

  async createPayment(sendData: TCreatePaymentRequest) {
    const { appUrl, ...paymentData } = sendData
    return checkError(
      await $api.post<{ data: TCreatePaymentResponse }>('/payment/create', {
        data: JSON.stringify(paymentData),
        ...(appUrl ? { appUrl } : {}),
        token: localStorage.getItem('token'),
        u_hash: localStorage.getItem('u_hash'),
      })
    )
  }

  async getPayments(p_id?: string | number) {
    return checkError(
      await $api.post<TGetPaymentResponse>('/payment/get', {
        token: localStorage.getItem('token'),
        u_hash: localStorage.getItem('u_hash'),
        ...(p_id ? { p_id: String(p_id) } : {}),
      })
    )
  }

  /**
   * Отправка заявки на демонстрацию
   * @param mailId - ID почты
   * @param subject - Тема письма
   * @param body - Текст письма
   */
  async sendDemoEmail(mailId: string, subject: string, body: string) {
    return checkError(
      await $api.post(`/mail/${mailId}/send`, {
        token: localStorage.getItem('token'),
        u_hash: localStorage.getItem('u_hash'),
        subject,
        body,
      })
    )
  }

  /**
   * @param data - Данные роли
   * @returns TCreateRoleResponse
   */
  async createRole({ r_name, r_description }: TCreateRoleRequest) {
    const token = localStorage.getItem('token')
    const u_hash = localStorage.getItem('u_hash')

    return checkError<TCreateRoleResponse>(
      await $api.post('/query/template/10', {
        data: JSON.stringify({ '{$r_name}': r_name, '{$r_description}': r_description }),
        token,
        u_hash,
      })
    )
  }

  /**
   * Получение роли по идентификатору рейса
   * @param t_id - идентификатор рейса
   * @param token - токен пользователя
   * @param u_hash - хеш пользователя
   * @returns TGetRoleResponse
   */
  async getRoles(r_admin_id: string) {
    const token = localStorage.getItem('token')
    const u_hash = localStorage.getItem('u_hash')

    return checkError<TGetRoleResponse>(
      await $api.post(`/query/template/11`, {
        data: JSON.stringify({ '{$r_admin_id}': r_admin_id }),
        token,
        u_hash,
      })
    )
  }

  /**
   * Обновление роли
   * @param id - идентификатор рейса
   * @param name - новое имя роли
   * @param description - описание
   * @param data - дополнительные данные
   * @returns TCreateRoleResponse
   */
  async updateRole({ r_id, r_name, r_description }: TUpdateRoleRequest) {
    const token = localStorage.getItem('token')
    const u_hash = localStorage.getItem('u_hash')

    return checkError<TCreateRoleResponse>(
      await $api.post(`/query/template/12`, {
        data: JSON.stringify({
          '{$r_id}': r_id,
          '{$r_name}': r_name,
          '{$r_description}': r_description,
        }),
        token,
        u_hash,
      })
    )
  }

  /**
   * Удаление роли (очистка данных роли в рейсе)
   * @param id - идентификатор рейса
   * @param token - токен пользователя
   * @param u_hash - хеш пользователя
   * @returns TCreateRoleResponse
   */
  async deleteRole(r_id: string) {
    const token = localStorage.getItem('token')
    const u_hash = localStorage.getItem('u_hash')

    return checkError<TCreateRoleResponse>(
      await $api.post(`/query/template/14`, {
        data: JSON.stringify({
          '{$r_id}': r_id,
        }),
        token,
        u_hash,
      })
    )
  }

  /**
   * Получение данных
   */
  async getData() {
    const token = localStorage.getItem('token')
    const u_hash = localStorage.getItem('u_hash')

    return checkError<TGetDataResponse>(
      await $api.post(`/data`, {
        token,
        u_hash,
      })
    )
  }
}

const Servise = new ApiService()

export default Servise
