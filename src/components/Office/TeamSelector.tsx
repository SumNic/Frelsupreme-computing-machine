'use client'

import { useState, useRef, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { useTeamStore } from '@/shared/store/team.store'
import { useOfficeStore } from '@/shared/store/office.store'
import styles from './TeamSelector.module.css'

export default function TeamSelector() {
  const t = useTranslations('OfficeHeader')
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const teams = useTeamStore(state => state.teams)
  const currentTeam = useTeamStore(state => state.currentTeam)
  const setCurrentTeam = useTeamStore(state => state.setCurrentTeam)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleSelectTeam = (team: typeof currentTeam) => {
    if (team && team.c_id !== currentTeam?.c_id) {
      setCurrentTeam(team)
      // Перезагружаем данные при смене команды
      useOfficeStore
        .getState()
        .getOverviewData()
        .catch(error => {
          console.error('[TeamSelector] Ошибка при загрузке данных обзора:', error)
        })
    }
    setIsOpen(false)
  }

  // Хелпер для получения имени команды (может быть в c_name или c_details.team_name)
  const getTeamName = (team: typeof currentTeam) => {
    if (!team) return t('team')
    return team.c_details?.team_name || team.c_name || `Team ${team.c_id}`
  }

  // Если только одна команда, показываем просто название
  if (teams.length <= 1) {
    return (
      <div className={styles.singleTeam}>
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
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
        <span className={styles.teamName}>{getTeamName(currentTeam)}</span>
      </div>
    )
  }

  return (
    <div className={styles.container} ref={dropdownRef}>
      <button className={styles.selector} onClick={() => setIsOpen(!isOpen)} aria-expanded={isOpen}>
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
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
        <span className={styles.teamName}>{getTeamName(currentTeam)}</span>
        <svg
          className={`${styles.chevron} ${isOpen ? styles.open : ''}`}
          xmlns="http://www.w3.org/2000/svg"
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {isOpen && (
        <div className={styles.dropdown}>
          {teams.map(team => (
            <button
              key={team.c_id}
              className={`${styles.option} ${String(team.c_id) === String(currentTeam?.c_id) ? styles.active : ''}`}
              onClick={() => handleSelectTeam(team)}
            >
              <span className={styles.optionName}>{getTeamName(team)}</span>
              {String(team.c_id) === String(currentTeam?.c_id) && (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
