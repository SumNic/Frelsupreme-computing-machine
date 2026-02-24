'use client'

import { useEffect, useMemo, useRef } from 'react'
import { usePathname } from 'next/navigation'
import { useTeamStore } from '../store/team.store'
import { useUserStore } from '../store/user.store'
import { TSubscription } from '../types/user.types'
import { TTeam } from '../types/team.types'
import { FREE_TRIAL_DAYS } from '../config/subscription.config'

export interface TeamSubscriptionStatus {
  subscription: TSubscription | null
  isActive: boolean
  daysLeft: number
  isTrial: boolean
  isResolved: boolean
  isAdmin: boolean
  isLoading: boolean
}

function parseSubscriptionDate(rawValue: string | null | undefined): Date | null {
  if (!rawValue) return null

  const numericValue = Number(rawValue)
  if (!Number.isNaN(numericValue) && Number.isFinite(numericValue)) {
    const timestamp = numericValue < 1_000_000_000_000 ? numericValue * 1000 : numericValue
    const date = new Date(timestamp)
    return Number.isNaN(date.getTime()) ? null : date
  }

  const parsed = new Date(rawValue)
  return Number.isNaN(parsed.getTime()) ? null : parsed
}

function calculateDaysLeftByDate(date: Date): number {
  const now = new Date()
  const diffMs = date.getTime() - now.getTime()
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  return Math.max(0, diffDays)
}

/**
 * Расчет дней до окончания подписки
 */
function calculateDaysLeft(endDate: string): number {
  const expiry = parseSubscriptionDate(endDate)
  if (!expiry) return 0
  return calculateDaysLeftByDate(expiry)
}

/**
 * Проверка активности подписки
 */
function isSubscriptionActive(subscription: TSubscription | null): boolean {
  if (!subscription) return false
  if (!subscription.paid) return false
  if (!subscription.end_date) return false

  const endDate = parseSubscriptionDate(subscription.end_date)
  if (!endDate) return false
  const now = new Date()
  return endDate > now
}

/**
 * Проверка прав администратора
 * Глобальный админ: u_role === "4"
 * Администратор команды: admin_id === u_id
 */
function canManageSubscription(user: { u_id: string; u_role: string } | null, teamAdminId: string | null): boolean {
  if (!user) return false

  // Глобальный администратор (u_role = "4") может управлять подписками всех команд
  if (user.u_role === '4') {
    return true
  }

  // Администратор команды может управлять подпиской своей команды
  if (teamAdminId && teamAdminId === String(user.u_id)) {
    return true
  }

  return false
}

function getTeamStartDate(team: TTeam | null): Date | null {
  if (!team) return null

  const candidates: unknown[] = [
    team.created_at,
    (team as unknown as { timestamp_created?: string | number }).timestamp_created,
    (team as unknown as { c_created_at?: string | number }).c_created_at,
    (team.c_details as { created_at?: string | number } | undefined)?.created_at,
    (team.c_details as { timestamp_created?: string | number } | undefined)?.timestamp_created,
  ]

  for (const value of candidates) {
    const parsed = parseSubscriptionDate(value ? String(value) : undefined)
    if (parsed) return parsed
  }

  if (typeof window === 'undefined' || !team.c_id) return null

  const storageKey = `team_trial_start_${team.c_id}`
  const storedValue = sessionStorage.getItem(storageKey)
  const storedDate = parseSubscriptionDate(storedValue || undefined)
  if (storedDate) return storedDate

  const now = new Date()
  sessionStorage.setItem(storageKey, String(now.getTime()))
  return now
}

/**
 * Хук для проверки подписки команды
 * Автоматически проверяет подписку при изменении текущей команды
 */
export function useTeamSubscription(): TeamSubscriptionStatus {
  const currentTeam = useTeamStore(state => state.currentTeam)
  const teamSubscription = useTeamStore(state => state.teamSubscription)
  const subscriptionLoading = useTeamStore(state => state.subscriptionLoading)
  const subscriptionCheckedTeamId = useTeamStore(state => state.subscriptionCheckedTeamId)
  const checkTeamSubscription = useTeamStore(state => state.checkTeamSubscription)
  const getTeamAdminId = useTeamStore(state => state.getTeamAdminId)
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
    const hasPaidSubscription = isSubscriptionActive(teamSubscription)
    const subscriptionDaysLeft = teamSubscription?.end_date ? calculateDaysLeft(teamSubscription.end_date) : 0

    const teamStartDate = getTeamStartDate(currentTeam)
    const trialEndDate = teamStartDate
      ? new Date(teamStartDate.getTime() + FREE_TRIAL_DAYS * 24 * 60 * 60 * 1000)
      : null
    const trialDaysLeft = trialEndDate ? calculateDaysLeftByDate(trialEndDate) : 0
    const isTrial = !hasPaidSubscription && trialDaysLeft > 0
    const isActive = hasPaidSubscription || isTrial
    const daysLeft = hasPaidSubscription ? subscriptionDaysLeft : trialDaysLeft
    const currentTeamId = currentTeam?.c_id ? String(currentTeam.c_id) : ''
    const isResolved = !currentTeamId || subscriptionCheckedTeamId === currentTeamId

    // Используем getTeamAdminId для правильного определения администратора
    const adminId = currentTeam ? getTeamAdminId(currentTeam) : null
    // Проверяем права: глобальный админ (u_role=4) или администратор команды
    const isAdmin = canManageSubscription(user, adminId)

    return {
      subscription: teamSubscription,
      isActive,
      daysLeft,
      isTrial,
      isResolved,
      isAdmin,
      isLoading: subscriptionLoading,
    }
  }, [teamSubscription, currentTeam, user, subscriptionLoading, getTeamAdminId, subscriptionCheckedTeamId])

  return status
}
