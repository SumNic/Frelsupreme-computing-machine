import { create } from 'zustand'
import { devtools, persist } from 'zustand/middleware'
import teamService from '../api/team.service'
import { tryCatch } from '../utils/tryCatch'
import { TCreateTeamRequest, TJoinTeamRequest, TTeam, TTeamDetails } from '../types/team.types'
import { TSubscription } from '../types/user.types'
import ApiService from '../api/ibronevik.service'
import { useUserStore } from './user.store'

interface TState {
  currentTeam: TTeam | null
  teams: TTeam[]
  inviteCode: string | null
  isLoading: boolean
  teamSubscription: TSubscription | null
  subscriptionLoading: boolean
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
  checkTeamSubscription: (c_id: string) => Promise<void>
  getTeamAdminId: (team: TTeam) => string
}

const initialState: TState = {
  currentTeam: null,
  teams: [],
  inviteCode: null,
  isLoading: false,
  teamSubscription: null,
  subscriptionLoading: false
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
        createTeam: (data) => tryCatch({
          callback: async () => {
            set({ isLoading: true })

            const { data: responseData } = await teamService.createTeam(data)
            
            // Получаем c_id из ответа - может быть в created_car или напрямую в data
            const c_id = String(
              responseData.data?.created_car?.c_id || 
              responseData.data?.c_id
            )
            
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

            // Используем только данные с сервера, не устанавливаем admin_id локально
            const currentUser = useUserStore.getState().user
            console.log('[createTeam] Созданная команда с сервера:', newTeam)
            console.log('[createTeam] admin_id команды (с сервера):', newTeam.admin_id)
            console.log('[createTeam] u_id текущего пользователя:', currentUser?.u_id)
            
            if (!newTeam.admin_id) {
              console.warn('[createTeam] ВНИМАНИЕ: admin_id не пришел с сервера! Команда может быть создана некорректно.')
            } else {
              console.log('[createTeam] Совпадают?', newTeam.admin_id === String(currentUser?.u_id))
            }

            // Извлекаем group_invite_code из команды (приоритет: details, потом c_details)
            const inviteCodeFromTeam = teamAny?.details?.group_invite_code || 
                                       newTeam?.c_details?.group_invite_code ||
                                       null
            console.log('[createTeam] Извлеченный код приглашения:', inviteCodeFromTeam)

            set({
              currentTeam: newTeam,
              teams: [...get().teams, newTeam],
              inviteCode: inviteCodeFromTeam,
              isLoading: false
            })

            return c_id
          },
          onFinally: () => set({ isLoading: false })
        }),

        /**
         * Присоединение к существующей команде по коду
         * @returns true если успешно
         */
        joinTeam: (data) => tryCatch({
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
              const inviteCodeFromTeam = teamAny?.details?.group_invite_code || 
                                         joinedTeam?.c_details?.group_invite_code ||
                                         null

              set({
                currentTeam: joinedTeam,
                teams: [...get().teams, joinedTeam],
                inviteCode: inviteCodeFromTeam,
                isLoading: false
              })

              return true
            }

            return false
          },
          onFinally: () => set({ isLoading: false })
        }),

        /**
         * Получение списка команд пользователя
         */
        getUserTeams: () => tryCatch({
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
            const inviteCodeFromTeam = selectedTeamAny?.details?.group_invite_code || 
                                       selectedTeam?.c_details?.group_invite_code ||
                                       null
            
            console.log('[getUserTeams] selectedTeam:', selectedTeam)
            console.log('[getUserTeams] Извлеченный код приглашения:', inviteCodeFromTeam)
            
            set({
              teams,
              // Если текущая команда не установлена, выбираем первую
              currentTeam: selectedTeam,
              // Извлекаем код приглашения из текущей команды, если есть
              inviteCode: inviteCodeFromTeam,
              isLoading: false
            })
          },
          onFinally: () => set({ isLoading: false })
        }),

        /**
         * Получение данных конкретной команды
         */
        getTeam: (c_id) => tryCatch({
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

            // Логируем структуру команды для отладки
            console.log('[getTeam] Структура команды:', team)
            console.log('[getTeam] team.c_details:', team.c_details)
            console.log('[getTeam] team.details (raw):', teamAny.details)
            
            // Извлекаем group_invite_code из команды (car)
            // Приоритет: сначала details.group_invite_code (как в реальном API), потом c_details.group_invite_code
            // НЕ используем ref_code пользователя - это реферальный код, не код команды
            const inviteCodeFromTeam = teamAny.details?.group_invite_code || 
                                       team.c_details?.group_invite_code ||
                                       null

            console.log('[getTeam] Извлеченный код приглашения:', inviteCodeFromTeam)

            // Обновляем команду в списке
            const teams = get().teams.map(t =>
              String(t.c_id) === String(c_id) ? team! : t
            )

            set({
              teams,
              currentTeam: String(get().currentTeam?.c_id) === String(c_id) ? team : get().currentTeam,
              inviteCode: inviteCodeFromTeam,
              isLoading: false
            })
          },
          onFinally: () => set({ isLoading: false })
        }),

        /**
         * Установка текущей команды
         */
        setCurrentTeam: (team) => {
          // Нормализуем команду: маппим details в c_details, если c_details отсутствует
          const teamAny = team as any
          if (team && !team.c_details && teamAny.details) {
            team.c_details = teamAny.details as TTeamDetails
          }
          
          // Извлекаем group_invite_code из команды (car)
          // Приоритет: сначала details.group_invite_code (как в реальном API), потом c_details.group_invite_code
          // НЕ используем ref_code пользователя - это реферальный код, не код команды
          const inviteCodeFromTeam = teamAny?.details?.group_invite_code || 
                                     team?.c_details?.group_invite_code ||
                                     null
          
          console.log('[setCurrentTeam] team:', team)
          console.log('[setCurrentTeam] Извлеченный код приглашения:', inviteCodeFromTeam)
          
          set({
            currentTeam: team,
            inviteCode: inviteCodeFromTeam
          })
        },

        /**
         * Получение кода приглашения с бэкенда
         * Код должен быть в c_details.group_invite_code (или другом поле, нужно уточнить у бэка)
         */
        generateInviteCode: (c_id) => tryCatch({
          callback: async () => {
            const { data } = await teamService.generateInviteCode(c_id)

            // Обновляем данные команды
            await get().getTeam(c_id)

            // Возвращаем group_invite_code из обновленной команды
            // Приоритет: сначала details.group_invite_code (как в реальном API), потом c_details.group_invite_code
            // НЕ используем ref_code пользователя - это реферальный код, не код команды
            const updatedTeam = get().currentTeam
            const updatedTeamAny = updatedTeam as any
            const codeFromTeam = updatedTeamAny?.details?.group_invite_code || 
                                  updatedTeam?.c_details?.group_invite_code ||
                                  (typeof data.invite_code === 'string' ? data.invite_code : undefined)

            if (codeFromTeam && typeof codeFromTeam === 'string') {
              set({ inviteCode: codeFromTeam })
              return codeFromTeam
            }

            return undefined
          }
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
          console.log('[getTeamAdminId] team:', team)
          console.log('[getTeamAdminId] team.admin_id:', team.admin_id)
          console.log('[getTeamAdminId] team.u_id:', team.u_id)
          
          // Используем admin_id если есть
          if (team.admin_id) {
            const adminId = String(team.admin_id)
            console.log('[getTeamAdminId] Возвращаем admin_id (как строку):', adminId)
            return adminId
          }
          
          // Если admin_id нет, берем первый элемент из массива u_id (администратор команды)
          if (team.u_id && Array.isArray(team.u_id) && team.u_id.length > 0) {
            const adminId = String(team.u_id[0])
            console.log('[getTeamAdminId] Возвращаем первый u_id из массива (как строку):', adminId)
            return adminId
          }
          
          console.warn('[getTeamAdminId] Не удалось определить admin_id, возвращаем пустую строку')
          console.warn('[getTeamAdminId] team объект:', JSON.stringify(team, null, 2))
          return ''
        },

        /**
         * Проверка подписки команды
         * Получает подписку администратора команды
         */
        checkTeamSubscription: (c_id) => tryCatch({
          callback: async () => {
            // Проверяем, не идет ли уже загрузка для этой команды
            const currentLoading = get().subscriptionLoading
            const currentSubscription = get().teamSubscription
            const currentTeam = get().currentTeam
            
            // Если уже идет загрузка или подписка уже загружена для этой команды, пропускаем
            if (currentLoading) {
              console.log('[checkTeamSubscription] Загрузка уже идет, пропускаем')
              return
            }
            
            // Если подписка уже загружена для текущей команды, пропускаем
            if (currentSubscription && currentTeam && String(currentTeam.c_id) === String(c_id)) {
              console.log('[checkTeamSubscription] Подписка уже загружена для этой команды, пропускаем')
              return
            }
            
            console.log('[checkTeamSubscription] Начало загрузки подписки для команды c_id:', c_id)
            set({ subscriptionLoading: true })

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
              const subscriptions = (data?.data?.subscription || (data as any)?.subscription || (response.data as any)?.subscription || []) as TSubscription[]
              console.log('[checkTeamSubscription] Массив подписок:', subscriptions)
              console.log('[checkTeamSubscription] Тип subscriptions:', Array.isArray(subscriptions) ? 'массив' : typeof subscriptions)
              console.log('[checkTeamSubscription] Количество подписок:', subscriptions?.length || 0)

            if (!subscriptions || subscriptions.length === 0) {
                console.log('[checkTeamSubscription] Подписок не найдено, устанавливаем null')
              set({ teamSubscription: null, subscriptionLoading: false })
              return
            }

              // 4. Найти активную подписку (или просто взять первую, если активной нет)
              // Показываем все подписки, не только активные
            const activeSubscription = subscriptions.find(sub => {
              if (!sub.cancellation_date || !sub.paid) return false
              const endDate = new Date(sub.cancellation_date)
              const now = new Date()
              return endDate > now
            })

              // Если активной нет, берем последнюю подписку
              const subscriptionToShow = activeSubscription || subscriptions[subscriptions.length - 1]
              console.log('[checkTeamSubscription] Выбранная подписка для отображения:', subscriptionToShow)

            // 5. Сохранить в store
            set({ 
                teamSubscription: subscriptionToShow || null,
              subscriptionLoading: false
            })
              console.log('[checkTeamSubscription] Подписка сохранена в store')
            } catch (apiError) {
              console.error('[checkTeamSubscription] Ошибка при запросе к API:', apiError)
              throw apiError
            }
          },
          onError: (err) => {
            console.error('[checkTeamSubscription] Ошибка в tryCatch:', err)
            console.error('[checkTeamSubscription] Детали ошибки:', JSON.stringify(err, null, 2))
          },
          onFinally: () => {
            console.log('[checkTeamSubscription] onFinally вызван')
            set({ subscriptionLoading: false })
          }
        })

      }),
      {
        name: 'team-storage',
        // @ts-expect-error - Zustand persist partialize type inference issue
        partialize: (state: TStore) => ({
          currentTeam: state.currentTeam,
          teams: state.teams,
          inviteCode: state.inviteCode,
          isLoading: false,
          teamSubscription: null, // Не сохраняем подписку в localStorage, проверяем при загрузке
          subscriptionLoading: false
        })
      }
    )
  )
)

