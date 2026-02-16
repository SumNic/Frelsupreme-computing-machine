import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import ApiService from '../api/ibronevik.service'
import { tryCatch } from '../utils/tryCatch'
import { TLoginRequest, TRegisterRequest, TRemindRequest } from '../types/api.types'
import { useUserStore } from './user.store'
import { useTeamStore } from './team.store'

interface TState {}

interface TStore extends TState {
  register: (formData: TRegisterRequest) => Promise<void>
  login: (formData: TLoginRequest) => Promise<void>
  remindPassword: (formData: TRemindRequest) => Promise<void>
  logout: () => void
}

const initialState: TState = {}

export const useAuthStore = create(
  devtools<TStore>(set => ({
    ...initialState,

    register: formData =>
      tryCatch({
        callback: async () => {
          const { data } = await ApiService.register(formData)

          // Сохраняем u_id после регистрации
          if (data.u_id) {
            localStorage.setItem('u_id', String(data.u_id))
          }

          // Если в ответе есть токены (при передаче параметра st), сохраняем их
          if (data.token && data.u_hash) {
            localStorage.setItem('token', data.token)
            localStorage.setItem('u_hash', data.u_hash)
          }
        },
      }),

    remindPassword: formData =>
      tryCatch({
        callback: async () => {
          await ApiService.remind(formData)
        },
      }),

    login: formData =>
      tryCatch({
        callback: async () => {
          console.log('[login] Начало процесса логина')

          // ВАЖНО: Сначала очищаем старые токены и состояние, чтобы избежать конфликтов
          console.log('[login] Очистка старых токенов...')
          const oldToken = localStorage.getItem('token')
          const oldHash = localStorage.getItem('u_hash')
          const oldUid = localStorage.getItem('u_id')
          console.log('[login] Старые значения:', {
            token: oldToken ? 'есть' : 'нет',
            hash: oldHash ? 'есть' : 'нет',
            uid: oldUid || 'нет',
          })

          localStorage.removeItem('token')
          localStorage.removeItem('u_hash')
          localStorage.removeItem('u_id')

          // Проверяем, что токены действительно удалены
          const tokenAfterClear = localStorage.getItem('token')
          const hashAfterClear = localStorage.getItem('u_hash')
          if (tokenAfterClear || hashAfterClear) {
            console.error('[login] ОШИБКА: Токены не были очищены!', { token: tokenAfterClear, hash: hashAfterClear })
            // Пытаемся очистить еще раз
            localStorage.clear()
          }
          console.log('[login] Токены очищены, проверка:', {
            token: localStorage.getItem('token'),
            hash: localStorage.getItem('u_hash'),
          })

          // Очищаем состояние пользователя перед новым логином
          useUserStore.getState().saveUserData({
            u_id: '',
            u_email: '',
            u_name: '',
            u_middle: null,
            u_family: '',
            u_role: '',
            u_phone: '',
            u_photo: '',
            u_city: '',
            u_details: null,
          })

          try {
            console.log('[login] Отправка запроса на /auth...')
            const { data } = await ApiService.login(formData)
            console.log('[login] Ответ от /auth:', { hasAuthHash: !!data.auth_hash, hasAuthUser: !!data.auth_user })

            if (!data.auth_hash) {
              throw new Error('auth_hash не получен от сервера')
            }

            // ВАЖНО: auth_hash должен быть использован в течение 10 секунд
            // Отправляем запрос сразу после получения auth_hash
            console.log('[login] Отправка запроса на /token/authorized с auth_hash...')
            console.log('[login] Время получения auth_hash:', new Date().toISOString())
            const startTime = Date.now()
            const res = await ApiService.token(data.auth_hash)
            const elapsedTime = Date.now() - startTime
            console.log('[login] Запрос /token/authorized выполнен за', elapsedTime, 'мс')
            console.log('[login] Ответ от /token/authorized:', {
              hasToken: !!res.data.data.token,
              hasHash: !!res.data.data.u_hash,
            })

            if (!res.data.data.token || !res.data.data.u_hash) {
              throw new Error('Токены не получены от сервера')
            }

            // Сохраняем новые токены
            console.log('[login] Сохранение новых токенов...')
            localStorage.setItem('token', res.data.data.token)
            localStorage.setItem('u_hash', res.data.data.u_hash)

            // Используем u_id из auth_user ответа token (если есть), иначе из login ответа
            const u_id = res.data.auth_user?.u_id || data.auth_user?.u_id
            if (!u_id) {
              throw new Error('u_id не получен от сервера')
            }
            localStorage.setItem('u_id', u_id)

            console.log('[login] Токены сохранены, загрузка профиля пользователя...')
            // Загружаем полный профиль через getUser(), который использует /user/{u_id} и содержит u_city
            await useUserStore.getState().getUser()
            console.log('[login] Логин успешно завершен')
          } catch (error: any) {
            console.error('[login] Ошибка при логине:', error)

            // При ошибке логина очищаем все токены и состояние
            localStorage.removeItem('token')
            localStorage.removeItem('u_hash')
            localStorage.removeItem('u_id')

            // Пробрасываем ошибку дальше для обработки в UI
            const errorMessage = error?.message || error?.data?.message || 'Ошибка при входе'
            const finalMessage = Array.isArray(errorMessage) ? errorMessage.join(', ') : errorMessage
            console.error('[login] Финальное сообщение об ошибке:', finalMessage)
            throw new Error(finalMessage)
          }
        },
      }),

    logout: () => {
      // Очищаем токены
      localStorage.removeItem('token')
      localStorage.removeItem('u_hash')
      localStorage.removeItem('u_id')

      // Очищаем состояние пользователя
      useUserStore.getState().saveUserData({
        u_id: '',
        u_email: '',
        u_name: '',
        u_middle: null,
        u_family: '',
        u_role: '',
        u_phone: '',
        u_photo: '',
        u_city: '',
        u_details: null,
      })

      // Очищаем состояние команд
      useTeamStore.getState().clearTeamState()

      // Очищаем persist хранилище Zustand
      try {
        // Zustand persist использует ключ 'user-storage' для user.store
        const persistKeys = ['user-storage']
        persistKeys.forEach(key => {
          try {
            localStorage.removeItem(key)
          } catch (e) {
            console.warn(`Failed to remove ${key}:`, e)
          }
        })
      } catch (e) {
        console.warn('Failed to clear persist storage:', e)
      }

      window.location.replace('/')
    },
  }))
)
