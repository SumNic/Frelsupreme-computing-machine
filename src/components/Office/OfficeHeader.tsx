'use client'

import { useState, useEffect } from 'react'
import LanguageSwitcher from '@/components/common/LanguageSwitcher'
import UserDropdown from './UserDropdown'
import Header from '@/components/common/Header'
import DateRangeDropdown from '../common/DateRangeDropdown'
import TeamSelector from './TeamSelector'
import { SubscriptionBanner } from '@/components/common/SubscriptionBanner'
import { useUserStore } from '@/shared/store/user.store'
import { useOfficeStore } from '@/shared/store/office.store'
import { useTeamStore } from '@/shared/store/team.store'

export default function OfficeHeader() {
  const userStore = useUserStore(state => state.user)
  const getUserTeams = useTeamStore(state => state.getUserTeams)
  const currentTeam = useTeamStore(state => state.currentTeam)

  const [range, setRange] = useState<{ from: Date | undefined; to: Date | undefined }>(() => {
    try {
      const raw = sessionStorage.getItem('officeDateRange')
      if (!raw) return { from: undefined, to: undefined }
      const parsed = JSON.parse(raw)
      return {
        from: parsed?.from ? new Date(parsed.from) : undefined,
        to: parsed?.to ? new Date(parsed.to) : undefined,
      }
    } catch {
      return { from: undefined, to: undefined }
    }
  })

  const logError = (prefix: string, error: unknown) => {
    const msg =
      error && typeof error === 'object' && 'message' in error ? (error as { message?: string }).message : String(error)
    const safe = msg && msg !== '{}' && msg !== '[object Object]' && msg !== 'undefined'
    if (safe) console.error(prefix, msg)
  }

  // Загружаем команды пользователя при монтировании
  useEffect(() => {
    getUserTeams().catch(error => logError('[OfficeHeader] Ошибка при загрузке команд:', error))
  }, [getUserTeams])

  useEffect(() => {
    if (!currentTeam?.c_id) return
    if (range.from && range.to) {
      useOfficeStore.setState({ queryEvents: { start: range.from, end: range.to } })
    }
    useOfficeStore
      .getState()
      .getOverviewData()
      .catch(error => {
        const msg =
          error && typeof error === 'object' && 'message' in error
            ? (error as { message?: string }).message
            : String(error)
        if (msg && msg !== '{}' && msg !== '[object Object]' && !String(msg).toLowerCase().includes('unauthorized')) {
          console.error('[OverviewContent] Ошибка при загрузке данных обзора:', msg)
        }
      })
  }, [currentTeam?.c_id])

  const chooseEventsRange = ({ from, to }: { from: Date | undefined; to: Date | undefined }) => {
    useOfficeStore.setState({
      queryEvents: {
        start: from,
        end: to,
      },
    })
    if (from && to) {
      useOfficeStore
        .getState()
        .getOverviewData()
        .catch(error => logError('[OfficeHeader] Ошибка при загрузке данных обзора:', error))
    }
    setRange({ from, to })
    try {
      const payload = {
        from: from ? from.toISOString() : null,
        to: to ? to.toISOString() : null,
      }
      sessionStorage.setItem('officeDateRange', JSON.stringify(payload))
    } catch {
      // ignore storage errors
    }
  }

  // Если пользователь залогинен, логотип ведет на /office, иначе на главную
  const logoLink = userStore ? '/office' : '/'

  return (
    <>
      <SubscriptionBanner />
      <Header logoLink={logoLink}>
        <TeamSelector />
        <DateRangeDropdown dateRange={range} onDateRangeChange={chooseEventsRange} />
        <LanguageSwitcher />
        <UserDropdown user={userStore} />
      </Header>
    </>
  )
}
