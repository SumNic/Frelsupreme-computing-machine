'use client'

import { useTranslations, useLocale } from 'next-intl'
import styles from './RecentActivity.module.css'
import { useFormatDuration } from '@/shared/utils/useFormatDuration'
import { TWorkerStats } from '@/shared/types/office.types'
import { useTeamStore } from '@/shared/store/team.store'

interface Props {
  user: TWorkerStats
}
export default function RecentActivity({ user }: Props) {
  const t = useTranslations('userOverview.recentActivity')
  const formatDuration = useFormatDuration()
  const locale = useLocale()
  const teamSubscription = useTeamStore(state => state.teamSubscription)
  const tariffId = teamSubscription?.tariff

  // Кнопка экспорта доступна для всех тарифов, кроме 1 и 4
  const isExportDisabled = tariffId === '1' || tariffId === '4'

  const activity = user.weeklyActivityOverview ?? []
  const hasActivity = activity.length > 0

  const downloadCsv = () => {
    if (!hasActivity) return

    const headers = [
      'date',
      'day',
      'duration_minutes',
      'top_app',
      'top_site',
      'productive_percent',
      'neutral_percent',
      'distracting_percent',
      'afk_percent',
    ]

    const escapeCsv = (value: string | number) => {
      const str = String(value ?? '')
      if (/[",\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`
      }
      return str
    }

    const rows = activity.map(item => {
      const dateObj = new Date(item.timestamp)
      const day = dateObj.toLocaleDateString(locale, { weekday: 'short' })
      const date = dateObj.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })
      const productive = Math.round(item.productivity?.productive || 0)
      const neutral = Math.round(item.productivity?.neutral || 0)
      const distracting = Math.round(item.productivity?.distracting || 0)
      const afk = Math.round(item.productivity?.afk || 0)

      return [
        date,
        day,
        Math.round(item.duration),
        item.topApp || '',
        item.topSite || '',
        productive,
        neutral,
        distracting,
        afk,
      ].map(escapeCsv)
    })

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `recent-activity-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.title}>{t('title')}</div>
        <button
          className={styles.exportButton}
          onClick={downloadCsv}
          disabled={!hasActivity || isExportDisabled}
          title={isExportDisabled ? t('exportDisabled') : undefined}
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
            className="lucide lucide-download h-4 w-4 mr-2"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" x2="12" y1="15" y2="3"></line>
          </svg>{' '}
          {t('export')}
        </button>
      </div>

      <div className={styles.body}>
        {activity.length === 0 ? (
          <p className={styles.emptyState}>{t('noData')}</p>
        ) : (
          activity.map((item, i) => {
            const day = item.timestamp.toLocaleDateString(locale, {
              weekday: 'short',
            })
            const date = item.timestamp.toLocaleDateString(locale, {
              day: '2-digit',
              month: '2-digit',
            })
            const productivePercent = Math.round(item.productivity.productive)
            const neutralPercent = Math.round(item.productivity.neutral)
            const distractingPercent = Math.round(item.productivity.distracting)
            const afkPercent = Math.round(item.productivity.afk)

            return (
              <div className={styles.activityItem} key={i}>
                <div className={styles.left}>
                  <div className={styles.dayDate}>
                    <p className={styles.day}>{day}</p>
                    <p className={styles.date}>{date}</p>
                  </div>
                  <div>
                    <p className={styles.duration}>{formatDuration(item.duration)}</p>
                    <p className={styles.label}>
                      {item.topApp} • {item.topSite}
                    </p>
                  </div>
                </div>

                <div className={styles.right}>
                  <div className={styles.productivity}>
                    ⚡ <span className={styles.productivityPercent}>{productivePercent}%</span>
                  </div>
                  <div className={styles.barWrapper}>
                    <div
                      className={styles.bar}
                      style={{
                        backgroundColor: '#22c55e',
                        width: `${productivePercent}%`,
                      }}
                    />
                    <div
                      className={styles.bar}
                      style={{
                        backgroundColor: '#3b82f6',
                        width: `${neutralPercent}%`,
                      }}
                    />
                    <div
                      className={styles.bar}
                      style={{
                        backgroundColor: '#ef4444',
                        width: `${distractingPercent}%`,
                      }}
                    />
                    <div
                      className={styles.bar}
                      style={{
                        backgroundColor: '#9ca3af',
                        width: `${afkPercent}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
