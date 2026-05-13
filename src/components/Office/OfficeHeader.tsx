'use client'

import { useState, useEffect } from 'react'
import LanguageSwitcher from '@/components/common/LanguageSwitcher'
import UserDropdown from './UserDropdown'
import Header from '@/components/common/Header'
import DateRangeDropdown from '../common/DateRangeDropdown'
import TeamSelector from './TeamSelector'
import { useUserStore } from '@/shared/store/user.store'
import { useOfficeStore } from '@/shared/store/office.store'
import { useTeamStore } from '@/shared/store/team.store'

export default function OfficeHeader() {
  const userStore = useUserStore(state => state.user)
  const getUserTeams = useTeamStore(state => state.getUserTeams)
  const currentTeam = useTeamStore(state => state.currentTeam)

  const getDefaultWeekRange = () => {
    const now = new Date()
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
    const start = new Date(end)
    start.setDate(end.getDate() - 6)
    start.setHours(0, 0, 0, 0)
    return { from: start, to: end }
  }

  const [range, setRange] = useState<{ from: Date | undefined; to: Date | undefined }>(() => getDefaultWeekRange())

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
    // no persistence: always reset to default on reload
  }

  // Если пользователь залогинен, логотип ведет на /office, иначе на главную
  const logoLink = userStore ? '/office' : '/'

  return (
    <>
      <Header logoLink={logoLink}>
        <TeamSelector />
        <DateRangeDropdown dateRange={range} onDateRangeChange={chooseEventsRange} />
        <LanguageSwitcher />
        <UserDropdown user={userStore} />
      </Header>
    </>
  )
}
