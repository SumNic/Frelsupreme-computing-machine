import axios, { AxiosResponse } from "axios"
import { 
  TCreateTeamRequest, 
  TCreateTeamResponse, 
  TGenerateInviteCodeResponse, 
  TGetTeamResponse, 
  TGetUserTeamsResponse, 
  TJoinTeamRequest, 
  TJoinTeamResponse 
} from "../types/team.types"
import { useUserStore } from "../store/user.store"

const $api = axios.create({
  baseURL: 'https://ibronevik.ru/taxi/api/v1',
  withCredentials: false,
  headers: {
    "Content-Type": 'application/x-www-form-urlencoded'
  }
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
  u_hash: localStorage.getItem('u_hash')
})

class TeamService {

  /**
   * Создание новой команды (сущность car в Ibronevik)
   * После создания пользователь становится администратором команды
   * 
   * POST /user/{u_id}/car создаёт машину для пользователя
   * registration_plate - обязательное поле, используем уникальный ID команды
   * Имя команды сохраняется в details.team_name
   */
  async createTeam({ name }: TCreateTeamRequest) {
    // Пробуем получить u_id из localStorage, затем из user store
    const u_id = localStorage.getItem('u_id') || useUserStore.getState().user?.u_id
    
    if (!u_id) {
      throw { status: 'error', message: 'User ID not found. Please log in again.' }
    }
    
    // Генерируем уникальный "номер" для команды (registration_plate обязателен)
    const teamCode = `TEAM-${Date.now().toString(36).toUpperCase()}`
    
    return checkError<TCreateTeamResponse>(await $api.post(`/user/${u_id}/car`, {
      ...getAuthParams(),
      data: JSON.stringify({
        registration_plate: teamCode,
        details: {
          team_name: name
        }
      })
    }))
  }

  /**
   * Получение данных команды по ID
   */
  async getTeam(c_id: string) {
    return checkError<TGetTeamResponse>(await $api.post(`/car/${c_id}`, {
      ...getAuthParams()
    }))
  }

  /**
   * Получение списка команд пользователя
   */
  async getUserTeams() {
    return checkError<TGetUserTeamsResponse>(await $api.post('/car', {
      ...getAuthParams()
    }))
  }

  /**
   * Присоединение к команде по коду приглашения
   * Использует query/template для поиска команды по invite_code
   */
  async joinTeam({ invite_code }: TJoinTeamRequest) {
    // Сначала ищем команду по коду приглашения
    const searchResponse = await checkError(await $api.post('/query/template/find_team_by_invite', {
      ...getAuthParams(),
      data: JSON.stringify({
        group_invite_code: invite_code
      })
    }))

    const searchData = searchResponse.data as { data?: { c_id?: string } }
    
    if (!searchData?.data?.c_id) {
      throw {
        status: 'error',
        message: 'Команда с таким кодом не найдена'
      }
    }

    // Присоединяемся к найденной команде
    return checkError<TJoinTeamResponse>(await $api.post(`/car/${searchData.data.c_id}/join`, {
      ...getAuthParams()
    }))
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
      invite_code = teamObj.c_details?.group_invite_code || 
                    teamObj.details?.group_invite_code
      
      if (!invite_code && Array.isArray(team)) {
        const firstTeam = team[0]
        invite_code = firstTeam?.c_details?.group_invite_code || 
                      firstTeam?.details?.group_invite_code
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
    return checkError(await $api.post(`/car/${c_id}`, {
      ...getAuthParams(),
      data: JSON.stringify(updateData)
    }))
  }

  /**
   * Получение списка участников команды
   */
  async getTeamMembers(c_id: string) {
    return checkError(await $api.post(`/car/${c_id}/members`, {
      ...getAuthParams()
    }))
  }

}

const teamService = new TeamService()

export default teamService

