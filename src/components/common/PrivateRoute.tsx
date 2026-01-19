"use client"

import { useRouter, usePathname } from 'next/navigation'
import { ReactNode, useEffect, useState } from "react"
import { useUserStore } from "@/shared/store/user.store"
import { useTeamStore } from "@/shared/store/team.store"
import { useTeamSubscription } from "@/shared/hooks/useTeamSubscription"
import styles from './PrivateRoute.module.css'

interface PrivateRouteProps {
  children: ReactNode
}

// Fallback переводы для предупреждения о подписке
const getWarningText = (days: number) => {
  return `Ваша подписка истекает через ${days} дней. Продлите для сохранения доступа.`
}

const PrivateRoute = ({ children }: PrivateRouteProps) => {
  const router = useRouter()
  const pathname = usePathname()

  const user = useUserStore(state => state.user)
  const teams = useTeamStore(state => state.teams)
  
  // Используем хук для проверки подписки команды (только для предупреждения)
  const { isActive, daysLeft } = useTeamSubscription()
  
  const [showWarning, setShowWarning] = useState(false)

  // Проверка авторизации
  useEffect(() => {
    if (user === null) {
      router.push('/')
    }
  }, [user, router])

  // Проверка наличия команды
  useEffect(() => {
    if (!user) return

    const isLoading = useTeamStore.getState().isLoading
    const hasTeams = teams.length > 0

    // Если команды не загружены, загружаем их с сервера
    if (!hasTeams && !isLoading) {
      useTeamStore.getState().getUserTeams()
        .then(() => {
          // После загрузки проверяем результат
          const updatedTeams = useTeamStore.getState().teams
          
          if (updatedTeams.length === 0) {
            // Команд действительно нет - редиректим на team-setup (если еще не там)
            if (pathname !== '/team-setup') {
            router.push('/team-setup')
          }
          } else {
            // Команды есть - если мы на team-setup, редиректим в офис
            if (pathname === '/team-setup') {
              router.push('/office')
            }
          }
        })
        .catch(() => {
          // При ошибке не редиректим, чтобы не зациклиться
          console.warn('Failed to load teams, staying on current page')
        })
    } else if (hasTeams && pathname === '/team-setup') {
      // Если команды есть, но мы на странице team-setup - редиректим в офис
      router.push('/office')
    } else if (!hasTeams && pathname !== '/team-setup' && !isLoading) {
      // Если команд нет, но мы не на team-setup - редиректим туда
      router.push('/team-setup')
    }
  }, [user, teams.length, router, pathname])


  // Управление предупреждением о подписке (отдельно от редиректов)
  useEffect(() => {
    // Не показываем предупреждение на странице профиля
    if (pathname?.startsWith('/profile')) {
      setShowWarning(false)
      return
    }

    // Показываем предупреждение за 7 дней до окончания (только на защищенных роутах)
    const protectedRoutes = ['/office', '/user']
    const isProtectedRoute = protectedRoutes.some(route => pathname?.startsWith(route))

    if (isProtectedRoute && isActive && daysLeft !== null && daysLeft <= 7 && daysLeft > 0) {
      setShowWarning(true)
    } else {
      setShowWarning(false)
    }
  }, [pathname, isActive, daysLeft])

  // ПРОВЕРКА ПОДПИСКИ ОТКЛЮЧЕНА - разрешаем просмотр данных даже без подписки
  // Взаимодействие с бэком будет ограничено на стороне бэкенда

  if (!user) {
    return null
  }

  return (
    <>
      {showWarning && daysLeft !== null && (
        <div className={styles.subscriptionWarning}>
          <div className={styles.warningContent}>
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
              <path d="M12 9v4"/>
              <path d="M12 17h.01"/>
            </svg>
            <span>{getWarningText(daysLeft)}</span>
            <button 
              className={styles.warningButton}
              onClick={() => router.push('/profile?tab=subscription')}
            >
              Продлить сейчас
            </button>
            <button 
              className={styles.warningClose}
              onClick={() => setShowWarning(false)}
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18"/>
                <path d="m6 6 12 12"/>
              </svg>
            </button>
          </div>
        </div>
      )}
      {children}
    </>
  )
}

export { PrivateRoute }