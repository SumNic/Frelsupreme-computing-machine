'use client'

import { useEffect, useMemo, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { useTeamStore } from '../store/team.store'
import { useUserStore } from '../store/user.store'
import { TSubscription } from '../types/user.types'

export interface TeamSubscriptionStatus {
  subscription: TSubscription | null
  isActive: boolean
  daysLeft: number
  isAdmin: boolean
  isLoading: boolean
}

/**
 * Расчет дней до окончания подписки
 */
function calculateDaysLeft(cancellationDate: string): number {
  const now = new Date()
  const expiry = new Date(cancellationDate)
  const diffMs = expiry.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  return Math.max(0, diffDays)
}

/**
 * Проверка активности подписки
 */
function isSubscriptionActive(subscription: TSubscription | null): boolean {
  if (!subscription) return false
  if (!subscription.paid) return false
  if (!subscription.cancellation_date) return false
  
  const endDate = new Date(subscription.cancellation_date)
  const now = new Date()
  return endDate > now
}

/**
 * Хук для проверки подписки команды
 * Автоматически проверяет подписку при изменении текущей команды
 */
export function useTeamSubscription(): TeamSubscriptionStatus {
  const currentTeam = useTeamStore(state => state.currentTeam)
  const teamSubscription = useTeamStore(state => state.teamSubscription)
  const subscriptionLoading = useTeamStore(state => state.subscriptionLoading)
  const checkTeamSubscription = useTeamStore(state => state.checkTeamSubscription)
  const user = useUserStore(state => state.user)
  const pathname = usePathname()
  const lastCheckedTeamId = useRef<string | null>(null)

  // Проверяем подписку при изменении команды
  useEffect(() => {
    // Не проверяем подписку на странице профиля - там своя логика
    if (pathname?.startsWith('/profile')) {
      return
    }
    
    if (!currentTeam?.c_id) {
      lastCheckedTeamId.current = null
      return
    }
    if (subscriptionLoading) return
    
    const teamId = String(currentTeam.c_id)
    
    // Проверяем подписку только если команда изменилась
    if (teamId !== lastCheckedTeamId.current) {
      lastCheckedTeamId.current = teamId
      checkTeamSubscription(teamId).catch(err => {
        console.warn('Failed to check team subscription:', err)
        lastCheckedTeamId.current = null // Сбрасываем при ошибке
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTeam?.c_id, pathname]) // Добавляем pathname чтобы не проверять на странице профиля

  // Вычисляем статус подписки
  const status = useMemo(() => {
    const isActive = isSubscriptionActive(teamSubscription)
    const daysLeft = teamSubscription?.cancellation_date 
      ? calculateDaysLeft(teamSubscription.cancellation_date)
      : 0
    const isAdmin = currentTeam?.admin_id === user?.u_id

    return {
      subscription: teamSubscription,
      isActive,
      daysLeft,
      isAdmin,
      isLoading: subscriptionLoading
    }
  }, [teamSubscription, currentTeam, user, subscriptionLoading])

  return status
}
