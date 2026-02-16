'use client'

import styles from './UserOverview.module.css'
import RecentActivity from './RecentActivity'
import { useTranslations } from 'next-intl'
import { useFormatDuration } from '@/shared/utils/useFormatDuration'
import { TWorkerStats } from '@/shared/types/office.types'

interface Props {
  user: TWorkerStats
}
export default function UserOverview({ user }: Props) {
  const t = useTranslations('userOverview')
  const formatDuration = useFormatDuration()

  const lastApp = user.lastActiveApp ?? '—'
  const lastSite = user.lastActiveSite ?? '—'
  const lastTime = user.lastActivityTime
  const lastTimeStr =
    lastTime && lastTime.getTime?.() ? `${lastTime.toLocaleTimeString()}, ${lastTime.toLocaleDateString()}` : '—'
  const pd = user.productivityDurationToday ?? {
    productive: { duration: 0, percent: 0 },
    neutral: { duration: 0, percent: 0 },
    distracting: { duration: 0, percent: 0 },
    afk: { duration: 0, percent: 0 },
  }

  return (
    <div className={styles.container}>
      {/* Карточка: текущая активность */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>{t('currentActivity')}</div>
        <div className={styles.cardBody}>
          <div className={styles.activityRow}>
            <div>
              <p className={styles.label}>{lastApp}</p>
              <p className={styles.subtext}>{t('activeNow')}</p>
            </div>
          </div>
          <div className={styles.activityRow}>
            <div>
              <p className={styles.label}>{lastSite}</p>
              <p className={styles.subtext}>{t('lastWebsite')}</p>
            </div>
          </div>
          <div className={styles.footer}>
            {t('lastActivity')}: {lastTimeStr}
          </div>
        </div>
      </div>

      {/* Карточка: разбивка времени */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>{t('timeBreakdown')}</div>
        <div className={styles.cardBody}>
          {[
            {
              key: 'productive',
              color: '#22c55e',
              minutes: pd.productive.duration,
              width: (pd.productive.percent ?? 0) + '%',
            },
            { key: 'neutral', color: '#3b82f6', minutes: pd.neutral.duration, width: (pd.neutral.percent ?? 0) + '%' },
            {
              key: 'distracting',
              color: '#ef4444',
              minutes: pd.distracting.duration,
              width: (pd.distracting.percent ?? 0) + '%',
            },
            { key: 'idle', color: '#9ca3af', minutes: pd.afk.duration, width: (pd.afk.percent ?? 0) + '%' },
          ].map((item, i) => (
            <div key={i}>
              <div className={styles.barLabel}>
                <span className={styles.barColorLabel}>
                  <span style={{ backgroundColor: item.color }} className={styles.barColorDot} />
                  {t(`labels.${item.key}`)}
                </span>
                <span>{formatDuration(item.minutes)}</span>
              </div>
              <div className={styles.progressBar}>
                <div className={styles.progressFill} style={{ width: item.width, backgroundColor: item.color }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.bigCard}>
        <RecentActivity user={user} />
      </div>
    </div>
  )
}
