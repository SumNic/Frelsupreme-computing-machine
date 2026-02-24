'use client'

import { useRouter, usePathname } from 'next/navigation'
import { ReactNode, useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { useUserStore } from '@/shared/store/user.store'
import { useTeamStore } from '@/shared/store/team.store'
import { useTeamSubscription } from '@/shared/hooks/useTeamSubscription'
import styles from './PrivateRoute.module.css'

interface PrivateRouteProps {
  children: ReactNode
}

const PrivateRoute = ({ children }: PrivateRouteProps) => {
  const router = useRouter()
  const pathname = usePathname()
  const t = useTranslations()

  const user = useUserStore(state => state.user)
  const teams = useTeamStore(state => state.teams)
  const currentTeam = useTeamStore(state => state.currentTeam)

  const { isActive, daysLeft, isTrial, isAdmin, isResolved, isLoading: subscriptionLoading } = useTeamSubscription()

  const [dismissedWarningPath, setDismissedWarningPath] = useState('')

  // Есть команда = массив не пустой ИЛИ уже выбран currentTeam (важно после join: стор обновился, но teams может ещё не синхронизирован)
  const hasTeam = teams.length > 0 || !!currentTeam?.c_id
  const protectedRoutes = ['/office', '/user']
  const isProtectedRoute = protectedRoutes.some(route => pathname?.startsWith(route))
  const shouldEnforceSubscription = isProtectedRoute && hasTeam
  const shouldBlockForSubscription = shouldEnforceSubscription && isResolved && !subscriptionLoading && !isActive

  // Проверка авторизации
  useEffect(() => {
    if (user === null) {
      router.push('/')
    }
  }, [user, router])

  // Проверка наличия команды
  useEffect(() => {
    if (!user) return

    const hasToken =
      typeof localStorage !== 'undefined' && localStorage.getItem('token') && localStorage.getItem('u_hash')
    const isLoading = useTeamStore.getState().isLoading

    if (!hasTeam && !isLoading) {
      if (hasToken) {
        useTeamStore
          .getState()
          .getUserTeams()
          .then(() => {
            const updatedTeams = useTeamStore.getState().teams
            const updatedCurrent = useTeamStore.getState().currentTeam
            const nowHasTeam = updatedTeams.length > 0 || !!updatedCurrent?.c_id
            if (!nowHasTeam) {
              if (pathname !== '/team-setup') router.push('/team-setup')
            } else {
              if (pathname === '/team-setup') router.replace('/office')
            }
          })
          .catch(() => {
            if (pathname !== '/team-setup') router.push('/team-setup')
          })
      } else if (pathname !== '/team-setup') {
        router.push('/team-setup')
      }
    } else if (hasTeam && pathname === '/team-setup') {
      // Если команда есть (в т.ч. только currentTeam после join), уходим с team-setup в офис
      router.replace('/office')
    } else if (!hasTeam && pathname !== '/team-setup' && !isLoading) {
      router.push('/team-setup')
    }
  }, [user, hasTeam, router, pathname])

  const shouldShowWarning =
    shouldEnforceSubscription &&
    isActive &&
    daysLeft !== null &&
    daysLeft <= 7 &&
    daysLeft > 0 &&
    dismissedWarningPath !== pathname

  if (!user) {
    return null
  }

  if (shouldEnforceSubscription && (!isResolved || subscriptionLoading)) {
    return (
      <div className={styles.subscriptionBlocked}>
        <div className={styles.blockedCard}>
          <p>{t('subscription.checkingStatus')}</p>
        </div>
      </div>
    )
  }

  if (shouldBlockForSubscription) {
    return (
      <div className={styles.subscriptionBlocked}>
        <div className={styles.blockedCard}>
          <h2>{t('subscription.expired')}</h2>
          <p>{isAdmin ? t('subscription.blockedMessage') : t('subscription.blockedMessageManager')}</p>
          {isAdmin && (
            <button className={styles.blockedActionButton} onClick={() => router.push('/profile?tab=subscription')}>
              {t('subscription.paySubscription')}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <>
      {isAdmin && shouldShowWarning && daysLeft !== null && (
        <div className={styles.subscriptionWarning}>
          <div className={styles.warningContent}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
            <span>
              {isTrial
                ? t('subscription.trialExpiringWarning', { days: daysLeft })
                : t('subscription.expiringWarning', { days: daysLeft })}
            </span>
            {isAdmin && (
              <button className={styles.warningButton} onClick={() => router.push('/profile?tab=subscription')}>
                {isTrial ? t('subscription.activateSubscription') : t('subscription.renewNow')}
              </button>
            )}
            <button className={styles.warningClose} onClick={() => setDismissedWarningPath(pathname || '')}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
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
