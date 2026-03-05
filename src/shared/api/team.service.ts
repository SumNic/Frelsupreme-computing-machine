import axios, { AxiosResponse } from 'axios'
import {
  TCreateTeamRequest,
  TCreateTeamResponse,
  TGenerateInviteCodeResponse,
  TGetTeamResponse,
  TGetUserTeamsResponse,
  TJoinTeamRequest,
  TJoinTeamResponse,
  TGenerateCarInviteCodeRequest,
  TGenerateCarInviteCodeResponse,
  TJoinByCarCodeRequest,
  TJoinByCarCodeResponse,
} from '../types/team.types'
import { useUserStore } from '../store/user.store'

const IBRONEVIK_AW_ROOT = process.env.NEXT_PUBLIC_IBRONEVIK_API_URL

const $api = axios.create({
  baseURL: `${IBRONEVIK_AW_ROOT?.replace(/\/$/, '')}/api/v1`,
  withCredentials: false,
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
  const data = res.data as Record<string, unknown>
  if (data?.status === 'error') {
    throw data
  }
  return res
}

const getAuthParams = () => ({
  token: localStorage.getItem('token'),
  u_hash: localStorage.getItem('u_hash'),
})

/** Тело POST в формате application/x-www-form-urlencoded (бэкенд иначе возвращает "wrong token or u_hash") */
function toFormBody(params: Record<string, string | undefined | null>) {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v != null && v !== '') p.append(k, String(v))
  }
  return p.toString()
}

class TeamService {
  /**
   * Создание новой команды (сущность car в Ibronevik)
   * После создания пользователь становится администратором команды
   *
   * POST /user/{u_id}/car создаёт машину для пользователя
   * registration_plate - обязательное поле, используем уникальный ID команды
   * Имя команды сохраняется в details.team_name
   */
  async createTeam({ name, description }: TCreateTeamRequest) {
    // Пробуем получить u_id из localStorage, затем из user store
    const u_id = localStorage.getItem('u_id') || useUserStore.getState().user?.u_id

    if (!u_id) {
      throw { status: 'error', message: 'User ID not found. Please log in again.' }
    }

    // Генерируем уникальный "номер" для команды (registration_plate обязателен)
    const teamCode = `TEAM-${Date.now().toString(36).toUpperCase()}`

    const details: Record<string, unknown> = { team_name: name }
    if (description != null && description !== '') details.team_description = description

    const body = toFormBody({
      ...getAuthParams(),
      data: JSON.stringify({
        registration_plate: teamCode,
        details,
      }),
    })
    return checkError<TCreateTeamResponse>(await $api.post(`/user/${u_id}/car`, body))
  }

  /**
   * Получение данных команды по ID.
   * Form-urlencoded — CORS бэкенда не разрешает Content-Type: application/json.
   */
  async getTeam(c_id: string) {
    const auth = getAuthParams()
    if (!auth.token || !auth.u_hash) {
      throw { status: 'error', message: 'unauthorized access', code: '401', data: [] }
    }
    return checkError<TGetTeamResponse>(await $api.post(`/car/${c_id}`, toFormBody(auth)))
  }

  /**
   * Получение списка команд пользователя.
   * Form-urlencoded — CORS бэкенда не разрешает Content-Type: application/json.
   */
  async getUserTeams(user_id: string) {
    const auth = getAuthParams()
    if (!auth.token || !auth.u_hash) {
      throw { status: 'error', message: 'unauthorized access', code: '401', data: [] }
    }
    return checkError<TGetUserTeamsResponse>(await $api.post(`/user/${user_id}/car`, toFormBody(auth)))
  }

  /**
   * Присоединение к команде по коду приглашения
   * Использует query/template для поиска команды по invite_code
   */
  async joinTeam({ invite_code }: TJoinTeamRequest) {
    // Сначала ищем команду по коду приглашения
    const searchBody = toFormBody({
      ...getAuthParams(),
      data: JSON.stringify({ group_invite_code: invite_code }),
    })
    const searchResponse = await checkError(await $api.post('/query/template/find_team_by_invite', searchBody))

    const searchData = searchResponse.data as { data?: { c_id?: string } }

    if (!searchData?.data?.c_id) {
      throw {
        status: 'error',
        message: 'Команда с таким кодом не найдена',
      }
    }

    return checkError<TJoinTeamResponse>(
      await $api.post(`/car/${searchData.data.c_id}/join`, toFormBody(getAuthParams()))
    )
  }

