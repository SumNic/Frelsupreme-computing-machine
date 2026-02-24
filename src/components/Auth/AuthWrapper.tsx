'use client'

import { usePathname, useRouter } from 'next/navigation'
import { ReactNode, useEffect } from 'react'
import { useUserStore } from '@/shared/store/user.store'
import { useTeamStore } from '@/shared/store/team.store'
import { useStaticStore } from '@/shared/store/static.store'

const AuthWrapper = ({ children }: { children: ReactNode }) => {
  const pathname = usePathname()
  const router = useRouter()

  useEffect(() => {
    const token = localStorage.getItem('token')
    const u_hash = localStorage.getItem('u_hash')
    const u_id = localStorage.getItem('u_id')
    const publicPaths = ['/', '/login', '/registration', '/forgot-password']
    const noAutoRedirectPaths = ['/login', '/registration']

    // Проверяем наличие токенов
    if (token && u_hash) {
      // Пытаемся загрузить данные пользователя с сервера
      useUserStore
        .getState()
        .getUser()
        .then(async () => {
          // Успешно загрузили пользователя - токен валиден
          if (publicPaths.includes(pathname) && !noAutoRedirectPaths.includes(pathname)) {
            // Проверяем наличие команд перед редиректом
            try {
              await useTeamStore.getState().getUserTeams()
              const teams = useTeamStore.getState().teams

              if (teams.length === 0) {
                // Команд нет - редиректим на team-setup
                router.push('/team-setup')
              } else {
                // ПРОВЕРКА ПОДПИСКИ ОТКЛЮЧЕНА - всегда редиректим в офис
                router.push('/office')
              }
            } catch {
              // При ошибке загрузки команд редиректим на team-setup
              router.push('/team-setup')
            }
          }
        })
        .catch(error => {
          // Если токен невалиден или истек
          console.warn('Token validation failed, clearing auth data:', error)

          // Очищаем невалидные токены
          localStorage.removeItem('token')
          localStorage.removeItem('u_hash')
          localStorage.removeItem('u_id')

          // Очищаем состояние пользователя и команд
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
          useTeamStore.getState().clearTeamState()

          // Редиректим на логин только если не на публичной странице
          if (!publicPaths.includes(pathname)) {
            router.push('/login')
          }
        })
    } else {
      // Токенов нет в localStorage - возможно, они были очищены при жесткой перезагрузке
      // Очищаем состояние на всякий случай
      if (!token || !u_hash) {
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
        useTeamStore.getState().clearTeamState()
      }

      // Редиректим на главную или логин
      if (!publicPaths.includes(pathname)) {
        router.push('/')
      }
    }

    useStaticStore.getState().getSiteStatic()
  }, [router, pathname])

  return children
}

export { AuthWrapper }
