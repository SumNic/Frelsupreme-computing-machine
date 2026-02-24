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
import { TSubscription } from '../types/user.types'
import ApiService from '../api/ibronevik.service'
import { useStaticStore } from './static.store'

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
  generateInviteCode: (c_id: string) => Promise<string | undefined>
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
  editSubscription: (payload: { subs_id: string | number; tariff: string }) => Promise<void>
  deleteSubscription: (subs_id: string | number) => Promise<void>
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

              const { data } = await teamService.getUserTeams()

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

              // Получаем ID текущего пользователя
              const currentUserId = localStorage.getItem('u_id')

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
         * Получение кода приглашения с бэкенда
         * Код должен быть в c_details.group_invite_code (или другом поле, нужно уточнить у бэка)
         */
        generateInviteCode: c_id =>
          tryCatch({
            callback: async () => {
              const { data } = await teamService.generateInviteCode(c_id)

              // Обновляем данные команды
              await get().getTeam(c_id)

              // Возвращаем group_invite_code из обновленной команды
              // Приоритет: сначала details.group_invite_code (как в реальном API), потом c_details.group_invite_code
              // НЕ используем ref_code пользователя - это реферальный код, не код команды
              const updatedTeam = get().currentTeam
              const updatedTeamAny = updatedTeam as any
              const codeFromTeam =
                updatedTeamAny?.details?.group_invite_code ||
                updatedTeam?.c_details?.group_invite_code ||
                (typeof data.invite_code === 'string' ? data.invite_code : undefined)

              if (codeFromTeam && typeof codeFromTeam === 'string') {
                set({ inviteCode: codeFromTeam })
                return codeFromTeam
              }

              return undefined
            },
          }),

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
              const currentTeam = get().currentTeam
              const checkedTeamId = get().subscriptionCheckedTeamId

              // Если уже идет загрузка или подписка уже загружена для этой команды, пропускаем
              if (currentLoading) {
                console.log('[checkTeamSubscription] Загрузка уже идет, пропускаем')
                return
              }

              // Если подписка уже загружена для текущей команды, пропускаем
              if (!force && checkedTeamId && String(checkedTeamId) === String(c_id)) {
                console.log('[checkTeamSubscription] Подписка уже загружена для этой команды, пропускаем')
                return
              }

              console.log('[checkTeamSubscription] Начало загрузки подписки для команды c_id:', c_id)
              set({ subscriptionLoading: true, subscriptionCheckedTeamId: null })

              // 1. Получить команду
              let team = get().teams.find(t => String(t.c_id) === String(c_id)) || get().currentTeam
              console.log('[checkTeamSubscription] Команда из teams или currentTeam:', team)

              if (!team || String(team.c_id) !== String(c_id)) {
                console.log('[checkTeamSubscription] Команда не найдена, загружаем с сервера')
                // Если команды нет в списке, загружаем её
                await get().getTeam(c_id)
                team = get().teams.find(t => String(t.c_id) === String(c_id)) || get().currentTeam
                console.log('[checkTeamSubscription] Команда после загрузки:', team)
              }

              if (!team || String(team.c_id) !== String(c_id)) {
                console.error('[checkTeamSubscription] Команда не найдена после загрузки')
                throw { status: 'error', message: 'Team not found' }
              }

              // 2. Определить администратора
              console.log('[checkTeamSubscription] Определяем администратора команды')
              const adminId = get().getTeamAdminId(team)
              console.log('[checkTeamSubscription] Полученный adminId:', adminId)

              if (!adminId || adminId === '') {
                console.error('[checkTeamSubscription] Admin ID не найден или пустой')
                throw { status: 'error', message: 'Admin ID not found' }
              }

              // 3. Получить подписку администратора
              console.log('[checkTeamSubscription] Запрос подписки администратора, adminId:', adminId)
              try {
                const response = await ApiService.getUserSubscription(adminId)
                console.log('[checkTeamSubscription] Полный ответ от API:', response)
                console.log('[checkTeamSubscription] response.data:', response.data)
                console.log('[checkTeamSubscription] Структура ответа:', JSON.stringify(response, null, 2))

                // Проверяем разные варианты структуры ответа
                const data = response.data || response
                const subscriptions = (data?.data?.subscription ||
                  (data as any)?.subscription ||
                  (response.data as any)?.subscription ||
                  []) as TSubscription[]
                console.log('[checkTeamSubscription] Массив подписок:', subscriptions)
                console.log(
                  '[checkTeamSubscription] Тип subscriptions:',
                  Array.isArray(subscriptions) ? 'массив' : typeof subscriptions
                )
                console.log('[checkTeamSubscription] Количество подписок:', subscriptions?.length || 0)

                if (!subscriptions || subscriptions.length === 0) {
                  console.log('[checkTeamSubscription] Подписок не найдено, устанавливаем null')
                  set({
                    teamSubscription: null,
                    teamSubscriptions: [],
                    subscriptionLoading: false,
                    subscriptionCheckedTeamId: String(c_id),
                  })
                  return
                }

                // 4. Найти активную подписку (или просто взять первую, если активной нет)
                // Показываем все подписки, не только активные
                const activeSubscription = subscriptions.find(sub => {
                  if (!sub.end_date || !sub.paid) return false
                  const numericValue = Number(sub.end_date)
                  const parsedDate =
                    !Number.isNaN(numericValue) && Number.isFinite(numericValue)
                      ? new Date(numericValue < 1_000_000_000_000 ? numericValue * 1000 : numericValue)
                      : new Date(sub.end_date)
                  if (Number.isNaN(parsedDate.getTime())) return false
                  const now = new Date()
                  return parsedDate > now
                })
                // Если активной нет, берем последнюю подписку
                const subscriptionToShow = activeSubscription || subscriptions[subscriptions.length - 1]
                console.log('[checkTeamSubscription] Выбранная подписка для отображения:', subscriptionToShow)

                // 5. Сохранить в store
                set({
                  teamSubscription: subscriptionToShow || null,
                  teamSubscriptions: subscriptions,
                  subscriptionLoading: false,
                  subscriptionCheckedTeamId: String(c_id),
                })
                console.log('[checkTeamSubscription] Подписка сохранена в store')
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
              console.log('[checkTeamSubscription] onFinally вызван')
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
              console.error(err, 'err 5')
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
              console.log('[joinByCarCode store] Вход: c_id=', data.c_id, 'code=', data.code)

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

              console.log(
                '[joinByCarCode store] Ответ API: HTTP',
                response.status,
                'data=',
                responseData,
                'affected_rows=',
                affected,
                'explicitSuccess=',
                explicitSuccess,
                'success=',
                success
              )

              if (success) {
                console.log('[joinByCarCode store] Успех — загружаем getTeam(', data.c_id, ')')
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

                console.log(
                  '[joinByCarCode store] Команда добавлена в стор, currentTeam=',
                  joinedTeam?.c_id ?? joinedTeam
                )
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
                if (list.length > 0) {
                  console.log(
                    '[fetchTeamMembers] getTeamMembers вернул участников:',
                    list.length,
                    list.map(m => m.u_id)
                  )
                } else {
                  console.log('[fetchTeamMembers] getTeamMembers пустой или неожиданный формат, raw=', raw)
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
                  console.log('[fetchTeamMembers] fallback из getTeam car.u_id:', uIds.length, uIds)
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

        editSubscription: payload =>
          tryCatch({
            callback: async () => {
              const { tariffs, tariff_duration_classes } = useStaticStore.getState()
              const durationClass = tariffs?.[payload.tariff]?.duration_class

              const list = get().teamSubscriptions?.length
                ? get().teamSubscriptions
                : get().teamSubscription
                  ? [get().teamSubscription]
                  : []
              const latestSubscription = [...list]
                .filter(sub => !!sub?.end_date)
                .sort((a, b) => (parseApiTimestamp(b?.end_date) || 0) - (parseApiTimestamp(a?.end_date) || 0))[0]

              const now = new Date()
              const latestEndDateMs = parseApiTimestamp(latestSubscription?.end_date)
              const latestStartDateMs = parseApiTimestamp(latestSubscription?.start_date)
              const hasEndDate = latestEndDateMs && Number(latestSubscription?.end_date) !== 0
              const baseDate = hasEndDate
                ? new Date(latestEndDateMs)
                : latestStartDateMs
                  ? new Date(latestStartDateMs)
                  : now
              const calculatedEndDate = addDurationByClass(baseDate, durationClass, tariff_duration_classes)
              const endDateUnix = Math.floor(calculatedEndDate.getTime() / 1000)

              await ApiService.updateUserSubscription(String(payload.subs_id), String(endDateUnix))

              const c_id = get().currentTeam?.c_id
              if (c_id) {
                await get().checkTeamSubscription(String(c_id), true)
              }
            },
          }),

        deleteSubscription: subs_id =>
          tryCatch({
            callback: async () => {
              await ApiService.deleteSubscriptionBySubsId(String(subs_id))

              const c_id = get().currentTeam?.c_id
              if (c_id) {
                await get().checkTeamSubscription(String(c_id), true)
              }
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
                  if (tariff) {
                    try {
                      if (subs_id) {
                        await get().editSubscription({ subs_id, tariff })
                      }
                    } catch (editError) {
                      console.error('[checkPaymentStatus] Ошибка при обновлении подписки:', editError)
                    }
                  }
                  sessionStorage.removeItem('pendingPaymentTariff')
                }

                const c_id = get().currentTeam?.c_id
                if (c_id) {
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