  /**
   * Получение кода приглашения для команды с бэкенда
   *
   * ВНИМАНИЕ: Формат и API для invite_code не описаны в документации.
   * Нужно уточнить у бэкенда/тимлида:
   * - Точное имя поля (group_invite_code, invite_code, etc.)
   * - Формат данных в c_details
   * - Эндпоинт для генерации/обновления кода
   *
   * Пока просто возвращаем код из данных команды, если он есть.
   */
  async generateInviteCode(c_id: string) {
    // Запрашиваем команду с бэка
    const teamResponse = await this.getTeam(c_id)
    const team = teamResponse.data.data?.car

    // Извлекаем код из ответа (пробуем разные варианты структуры)
    let invite_code: string | undefined

    if (typeof team === 'object' && team !== null) {
      const teamObj = team as any
      // Извлекаем group_invite_code из команды (car)
      // НЕ используем ref_code пользователя - это реферальный код, не код команды
      invite_code = teamObj.c_details?.group_invite_code || teamObj.details?.group_invite_code

      if (!invite_code && Array.isArray(team)) {
        const firstTeam = team[0]
        invite_code = firstTeam?.c_details?.group_invite_code || firstTeam?.details?.group_invite_code
      }
    }

    // Если кода нет - это нормально, возможно он еще не сгенерирован на бэке
    // Не выбрасываем ошибку, просто возвращаем undefined
    return { data: { invite_code: invite_code || undefined } } as TGenerateInviteCodeResponse
  }

