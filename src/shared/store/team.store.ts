import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'
import teamService from '../api/team.service'
import { tryCatch } from '../utils/tryCatch'
import {
  TCreateTeamRequest,
  TJoinTeamRequest,
  TTeam,
  TTeamDetails,
  TTeamMember,
  TGenerateCarInviteCodeRequest,
  TJoinByCarCodeRequest,
} from '../types/team.types'
import { TSubscription } from '../types/team.types'
import { TPayment } from '../types/api.types'
import ApiService from '../api/ibronevik.service'
import { useStaticStore } from './static.store'
import { calculateTariffChange, isYearlyTariff } from '../utils/tariffChange'
import { SUMM_FOR_CHANGE_TARIF, YEARLY_DISCOUNT } from '../constants'

function parseApiTimestamp(value?: string | number | null): number | null {
  if (value === null || value === undefined) return null
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return null
  return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric
}

function addDurationByClass(
  baseDate: Date,
  durationClass: string | undefined,
  durationClasses: ReturnType<typeof useStaticStore.getState>['tariff_duration_classes']
): Date {
  const result = new Date(baseDate.getTime())
  const entry = durationClass ? durationClasses?.[String(durationClass)] : undefined
  const durationSecRaw = entry?.duration_sec
  const durationSec = durationSecRaw ? Number(durationSecRaw) : NaN

  if (Number.isFinite(durationSec) && durationSec > 0) {
    const hourSeconds = 60 * 60
    const daySeconds = 24 * hourSeconds
    const monthSeconds = 30 * daySeconds

    // Месячные: если длительность кратна 30 дням, считаем это месячной сеткой
    if (durationSec >= monthSeconds && durationSec % monthSeconds === 0) {
      const monthsCount = Math.round(durationSec / monthSeconds)
      const withMonths = new Date(result.getTime())
      withMonths.setMonth(withMonths.getMonth() + monthsCount)
      return withMonths
    }

    // Для дневных — прибавляем дни, для часовых — часы
    if (durationSec % daySeconds === 0) {
      const days = Math.round(durationSec / daySeconds)
      const withDays = new Date(result.getTime())
      withDays.setDate(withDays.getDate() + days)
      return withDays
    }
    if (durationSec % hourSeconds === 0) {
      const hours = Math.round(durationSec / hourSeconds)
      const withHours = new Date(result.getTime())
      withHours.setHours(withHours.getHours() + hours)
      return withHours
    }

    // Иначе — прибавляем секунды
    return new Date(result.getTime() + durationSec * 1000)
  }

  return result
}

interface TState {
  currentTeam: TTeam | null
  teams: TTeam[]
  inviteCode: string | null
  carInviteCode: string | null // Новый код из car.json.codes
  isLoading: boolean
  teamSubscription: TSubscription | null
  teamSubscriptions: TSubscription[]
  subscriptionLoading: boolean
  subscriptionLoaded: boolean
  subscriptionCheckedTeamId: string | null
  teamMembers: TTeamMember[]
  teamMembersLoading: boolean
}

interface TStore extends TState {
  // Actions
  createTeam: (data: TCreateTeamRequest) => Promise<string | undefined>
  joinTeam: (data: TJoinTeamRequest) => Promise<boolean>
  getUserTeams: () => Promise<void>
  getTeam: (c_id: string) => Promise<void>
  setCurrentTeam: (team: TTeam | null) => void
  clearTeamState: () => void
  checkTeamSubscription: (c_id: string, force?: boolean) => Promise<void>
  getTeamAdminId: (team: TTeam) => string
  // Новые методы для работы с car.json.codes
  generateCarInviteCode: (data: TGenerateCarInviteCodeRequest) => Promise<string | undefined>
  joinByCarCode: (data: TJoinByCarCodeRequest) => Promise<boolean>
  getCarInviteCodes: (c_id: string) => Promise<Record<string, any>>
  fetchTeamMembers: (c_id: string) => Promise<void>
  createSubscription: (
    sendData: { tariff: string },
    paymentData: { sum: string; currency?: string; payment_service?: string }
  ) => Promise<string>
  createPayment: (sendData: {
    subs_id: string
    sum: string
    currency?: string
    payment_service?: string
    tariff?: string
  }) => Promise<string>
  changeSubscription: (payload: {
    newTariff: string
    isImmediate: boolean
    amountToPay?: number
    currency?: string
  }) => Promise<string | null>
  checkPaymentStatus: (p_id: string | number) => Promise<boolean>
}

