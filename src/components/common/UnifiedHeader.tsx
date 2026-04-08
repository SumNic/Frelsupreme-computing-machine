'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useUserStore } from '@/shared/store/user.store'
import LanguageSwitcher from './LanguageSwitcher'
import UserDropdown from '../Office/UserDropdown'
import TeamSelector from '../Office/TeamSelector'
import DateRangeDropdown from '../common/DateRangeDropdown'
import { useOfficeStore } from '@/shared/store/office.store'
import { useTeamStore } from '@/shared/store/team.store'
import { Logo } from './Logo'

export default function UnifiedHeader() {
  const t = useTranslations('landing')
  const router = useRouter()
  const pathname = usePathname()
  const user = useUserStore(state => state.user)
  const isAuthenticated = !!user?.u_id

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  // Навигация для авторизованных пользователей
  const officeNavItems = [
    { value: 'home', label: 'Главная', href: '/' },
    { value: 'office', label: 'Кабинет', href: '/office' },
  ]

  const activeTab = pathname === '/office' ? 'office' : 'home'

  // Office-specific state
  const getUserTeams = useTeamStore(state => state.getUserTeams)
  const currentTeam = useTeamStore(state => state.currentTeam)
  const queryEvents = useOfficeStore(state => state.queryEvents)
  const getDefaultWeekRange = () => {
    const now = new Date()
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
    const start = new Date(end)
    start.setDate(end.getDate() - 6)
    start.setHours(0, 0, 0, 0)
    return { from: start, to: end }
  }

  const [range, setRange] = useState<{ from: Date | undefined; to: Date | undefined }>(() => {
    try {
      const raw = sessionStorage.getItem('officeDateRange')
      if (!raw) return getDefaultWeekRange()
      const parsed = JSON.parse(raw)
      return {
        from: parsed?.from ? new Date(parsed.from) : getDefaultWeekRange().from,
        to: parsed?.to ? new Date(parsed.to) : getDefaultWeekRange().to,
      }
    } catch {
      return getDefaultWeekRange()
    }
  })

  const isSameRange = (a: { from?: Date; to?: Date }, b: { from?: Date; to?: Date }) => {
    const aFrom = a.from ? a.from.getTime() : null
    const aTo = a.to ? a.to.getTime() : null
    const bFrom = b.from ? b.from.getTime() : null
    const bTo = b.to ? b.to.getTime() : null
    return aFrom === bFrom && aTo === bTo
  }

  useEffect(() => {
    if (!queryEvents.start && !queryEvents.end) return
    const nextRange = { from: queryEvents.start, to: queryEvents.end }
    if (!isSameRange(range, nextRange)) {
      setRange(nextRange)
    }
  }, [queryEvents.start, queryEvents.end])

  const logError = (prefix: string, error: unknown) => {
    const msg =
      error && typeof error === 'object' && 'message' in error ? (error as { message?: string }).message : String(error)
    const safe = msg && msg !== '{}' && msg !== '[object Object]' && msg !== 'undefined'
    if (safe) console.error(prefix, msg)
  }

  // Load user teams when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      getUserTeams().catch(error => logError('[UnifiedHeader] Ошибка при загрузке команд:', error))
    }
  }, [getUserTeams, isAuthenticated])

  // Load overview data when team or date range changes
  useEffect(() => {
    if (!isAuthenticated || !currentTeam?.c_id) return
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
          console.error('[UnifiedHeader] Ошибка при загрузке данных обзора:', msg)
        }
      })
  }, [currentTeam?.c_id, isAuthenticated])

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
        .catch(error => logError('[UnifiedHeader] Ошибка при загрузке данных обзора:', error))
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

  // Logo link depends on authentication
  const logoLink = '/'

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-border">
      <div className="max-w-6xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          {/* Logo */}
          <Logo href={logoLink} className="flex items-center" />

          {/* Desktop Navigation - only for authenticated users */}
          {isAuthenticated && (
            <nav className="hidden md:flex items-center gap-1">
              {officeNavItems.map(item => {
                const isActive = activeTab === item.value

                return (
                  <Link
                    key={item.value}
                    href={item.href}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition ${
                      isActive ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          )}

          {/* Mobile menu button */}
          {isAuthenticated && (
            <button
              className="md:hidden p-2 text-foreground hover:bg-muted rounded-lg transition"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {mobileMenuOpen ? <path d="M18 6 6 18M6 6l12 12" /> : <path d="M4 12h16M4 6h16M4 18h16" />}
              </svg>
            </button>
          )}

          {/* Desktop actions */}
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <div className="hidden md:block">
                  <TeamSelector />
                </div>
                <DateRangeDropdown dateRange={range} onDateRangeChange={chooseEventsRange} />
                <LanguageSwitcher />
                <UserDropdown user={user} />
              </>
            ) : (
              <>
                <LanguageSwitcher />
                <Link
                  href="/login"
                  className="px-2 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium text-foreground hover:bg-muted rounded-full transition"
                >
                  {t('header.login')}
                </Link>

                <Link
                  href="/registration"
                  className="px-2 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium text-primary-foreground bg-primary hover:bg-primary/90 rounded-full transition"
                >
                  {t('header.signup')}
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile Navigation Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-4 pb-2 border-t border-border pt-2">
            <nav className="flex flex-col">
              {isAuthenticated && (
                <>
                  {officeNavItems.map(item => {
                    const isActive = activeTab === item.value
                    return (
                      <Link
                        key={item.value}
                        href={item.href}
                        className={`px-4 py-2 text-sm font-medium rounded-lg transition ${
                          isActive ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'
                        }`}
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        {item.label}
                      </Link>
                    )
                  })}
                  <div className="px-4 py-2">
                    <TeamSelector />
                  </div>
                </>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}