  /**
   * Обновление данных команды
   */
  async updateTeam(c_id: string, updateData: Record<string, unknown>) {
    try {
      const auth = getAuthParams()

      // form-urlencoded body
      const params = new URLSearchParams()

      Object.entries(auth).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          params.append(key, String(value))
        }
      })

      // JSON кладём строкой
      params.append('data', JSON.stringify(updateData))

      //       const method = 'POST'
      //       const API_URL = `${$api.defaults.baseURL?.replace(/\/$/, '')}/car/${c_id}`

      //       const headers = {
      //         'Content-Type': 'application/x-www-form-urlencoded',
      //       }

      //       // для дебага
      //       const curl = `
      // curl -X ${method} "${API_URL}" \\
      // ${Object.entries(headers)
      //   .map(([k, v]) => `  -H "${k}: ${v}" \\`)
      //   .join('\n')}
      //   -d '${params.toString()}'
      // `
      //       console.log('CURL REQUEST:\n', curl)

      return checkError(await $api.post(`/car/${c_id}`, params.toString()))
    } catch (e) {
      console.error('updateTeam error', e)
      throw e
    }
  }

  /**
   * Получение списка участников команды.
   * Form-urlencoded — CORS бэкенда не разрешает Content-Type: application/json.
   */
  async getTeamMembers(c_id: string) {
    const auth = getAuthParams()
    if (!auth.token || !auth.u_hash) {
      throw { status: 'error', message: 'unauthorized access', code: '401', data: [] }
    }
    return checkError(await $api.post(`/car/${c_id}/members`, toFormBody(auth))) //TODO узнать про members
  }

  /**
   * Генерация кода приглашения в car.json.codes
   * Создает новый код в структуре codes машины
   */
  async generateCarInviteCode({
    c_id,
    code,
    u_id,
    e_time,
    max_uses,
  }: TGenerateCarInviteCodeRequest): Promise<TGenerateCarInviteCodeResponse> {
    // Генерируем код, если не указан
    const inviteCode = code || `INV${Date.now().toString(36).toUpperCase()}`

    // Получаем текущие данные машины (car может быть { [c_id]: {...} } или {...})
    const teamResponse = await this.getTeam(c_id)

    const rawCar = teamResponse.data.data?.car
    const team = this.resolveCar(rawCar, c_id)

    let currentCodes: Record<string, any> = {}
    if (team) {
      const details = (team.c_details || team.details) as Record<string, unknown> | undefined
      const codes = details?.codes
      if (typeof codes === 'object' && codes !== null) currentCodes = { ...(codes as Record<string, any>) }
    }

    // Добавляем новый код
    const codeData: any = {}
    if (u_id !== undefined) codeData.u_id = u_id
    if (e_time !== undefined) codeData.e_time = e_time
    if (max_uses !== undefined) {
      codeData.count = {
        max: max_uses,
        cur: 0,
      }
    }

    currentCodes[inviteCode] = codeData

    // Обновляем машину с новыми кодами
    const respaa = await this.updateTeam(c_id, {
      details: {
        codes: currentCodes,
      },
    })

    return {
      code: '200',
      status: 'success',
      data: {
        code: inviteCode,
        c_id,
      },
    }
  }

  /**
   * Присоединение к машине по коду.
   * 1) Сначала основной API: POST /car/{c_id}/join с JSON { token, u_hash, code } (как /user).
   * 2) Если бэкенд вернул 401/404/unauthorized — прокси на aw template/1/ (JSON-тело в прокси тоже пробуем).
   */
  async joinByCarCode({ c_id, code }: TJoinByCarCodeRequest) {
    const auth = getAuthParams()
    const cId = String(c_id).trim()
    const codeVal = String(code).trim()

    console.log(
      '[joinByCarCode] Начало: c_id=',
      cId,
      'code=',
      codeVal,
      'есть token=',
      !!auth.token,
      'есть u_hash=',
      !!auth.u_hash
    )

    if (!auth.token || !auth.u_hash) {
      console.warn('[joinByCarCode] Нет auth — прерываем без запроса')
      throw { status: 'error', message: 'unauthorized access', code: '401', data: [] }
    }

    console.log('[joinByCarCode] Шаг 1: запрос к основному API POST /car/' + cId + '/join (form-urlencoded)')
    try {
      const mainRes = await $api.post(`/car/${cId}/join`, toFormBody({ ...auth, code: codeVal }))
      const mainData = mainRes.data as Record<string, unknown>
      console.log(
        '[joinByCarCode] Основной API ответ: status=',
        mainRes.status,
        'data.status=',
        mainData?.status,
        'data=',
        mainData
      )

      if (mainData?.status === 'error') {
        console.warn('[joinByCarCode] Основной API вернул data.status=error:', mainData)
        throw mainData
      }
      console.log('[joinByCarCode] Успех через основной API')
      return mainRes as AxiosResponse<TJoinByCarCodeResponse>
    } catch (mainErr: any) {
      const codeErr = mainErr?.code ?? mainErr?.response?.data?.code
      const msg = String(mainErr?.message ?? mainErr?.response?.data?.message ?? '')
      const isAuthError = codeErr === '401' || codeErr === '404' || msg.toLowerCase().includes('unauthorized')

      console.log(
        '[joinByCarCode] Основной API ошибка: code=',
        codeErr,
        'message=',
        msg,
        'response?.data=',
        mainErr?.response?.data,
        'идём в прокси=',
        isAuthError
      )

      if (isAuthError) {
        console.log('[joinByCarCode] Шаг 2: вызов прокси /api/join-by-code')
        const res = await this.joinByCarCodeViaProxy(cId, codeVal, auth)
        console.log('[joinByCarCode] Прокси ответ: status=', res.status, 'data=', res.data)
        return res as AxiosResponse<TJoinByCarCodeResponse>
      }
      throw mainErr
    }
  }

  private async joinByCarCodeViaProxy(
    c_id: string,
    code: string,
    auth: { token: string | null; u_hash: string | null }
  ) {
    const origin = typeof window !== 'undefined' ? window.location.origin : ''
    const url = `${origin}/api/join-by-code`
    const u_id = typeof localStorage !== 'undefined' ? localStorage.getItem('u_id') : null

    console.log('[joinByCarCodeViaProxy] POST', url, 'body: c_id=', c_id, 'code=', code, 'u_id=', u_id ?? 'нет')

    const response = await axios.post<Record<string, unknown>>(
      url,
      {
        c_id,
        code,
        token: auth.token,
        u_hash: auth.u_hash,
        ...(u_id && { u_id }),
      },
      { headers: { 'Content-Type': 'application/json' } }
    )

    const data = response.data
    console.log('[joinByCarCodeViaProxy] Ответ прокси: HTTP', response.status, 'data=', data)

    if (data?.status === 'error') {
      console.warn('[joinByCarCodeViaProxy] Прокси вернул data.status=error:', data)
      throw data
    }
    return response
  }

  /**
   * Извлекает объект машины из ответа (car может быть { [c_id]: {...} } или {...})
   */
  private resolveCar(car: unknown, c_id: string): Record<string, unknown> | null {
    if (typeof car !== 'object' || car === null) return null
    const obj = car as Record<string, unknown>
    if (obj[c_id] && typeof obj[c_id] === 'object') return obj[c_id] as Record<string, unknown>
    if ('c_id' in obj || 'details' in obj || 'c_details' in obj) return obj
    const firstKey = Object.keys(obj)[0]
    return firstKey && typeof obj[firstKey] === 'object' ? (obj[firstKey] as Record<string, unknown>) : obj
  }

  /**
   * Получение кодов приглашения машины
   * Возвращает все коды из car.details.codes / car.c_details.codes
   */
  async getCarInviteCodes(c_id: string): Promise<Record<string, any>> {
    const teamResponse = await this.getTeam(c_id)
    const rawCar = teamResponse.data.data?.car
    const team = this.resolveCar(rawCar, c_id)

    if (team) {
      const details = (team.c_details || team.details) as Record<string, unknown> | undefined
      const codes = details?.codes
      return typeof codes === 'object' && codes !== null ? (codes as Record<string, any>) : {}
    }

    return {}
  }
}

const teamService = new TeamService()

export default teamService