const initialState: TState = {
  currentTeam: null,
  teams: [],
  inviteCode: null,
  carInviteCode: null,
  isLoading: false,
  teamSubscription: null,
  teamSubscriptions: [],
  subscriptionLoading: false,
  subscriptionLoaded: false,
  subscriptionCheckedTeamId: null,
  teamMembers: [],
  teamMembersLoading: false,
}

export const useTeamStore = create(
  devtools(
    persist<TStore>(
      (set, get) => ({
        ...initialState,

        /**
         * Создание новой команды
         * @returns c_id созданной команды
         */
        createTeam: data =>
          tryCatch({
            callback: async () => {
              set({ isLoading: true })

              const { data: responseData } = await teamService.createTeam({
                name: data.name,
                description: data.description,
              })

              // Получаем c_id из ответа - может быть в created_car или напрямую в data
              const c_id = String(responseData.data?.created_car?.c_id || responseData.data?.c_id)

              if (!c_id || c_id === 'undefined' || c_id === 'null') {
                console.error('No c_id in response:', responseData)
                throw { status: 'error', message: 'Failed to get team ID from response' }
              }

              // Получаем полные данные команды
              const { data: teamData } = await teamService.getTeam(c_id)

              // API может вернуть car как объект { "117": {...} } или напрямую
              const carData = teamData.data?.car
              let newTeam: TTeam | null = null

              // Если car это объект с ID-ключами, берём нужную команду
              if (carData && typeof carData === 'object' && !Array.isArray(carData)) {
                // Проверяем, является ли это объектом с числовыми ключами
                const carDataObj = carData as unknown as Record<string, TTeam>
                if (carDataObj[c_id]) {
                  newTeam = carDataObj[c_id]
                } else if ('c_id' in carData) {
                  // Если это напрямую объект команды
                  newTeam = carData as TTeam
                }
              }

              if (!newTeam) {
                throw { status: 'error', message: 'Failed to get team data' }
              }

              // Нормализуем команду: маппим details в c_details, если c_details отсутствует
              const teamAny = newTeam as any
              if (!newTeam.c_details && teamAny.details) {
                newTeam.c_details = teamAny.details as TTeamDetails
              }

              // Извлекаем group_invite_code из команды (приоритет: details, потом c_details)
              const inviteCodeFromTeam =
                teamAny?.details?.group_invite_code || newTeam?.c_details?.group_invite_code || null

              set({
                currentTeam: newTeam,
                teams: [...get().teams, newTeam],
                inviteCode: inviteCodeFromTeam,
                isLoading: false,
              })

              // Создаём первый код приглашения только если разрешено (коды хранятся в car.details.codes)
              if (data.allowInviteCodes !== false) {
                try {
                  await get().generateCarInviteCode({ c_id })
                  await get().getTeam(c_id)
                } catch (e) {
                  console.warn('[createTeam] Не удалось создать первый код приглашения:', e)
                }
              }

              return c_id
            },
            onFinally: () => set({ isLoading: false }),
          }),

        /**
         * Присоединение к существующей команде по коду
         * @returns true если успешно
         */
        joinTeam: data =>
          tryCatch({
            callback: async () => {
              set({ isLoading: true })

              const { data: responseData } = await teamService.joinTeam(data)

              if (responseData.data.success && responseData.data.c_id) {
                // Получаем данные команды после присоединения
                const { data: teamData } = await teamService.getTeam(responseData.data.c_id)

                let joinedTeam = teamData.data.car as TTeam

                // Нормализуем команду: маппим details в c_details, если c_details отсутствует
                const teamAny = joinedTeam as any
                if (!joinedTeam.c_details && teamAny.details) {
                  joinedTeam = { ...joinedTeam, c_details: teamAny.details as TTeamDetails }
                }

                // Извлекаем group_invite_code из команды
                const inviteCodeFromTeam =
                  teamAny?.details?.group_invite_code || joinedTeam?.c_details?.group_invite_code || null

                set({
                  currentTeam: joinedTeam,
                  teams: [...get().teams, joinedTeam],
                  inviteCode: inviteCodeFromTeam,
                  isLoading: false,
                })

                return true
              }

              return false
            },
            onFinally: () => set({ isLoading: false }),
          }),

        /**
         * Получение списка команд пользователя
         */
        getUserTeams: () =>
          tryCatch({
            callback: async () => {
              set({ isLoading: true })

              // Получаем ID текущего пользователя
              const currentUserId = localStorage.getItem('u_id')
              if (!currentUserId) return
              const { data } = await teamService.getUserTeams(currentUserId)

              // API возвращает объект car: { "36": {...}, "117": {...} }
              // Конвертируем в массив команд
              const carData = data.data?.car
              
              let allCars: TTeam[] = []

              if (Array.isArray(carData)) {
                allCars = carData
              } else if (carData && typeof carData === 'object') {
                // Если это объект с ключами-ID
                const carsObj = carData as unknown as Record<string, TTeam>
                allCars = Object.values(carsObj)
              }

              // Фильтруем: только команды где текущий пользователь в массиве u_id (если есть)
              const teams: TTeam[] = currentUserId
                ? allCars.filter(car => {
                    // Проверяем различные варианты структуры данных
                    const userIds = (car as unknown as { u_id?: string[] | string })?.u_id
                    if (Array.isArray(userIds)) {
                      return userIds.includes(currentUserId)
                    }
                    return true // Если структура неожиданная, включаем все команды
                  })
                : allCars

              // Нормализуем команды: маппим details в c_details
              const normalizedTeams = teams.map(team => {
                const teamAny = team as any
                if (!team.c_details && teamAny.details) {
                  return { ...team, c_details: teamAny.details as TTeamDetails }
                }
                return team
              })

              const selectedTeam = get().currentTeam || normalizedTeams[0] || null

              // Извлекаем group_invite_code из команды (car)
              // Приоритет: сначала details.group_invite_code (как в реальном API), потом c_details.group_invite_code
              // НЕ используем ref_code пользователя - это реферальный код, не код команды
              const selectedTeamAny = selectedTeam as any
              const inviteCodeFromTeam =
                selectedTeamAny?.details?.group_invite_code || selectedTeam?.c_details?.group_invite_code || null

              set({
                teams,
                // Если текущая команда не установлена, выбираем первую
                currentTeam: selectedTeam,
                // Извлекаем код приглашения из текущей команды, если есть
                inviteCode: inviteCodeFromTeam,
                isLoading: false,
              })
            },
            onFinally: () => set({ isLoading: false }),
          }),

        /**
         * Получение данных конкретной команды
         */
        getTeam: c_id =>
          tryCatch({
            callback: async () => {
              set({ isLoading: true })

              const { data } = await teamService.getTeam(c_id)

              // API может вернуть car как объект { "117": {...} } или напрямую
              const carData = data.data?.car
              let team: TTeam | null = null

              if (carData && typeof carData === 'object' && !Array.isArray(carData)) {
                // Проверяем, является ли это объектом с ID-ключами
                const carDataObj = carData as unknown as Record<string, TTeam>
                if (carDataObj[c_id]) {
                  team = carDataObj[c_id]
                } else if ('c_id' in carData) {
                  // Если это напрямую объект команды
                  team = carData as TTeam
                }
              } else if (Array.isArray(carData)) {
                // Если это массив, ищем команду по c_id
                team = carData.find(t => String(t.c_id) === String(c_id)) || null
              }

              if (!team) {
                throw { status: 'error', message: `Team with ID ${c_id} not found` }
              }

              // Нормализуем команду: маппим details в c_details, если c_details отсутствует
              // API возвращает details, но тип TTeam использует c_details
              const teamAny = team as any
              if (!team.c_details && teamAny.details) {
                team.c_details = teamAny.details as TTeamDetails
              }

              // Извлекаем group_invite_code из команды (car)
              // Приоритет: сначала details.group_invite_code (как в реальном API), потом c_details.group_invite_code
              // НЕ используем ref_code пользователя - это реферальный код, не код команды
              const inviteCodeFromTeam = teamAny.details?.group_invite_code || team.c_details?.group_invite_code || null

              // Обновляем команду в списке
              const teams = get().teams.map(t => (String(t.c_id) === String(c_id) ? team! : t))

              set({
                teams,
                currentTeam: String(get().currentTeam?.c_id) === String(c_id) ? team : get().currentTeam,
                inviteCode: inviteCodeFromTeam,
                isLoading: false,
              })
            },
            onFinally: () => set({ isLoading: false }),
          }),

        /**
         * Установка текущей команды
         */
        setCurrentTeam: team => {
          // Нормализуем команду: маппим details в c_details, если c_details отсутствует
          const teamAny = team as any
          if (team && !team.c_details && teamAny.details) {
            team.c_details = teamAny.details as TTeamDetails
          }

          // Извлекаем group_invite_code из команды (car)
          // Приоритет: сначала details.group_invite_code (как в реальном API), потом c_details.group_invite_code
          // НЕ используем ref_code пользователя - это реферальный код, не код команды
          const inviteCodeFromTeam = teamAny?.details?.group_invite_code || team?.c_details?.group_invite_code || null

          const prevTeamId = get().currentTeam?.c_id ? String(get().currentTeam?.c_id) : null
          const nextTeamId = team?.c_id ? String(team.c_id) : null
          const teamChanged = prevTeamId !== nextTeamId

          set({
            currentTeam: team,
            inviteCode: inviteCodeFromTeam,
            ...(teamChanged ? { teamSubscription: null, subscriptionCheckedTeamId: null } : {}),
          })
        },

        /**
         * Очистка состояния (при выходе из системы)
         */
        clearTeamState: () => {
          set(initialState)
        },

        /**
         * Получение ID администратора команды
         */
        getTeamAdminId: (team: TTeam) => {
          if (team.admin_id) return String(team.admin_id)
          if (team.u_id && Array.isArray(team.u_id) && team.u_id.length > 0) return String(team.u_id[0])
          return ''
        },

        /**
         * Проверка подписки команды
         * Получает подписку администратора команды
         */
        checkTeamSubscription: (c_id, force = false) =>
          tryCatch({
            callback: async () => {
              // Проверяем, не идет ли уже загрузка для этой команды
              const currentLoading = get().subscriptionLoading
              const checkedTeamId = get().subscriptionCheckedTeamId

              // Если уже идет загрузка или подписка уже загружена для этой команды, пропускаем
              if (currentLoading) {
                return
              }

              // Если подписка уже загружена для текущей команды, пропускаем
              if (!force && checkedTeamId && String(checkedTeamId) === String(c_id)) {
                return
              }

              // Начало загрузки подписки для команды c_id
              set({ subscriptionLoading: true, subscriptionCheckedTeamId: null })

              // 1. Получить команду: Команда из teams или currentTeam
              let team = get().teams.find(t => String(t.c_id) === String(c_id)) || get().currentTeam

              if (!team || String(team.c_id) !== String(c_id)) {
                // Команда не найдена, загружаем с сервера
                // Если команды нет в списке, загружаем её
                await get().getTeam(c_id)
                team = get().teams.find(t => String(t.c_id) === String(c_id)) || get().currentTeam
              }

              if (!team || String(team.c_id) !== String(c_id)) {
                // Команда не найдена после загрузки
                throw { status: 'error', message: 'Team not found' }
              }

              // 2. Определить администратора
              // Определяем администратора команды
              const adminId = get().getTeamAdminId(team)

              if (!adminId || adminId === '') {
                // Admin ID не найден или пустой
                throw { status: 'error', message: 'Admin ID not found' }
              }

              // 3. Получить подписку администратора
              // Запрос подписки администратора, adminId
              try {
                const response = await ApiService.getUserSubscription(adminId)

                // Проверяем разные варианты структуры ответа
                const data = response.data || response
                const subscriptions = (data?.data?.subscription ||
                  (data as any)?.subscription ||
                  (response.data as any)?.subscription ||
                  []) as TSubscription[]

                if (!subscriptions || subscriptions.length === 0) {
                  // Подписок не найдено, устанавливаем null
                  set({
                    teamSubscription: null,
                    teamSubscriptions: [],
                    subscriptionLoading: false,
                    subscriptionLoaded: true,
                    subscriptionCheckedTeamId: String(c_id),
                  })
                  return
                }

                // 4. Найти активную подписку
                const subscriptionToShow = subscriptions?.find(sub => sub.paid)

                // 5. Сохранить в store
                set({
                  teamSubscription: subscriptionToShow || null,
                  teamSubscriptions: subscriptions,
                  subscriptionLoading: false,
                  subscriptionLoaded: true,
                  subscriptionCheckedTeamId: String(c_id),
                })
              } catch (apiError) {
                console.error('[checkTeamSubscription] Ошибка при запросе к API:', apiError)
                throw apiError
              }
            },
            onError: err => {
              console.error('[checkTeamSubscription] Ошибка в tryCatch:', err)
              console.error('[checkTeamSubscription] Детали ошибки:', JSON.stringify(err, null, 2))
              set({ subscriptionCheckedTeamId: String(c_id) })
            },
            onFinally: () => {
              set({ subscriptionLoading: false })
            },
          }),

        /**
         * Генерация кода приглашения в car.json.codes
         * Создает новый код в структуре codes машины
         */
        generateCarInviteCode: data =>
          tryCatch({
            callback: async () => {
              set({ isLoading: true })

              const response = await teamService.generateCarInviteCode(data)

              if (response.data?.code) {
                set({ carInviteCode: response.data.code })

                // Обновляем данные команды
                await get().getTeam(data.c_id)

                return response.data.code
              }

              return undefined
            },
            onError: err => {
              console.error(err, 'err generateCarInviteCode')
              // set({ error: err.message || 'Ошибка генерации кода' })
            },
            onFinally: () => set({ isLoading: false }),
          }),

        /**
         * Присоединение к машине по коду через шаблон
         */
        joinByCarCode: data =>
          tryCatch({
            callback: async () => {
              set({ isLoading: true })
              const response = await teamService.joinByCarCode(data)

              const responseData = response.data as any
              const affected = responseData?.data?.affected_rows ?? responseData?.affected_rows
              const httpOk = response.status === 200
              const explicitSuccess =
                responseData?.status === 'success' ||
                (typeof affected === 'number' && affected > 0) ||
                responseData?.data?.success === true
              // Основной API может вернуть 200 с телом [] — считаем успехом
              const success = explicitSuccess || (httpOk && responseData?.status !== 'error')

              if (success) {
                const { data: teamData } = await teamService.getTeam(data.c_id)
                const rawCar = teamData?.data?.car
                let joinedTeam: TTeam
                if (Array.isArray(rawCar)) {
                  joinedTeam = rawCar[0] as TTeam
                } else if (rawCar && typeof rawCar === 'object' && data.c_id in rawCar) {
                  joinedTeam = (rawCar as unknown as Record<string, TTeam>)[data.c_id]
                } else {
                  joinedTeam = rawCar as TTeam
                }
                const teamAny = joinedTeam as any
                if (joinedTeam && !joinedTeam.c_details && teamAny?.details) {
                  joinedTeam = { ...joinedTeam, c_details: teamAny.details as TTeamDetails }
                }
                set({
                  currentTeam: joinedTeam,
                  teams: [...get().teams, joinedTeam],
                  isLoading: false,
                })
                return true
              }

              console.warn('[joinByCarCode store] Ответ не считается успешным — success=false')
              return false
            },
            onFinally: () => set({ isLoading: false }),
          }),

        /**
         * Получение всех кодов приглашения машины
         */
        getCarInviteCodes: c_id =>
          tryCatch({
            callback: async () => {
              const codes = await teamService.getCarInviteCodes(c_id)
              return codes
            },
          }),

        /**
         * Загрузка списка участников команды.
         * 1) Пробуем POST /car/{c_id}/members.
         * 2) Если пусто или ошибка — берём свежий car через getTeam(c_id) и используем car.u_id (массив id участников).
         */
        fetchTeamMembers: c_id =>
          tryCatch({
            callback: async () => {
              set({ teamMembersLoading: true })
              let list: TTeamMember[] = []
              try {
                const res = await teamService.getTeamMembers(c_id)
                const raw = (res as any)?.data ?? res
                const data = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : null
                const dataArray = Array.isArray(raw) ? raw : (data?.data ?? data?.members)
                if (Array.isArray(dataArray) && dataArray.length > 0) {
                  const first = dataArray[0]
                  if (first && typeof first === 'object' && ('u_id' in first || 'id' in first)) {
                    list = dataArray.map((u: any) => ({
                      u_id: String(u?.u_id ?? u?.id ?? ''),
                      u_name: u?.u_name ?? u?.name ?? '',
                      u_email: u?.u_email ?? u?.email ?? '',
                      u_role: u?.u_role ?? u?.role ?? '',
                      joined_at: u?.joined_at,
                    }))
                  }
                }
                if (list.length === 0 && data) {
                  if (Array.isArray(data?.data?.members)) {
                    list = data.data.members
                  } else if (Array.isArray(data?.members)) {
                    list = data.members
                  }
                }
                if (list.length === 0 && data?.data?.user && typeof data.data.user === 'object') {
                  list = Object.entries(data.data.user).map(([id, u]: [string, any]) => ({
                    u_id: String(id),
                    u_name: u?.u_name ?? u?.name ?? '',
                    u_email: u?.u_email ?? u?.email ?? '',
                    u_role: u?.u_role ?? u?.role ?? '',
                    joined_at: u?.joined_at,
                  }))
                } else if (data?.user && typeof data.user === 'object') {
                  list = Object.entries(data.user).map(([id, u]: [string, any]) => ({
                    u_id: String(id),
                    u_name: u?.u_name ?? u?.name ?? '',
                    u_email: u?.u_email ?? u?.email ?? '',
                    u_role: u?.u_role ?? u?.role ?? '',
                    joined_at: u?.joined_at,
                  }))
                }
              } catch (e) {
                console.warn('[fetchTeamMembers] getTeamMembers ошибка:', e)
                list = []
              }
              if (list.length === 0) {
                try {
                  const teamRes = await teamService.getTeam(c_id)
                  const rawCar = (teamRes as any)?.data?.data?.car ?? (teamRes as any)?.data?.car
                  const car = rawCar && typeof rawCar === 'object' && c_id in rawCar ? rawCar[c_id] : rawCar
                  const uIdRaw = car?.u_id
                  const uIds: string[] = Array.isArray(uIdRaw)
                    ? uIdRaw.map(String)
                    : uIdRaw && typeof uIdRaw === 'object'
                      ? Object.values(uIdRaw).map(String)
                      : []
                  list = uIds.map(id => ({
                    u_id: id,
                    u_name: '',
                    u_email: '',
                    u_role: '',
                    joined_at: undefined,
                  }))
                } catch {
                  list = []
                }
              }

              set({ teamMembers: list })
            },
            onFinally: () => set({ teamMembersLoading: false }),
          }),

        createSubscription: (sendData, paymentData) =>
          tryCatch({
            callback: async () => {
              const res = await ApiService.createSubscription(sendData)

              const returnUrl =
                typeof window !== 'undefined'
                  ? `${window.location.origin}/profile?tab=subscription&payment_return=1`
                  : undefined

              let paymentResponse
              try {
                paymentResponse = await ApiService.createPayment({
                  ...paymentData,
                  subs_id: res.data.data.subs_id,
                  appUrl: returnUrl,
                })
              } catch (err) {
                try {
                  await ApiService.deleteSubscriptionBySubsId(res.data.data.subs_id)
                } catch (cleanupError) {
                  console.error('[createSubscription] Не удалось удалить подписку после ошибки оплаты:', cleanupError)
                }
                throw err
              }

              if (typeof window !== 'undefined') {
                sessionStorage.setItem('pendingPaymentId', String(paymentResponse.data.data.p_id))
                sessionStorage.setItem('pendingPaymentTariff', String(sendData.tariff))
              }

              return paymentResponse.data.data.confirmation_url
            },
          }),

        createPayment: sendData =>
          tryCatch({
            callback: async () => {
              const returnUrl =
                typeof window !== 'undefined'
                  ? `${window.location.origin}/profile?tab=subscription&payment_return=1`
                  : undefined

              const { tariff, ...paymentPayload } = sendData as any
              const { data } = await ApiService.createPayment({ ...paymentPayload, appUrl: returnUrl } as any)

              if (typeof window !== 'undefined') {
                sessionStorage.setItem('pendingPaymentId', String(data.data.p_id))
                if (tariff) {
                  sessionStorage.setItem('pendingPaymentTariff', String(tariff))
                }
              }

              return data.data.confirmation_url
            },
          }),

        changeSubscription: payload =>
          tryCatch({
            callback: async () => {
              const { newTariff, isImmediate, amountToPay = 0, currency = 'RUB' } = payload
              const { tariffs, tariff_duration_classes } = useStaticStore.getState()

              // Создаём новую подписку с новым тарифом
              const res = await ApiService.createSubscription({
                tariff: newTariff,
              })

              const loadPaymentsForSubscriptions = async (): Promise<TPayment[]> => {
                const rawIds = get().teamSubscriptions.flatMap(subscription => {
                  const pId = subscription?.p_id
                  if (Array.isArray(pId)) return pId
                  if (pId != null) return [pId]
                  return []
                })

                const ids = rawIds.map(id => String(id)).filter(Boolean)
                if (ids.length === 0) return []

                const results = await Promise.allSettled(ids.map(id => ApiService.getPayments(id)))
                const items = results.flatMap(result => {
                  if (result.status !== 'fulfilled') return []
                  return result.value?.data?.data?.payment || []
                })

                const unique = new Map<string, TPayment>()
                items.forEach(item => {
                  if (item?.p_id != null) unique.set(String(item.p_id), item)
                })
                return Array.from(unique.values())
              }

              let recalculatedAmountToPay = amountToPay
              let recalculatedCurrency = currency
              let overpaymentAmount = 0
              let recalculatedEndDate: number | null = null

              if (isImmediate) {
                try {
                  const currentSubscription = get().teamSubscription
                  const payments = await loadPaymentsForSubscriptions()
                  const calculation = calculateTariffChange(
                    currentSubscription,
                    newTariff,
                    tariffs,
                    tariff_duration_classes,
                    payments
                  )

                  if (calculation) {
                    recalculatedAmountToPay = calculation.amountToPay ?? amountToPay
                    recalculatedCurrency = calculation.currency || currency
                    recalculatedEndDate = calculation.newEndDate ?? null

                    const newTariffMeta = tariffs?.[newTariff]
                    if (newTariffMeta) {
                      let newPrice = Number(newTariffMeta.price)
                      if (isYearlyTariff(newTariff)) {
                        newPrice = newPrice * (1 - YEARLY_DISCOUNT)
                      }
                      overpaymentAmount = Math.max(0, Math.round((calculation.creditAmount || 0) - newPrice))
                    }
                  }
                } catch (err) {
                  console.error('[changeSubscription] Ошибка пересчёта переплаты:', err)
                }
              }

              // Если мгновенная смена и требуется доплата, создаём платёж
              if (isImmediate && recalculatedAmountToPay > 0) {
                const returnUrl =
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/profile?tab=subscription&payment_return=1`
                    : undefined

                const paymentResponse = await ApiService.createPayment({
                  subs_id: res.data.data.subs_id,
                  sum: String(recalculatedAmountToPay),
                  currency: recalculatedCurrency,
                  payment_service: '1',
                  appUrl: returnUrl,
                })

                if (typeof window !== 'undefined') {
                  sessionStorage.setItem('pendingPaymentId', String(paymentResponse.data.data.p_id))
                  sessionStorage.setItem('pendingPaymentTariff', String(newTariff))                  
                }

                return paymentResponse.data.data.confirmation_url
              }

              // Если мгновенная смена без доплаты, но есть переплата — учитываем её сразу
              if (isImmediate && overpaymentAmount > 0 && recalculatedEndDate) {
                const returnUrl =
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/profile?tab=subscription&payment_return=1`
                    : undefined

                const paymentResponse = await ApiService.createPayment({
                  subs_id: res.data.data.subs_id,
                  sum: String(SUMM_FOR_CHANGE_TARIF),
                  currency: recalculatedCurrency,
                  payment_service: '1',
                  appUrl: returnUrl,
                })

                if (typeof window !== 'undefined') {
                  sessionStorage.setItem('pendingPaymentId', String(paymentResponse.data.data.p_id))
                  sessionStorage.setItem('pendingPaymentTariff', String(newTariff))
                  sessionStorage.setItem('pendingPaymentEndDate', String(recalculatedEndDate))
                }

                return paymentResponse.data.data.confirmation_url

                // await ApiService.updateUserSubscription(String(res.data.data.subs_id), String(recalculatedEndDate))
                
              }

              // Если отложенная смена или доплата не требуется, обновляем подписку
              const c_id = get().currentTeam?.c_id
              if (c_id) {
                await get().checkTeamSubscription(String(c_id), true)
              }

              return null
            },
          }),

        checkPaymentStatus: p_id =>
          tryCatch({
            callback: async () => {
              const { data } = await ApiService.getPayments(p_id)
              const payment = data?.data?.payment?.[0]
              if (!payment) {
                return false
              }

              const status = String(payment.payment_status || '').toLowerCase()
              const isSucceeded = status === '6' || status === 'succeeded'

              if (isSucceeded) {
                if (typeof window !== 'undefined') {
                  const pendingTariff = sessionStorage.getItem('pendingPaymentTariff')
                  const tariff = pendingTariff || get().teamSubscription?.tariff
                  const subs_id =
                    payment?.subs_id || get().teamSubscription?.subs_id || get().teamSubscriptions?.[0]?.subs_id

                  if (tariff && subs_id) {
                    try {
                      // Получаем длительность тарифа для расчёта end_date
                      const { tariffs, tariff_duration_classes } = useStaticStore.getState()
                      const durationClass = tariffs?.[tariff]?.duration_class

                      // Загружаем актуальные данные подписки с сервера
                      let list: TSubscription[] = []
                      try {
                        const currentTeam = get().currentTeam
                        const adminId = currentTeam ? get().getTeamAdminId(currentTeam) : ''
                        if (adminId) {
                          const response = await ApiService.getUserSubscription(adminId)
                          const data = response.data || response
                          const subscriptions = (data?.data?.subscription ||
                            (data as any)?.subscription ||
                            (response.data as any)?.subscription ||
                            []) as TSubscription[]
                          if (Array.isArray(subscriptions)) {
                            list = subscriptions
                          }
                        }
                      } catch (err) {
                        console.error('[checkPaymentStatus] Не удалось загрузить подписки с сервера:', err)
                      }

                      if (!list.length) {
                        const localList = get().teamSubscriptions?.length
                          ? get().teamSubscriptions
                          : get().teamSubscription
                            ? [get().teamSubscription]
                            : []
                        list = localList.filter((sub): sub is TSubscription => !!sub)
                      }

                      // Ищем подписку, для которой обновляем end_date
                      // Приоритет 1: подписка с тем же subs_id, что и в платеже
                      // Приоритет 2: подписка с последним end_date (для продления)
                      const targetSubscription = list.find(sub => String(sub.subs_id) === String(subs_id)) ||
                        [...list]
                          .filter(sub => !!sub?.end_date && Number(sub.end_date) !== 0)
                          .sort((a, b) => (parseApiTimestamp(b?.end_date) || 0) - (parseApiTimestamp(a?.end_date) || 0))[0]

                      // Определяем базовую дату для расчёта end_date
                      const now = new Date()
                      const latestEndDateMs = targetSubscription ? parseApiTimestamp(targetSubscription.end_date) : null
                      const latestStartDateMs = targetSubscription ? parseApiTimestamp(targetSubscription.start_date) : null
                      
                      // Проверяем, является ли это продлением (подписка с тем же subs_id и end_date в будущем)
                      const isRenewal = targetSubscription && 
                        String(targetSubscription.subs_id) === String(subs_id) &&
                        latestEndDateMs && 
                        Number(targetSubscription.end_date) !== 0 &&
                        latestEndDateMs > Date.now()

                      // Для продления: от текущего end_date
                      // Для новой подписки (смена тарифа): от start_date
                      // Для истёкшей: от текущей даты
                      const baseDate = isRenewal
                        ? new Date(latestEndDateMs)
                        : latestStartDateMs
                          ? new Date(latestStartDateMs)
                          : now

                      // Рассчитываем новую end_date
                      const calculatedEndDate = addDurationByClass(baseDate, durationClass, tariff_duration_classes)
                      const endDateUnix = Math.floor(calculatedEndDate.getTime() / 1000)

                      // Обновляем дату окончания подписки
                      const paymentSum = Number(payment?.sum)
                      const paymentCurrency = String(payment?.currency || '').toUpperCase()
                      const isOneRubPayment = paymentSum === 1 && (!paymentCurrency || paymentCurrency === 'RUB')
                      const pendingEndDate =
                        typeof window !== 'undefined' ? sessionStorage.getItem('pendingPaymentEndDate') : null

                      if (isOneRubPayment && pendingEndDate) {
                        const targetSubsId = payment?.subs_id || subs_id
                        await ApiService.updateUserSubscription(String(targetSubsId), String(pendingEndDate))
                      } else {
                        await ApiService.updateUserSubscription(String(subs_id), String(endDateUnix))
                      }
                    } catch (editError) {
                      console.error('[checkPaymentStatus] Ошибка при обновлении подписки:', editError)
                    }
                  }
                  sessionStorage.removeItem('pendingPaymentTariff')
                  sessionStorage.removeItem('pendingPaymentEndDate')
                }

                const c_id = get().currentTeam?.c_id
                if (c_id) {
                  // Перезагружаем подписку с сервера
                  await get().checkTeamSubscription(String(c_id), true)
                }
              }

              return isSucceeded
            },
          }),
      }),
      {
        name: 'team-storage',
        // @ts-expect-error - Zustand persist partialize type inference issue
        partialize: (state: TStore) => ({
          currentTeam: state.currentTeam,
          teams: state.teams,
          inviteCode: state.inviteCode,
          carInviteCode: state.carInviteCode,
          isLoading: false,
          teamSubscription: null, // Не сохраняем подписку в localStorage, проверяем при загрузке
          subscriptionLoading: false,
          subscriptionCheckedTeamId: null,
        }),
      }
    )
  )
)
