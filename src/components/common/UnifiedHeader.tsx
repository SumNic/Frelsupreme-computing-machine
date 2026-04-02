'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useUserStore } from '@/shared/store/user.store'
import LanguageSwitcher from './LanguageSwitcher'
import UserDropdown from '../Office/UserDropdown'
import TeamSelector from '../Office/TeamSelector'
import DateRangeDropdown from '../common/DateRangeDropdown'
import { useOfficeStore } from '@/shared/store/office.store'
import { useTeamStore } from '@/shared/store/team.store'

export default function UnifiedHeader() {
  const t = useTranslations('landing')
  const tTabs = useTranslations('tabs')
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const user = useUserStore(state => state.user)
  const isAuthenticated = !!user?.u_id

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const officeNavItems = [
    { value: 'overview', label: tTabs('overview'), href: '/office?tab=overview' },
    { value: 'users', label: tTabs('users'), href: '/office?tab=users' },
    { value: 'settings', label: tTabs('settings'), href: '/office?tab=settings' },
  ]

  const activeTab = searchParams.get('tab') || 'overview'

  // Office-specific state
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
          <Link href={logoLink} className="flex items-center">
            <picture>
              <source media="(max-width: 480px)" srcSet="/ctrldesk-logo-mobile.jpg" />
              <Image
                src="/ctrldesk-logo-desktop.jpg"
                alt="CtrlDesk — программа мониторинга рабочего времени"
                width={152}
                height={80}
                priority
                className="h-12 w-auto sm:h-14"
              />
            </picture>
          </Link>

          {/* Desktop Navigation - only for authenticated users */}
          {isAuthenticated && (
            <nav className="hidden md:flex items-center gap-1">
              {officeNavItems.map((item) => {
                const isActive = activeTab === item.value

                return (
                  <Link
                    key={item.value}
                    href={item.href}
                    className={`px-4 py-2 text-sm font-medium rounded-lg transition ${
                      isActive ? 'text-primary' : 'text-foreground hover:bg-muted'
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
                  {officeNavItems.map((item) => {
                    const isActive = activeTab === item.value
                    return (
                      <Link
                        key={item.value}
                        href={item.href}
                        className={`px-4 py-2 text-sm font-medium rounded-lg transition ${
                          isActive ? 'text-primary hover:bg-muted' : 'text-foreground hover:bg-muted'
                        }`}
                        onClick={() => setMobileMenuOpen(false)}
                      >
                        {item.label}
                      </Link>
                    )
                  })}
                    <TeamSelector />
                </>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}
