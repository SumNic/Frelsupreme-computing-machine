'use client'

import { useState, useRef, useEffect } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { useUserStore } from '@/shared/store/user.store'

export default function Header() {
  const t = useTranslations('landing')
  const router = useRouter()
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [currentLocale, setCurrentLocale] = useState(() => {
    if (typeof document === 'undefined') return 'ru'
    const match = document.cookie.match(/(?:^|;\s*)NEXT_LOCALE=([^;]*)/)
    return match ? match[1] : 'ru'
  })
  const wrapperRef = useRef<HTMLDivElement>(null)
  const user = useUserStore(state => state.user)
  const isAuthenticated = !!user?.u_id

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  const changeLanguage = (locale: string) => {
    document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000`
    setCurrentLocale(locale)
    router.refresh()
    setOpen(false)
  }

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-border">
      <div className="max-w-6xl mx-auto px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 sm:gap-8">
            <Link href="/" className="flex items-center">
              <picture>
                <source media="(max-width: 768px)" srcSet="/ctrldesk-logo-mobile.jpg" />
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
            
            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1">
              <Link
                href="/"
                className={`px-4 py-2 text-sm font-medium rounded-lg transition ${
                  pathname === '/'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground hover:bg-muted'
                }`}
              >
                Главная
              </Link>
              {isAuthenticated && (
                <Link
                  href="/office"
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition ${
                    pathname.startsWith('/office')
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:bg-muted'
                  }`}
                >
                  Кабинет
                </Link>
              )}
            </nav>
          </div>
          
          {/* Mobile menu button */}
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
              {mobileMenuOpen ? (
                <path d="M18 6 6 18M6 6l12 12" />
              ) : (
                <path d="M4 12h16M4 6h16M4 18h16" />
              )}
            </svg>
          </button>
          
          <div className="hidden md:flex items-center gap-3 sm:gap-3">
            <div className="relative" ref={wrapperRef}>
              <button
                className="flex items-center gap-1 sm:gap-2 px-2 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm border border-border rounded-full hover:bg-muted transition"
                onClick={() => setOpen(!open)}
              >
                <svg
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4"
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
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                  <path d="M2 12h20" />
                </svg>
                <span>{currentLocale === 'en' ? '🇺🇸' : '🇷🇺'}</span>
                <span className="hidden sm:inline">{currentLocale.toUpperCase()}</span>
              </button>

              {open && (
                <div className="absolute right-0 mt-2 w-40 bg-white border border-border rounded-lg shadow-lg z-50 overflow-hidden">
                  <button
                    className={`w-full flex items-center gap-3 px-4 py-2 text-sm hover:bg-muted transition ${
                      currentLocale === 'ru' ? 'bg-muted text-primary' : 'text-foreground'
                    }`}
                    onClick={() => changeLanguage('ru')}
                  >
                    <span>🇷🇺</span>
                    <span>Русский</span>
                    {currentLocale === 'ru' && <span className="ml-auto">✓</span>}
                  </button>
                  <button
                    className={`w-full flex items-center gap-3 px-4 py-2 text-sm hover:bg-muted transition ${
                      currentLocale === 'en' ? 'bg-muted text-primary' : 'text-foreground'
                    }`}
                    onClick={() => changeLanguage('en')}
                  >
                    <span>🇺🇸</span>
                    <span>English</span>
                    {currentLocale === 'en' && <span className="ml-auto">✓</span>}
                  </button>
                </div>
              )}
            </div>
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
          </div>
        </div>
        
        {/* Mobile Navigation Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-4 pb-4 border-t border-border pt-4">
            <nav className="flex flex-col gap-2">
              <Link
                href="/"
                className={`px-4 py-2 text-sm font-medium rounded-lg transition ${
                  pathname === '/'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-foreground hover:bg-muted'
                }`}
                onClick={() => setMobileMenuOpen(false)}
              >
                Главная
              </Link>
              {isAuthenticated && (
                <Link
                  href="/office"
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition ${
                    pathname.startsWith('/office')
                      ? 'bg-primary text-primary-foreground'
                      : 'text-foreground hover:bg-muted'
                  }`}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Кабинет
                </Link>
              )}
              <div className="flex items-center gap-2 mt-2 pt-2 border-t border-border">
                <div className="relative" ref={wrapperRef}>
                  <button
                    className="flex items-center gap-2 px-3 py-2 text-sm border border-border rounded-lg hover:bg-muted transition w-full justify-start"
                    onClick={() => setOpen(!open)}
                  >
                    <span>{currentLocale === 'en' ? '🇺🇸' : '🇷🇺'}</span>
                    <span>{currentLocale.toUpperCase()}</span>
                  </button>

                  {open && (
                    <div className="absolute left-0 mt-2 w-40 bg-white border border-border rounded-lg shadow-lg z-50 overflow-hidden">
                      <button
                        className={`w-full flex items-center gap-3 px-4 py-2 text-sm hover:bg-muted transition ${
                          currentLocale === 'ru' ? 'bg-muted text-primary' : 'text-foreground'
                        }`}
                        onClick={() => changeLanguage('ru')}
                      >
                        <span>🇷🇺</span>
                        <span>Русский</span>
                        {currentLocale === 'ru' && <span className="ml-auto">✓</span>}
                      </button>
                      <button
                        className={`w-full flex items-center gap-3 px-4 py-2 text-sm hover:bg-muted transition ${
                          currentLocale === 'en' ? 'bg-muted text-primary' : 'text-foreground'
                        }`}
                        onClick={() => changeLanguage('en')}
                      >
                        <span>🇺🇸</span>
                        <span>English</span>
                        {currentLocale === 'en' && <span className="ml-auto">✓</span>}
                      </button>
                    </div>
                  )}
                </div>
                <Link
                  href="/login"
                  className="px-4 py-2 text-sm font-medium text-foreground hover:bg-muted rounded-lg transition"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {t('header.login')}
                </Link>

                <Link
                  href="/registration"
                  className="px-4 py-2 text-sm font-medium text-primary-foreground bg-primary hover:bg-primary/90 rounded-lg transition"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  {t('header.signup')}
                </Link>
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  )
}
