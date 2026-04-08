'use client'

import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import styles from './UserTimeline.module.css'
import DurationPicker from './DurationPicker'
import AppFilter from './AppFilter'
import VisTimeline from './VisTimeline'
import { TActivitySummary, TWorkerStats } from '@/shared/types/office.types'
import { useOfficeStore } from '@/shared/store/office.store'

type TimelineSession = {
  app: string
  start: Date
  end: Date
  type: 'productive' | 'neutral' | 'distracting' | null
}

type TimelineBlock = {
  device: string
  sessions: TimelineSession[]
}

interface Props {
  user: TWorkerStats
}

export default function UserTimeline({ user }: Props) {
  const t = useTranslations()

  const [selectedDuration, setSelectedDuration] = useState('1h')
  const [selectedAppTypes, setSelectedAppTypes] = useState(['productive', 'neutral', 'distracting'])
  const bucketData = useOfficeStore(state => state.bucketEventsByUserId[user.worker.id])

  const DURATION_OPTIONS = [
    { value: '15m', label: '15м' },
    { value: '30m', label: '30м' },
    { value: '1h', label: '1ч' },
    { value: '2h', label: '2ч' },
    { value: '3h', label: '3ч' },
    { value: '4h', label: '4ч' },
    { value: '6h', label: '6ч' },
    { value: '12h', label: '12ч' },
    { value: '24h', label: '24ч' },
    { value: '48h', label: '48ч' },
  ]

  const APP_TYPE_OPTIONS = [
    { value: 'productive', label: t('userTimeline.productive') },
    { value: 'neutral', label: t('userTimeline.neutral') },
    { value: 'distracting', label: t('userTimeline.distracting') },
  ]

  const normalizeSessions = (items: TActivitySummary[]) => {
    return items
      .map(item => {
        const start = new Date(item.start)
        const end = new Date(item.end)
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null
        const [safeStart, safeEnd] = start <= end ? [start, end] : [end, start]
        return {
          app: item.name,
          start: safeStart,
          end: safeEnd,
          type: item.productivity || null,
        }
      })
      .filter(Boolean) as TimelineSession[]
  }

  const allAppsRaw = normalizeSessions(user?.appsActivity || [])
  const allSitesRaw = normalizeSessions(user?.sitesActivity || [])

  const productivityByName = useMemo(() => {
    const map: Record<string, 'productive' | 'neutral' | 'distracting'> = {}
    const assign = (name: string, type: TimelineSession['type']) => {
      if (!type) return
      const key = String(name || '')
        .trim()
        .toLowerCase()
      if (!key) return
      const prev = map[key]
      if (!prev || (prev === 'neutral' && type !== 'neutral')) {
        map[key] = type
      }
    }

    allAppsRaw.forEach(item => assign(item.app, item.type))
    allSitesRaw.forEach(item => assign(item.app, item.type))
    ;(user.topApps || []).forEach(item => assign(item.name, item.productivity))
    ;(user.topSites || []).forEach(item => assign(item.name, item.productivity))
    ;(user.currentActivity || []).forEach(item => assign(item.name, item.productivity))

    return map
  }, [allAppsRaw, allSitesRaw, user.topApps, user.topSites, user.currentActivity])

  const allApps = allAppsRaw.filter(item => Boolean(item.type) && item.type && selectedAppTypes.includes(item.type))
  const allSites = allSitesRaw.filter(item => Boolean(item.type) && item.type && selectedAppTypes.includes(item.type))
  const allSessions = [...allApps, ...allSites]
  const timeRange = allSessions.reduce<{ min: Date | null; max: Date | null }>(
    (acc, s) => {
      if (!s.start || !s.end) return acc
      if (!acc.min || s.start < acc.min) acc.min = s.start
      if (!acc.max || s.end > acc.max) acc.max = s.end
      return acc
    },
    { min: null, max: null }
  )
  const windowFrom = timeRange.min || new Date()
  const windowTo = timeRange.max || new Date()

  const durationToMinutes = (value: string) => {
    if (!value) return 60
    const match = String(value).match(/^(\d+)(m|h)$/)
    if (!match) return 60
    const num = Number(match[1])
    const unit = match[2]
    return unit === 'h' ? num * 60 : num
  }
  const filterSessionsByWindow = (sessions: TimelineSession[]) => {
    return sessions.filter(s => {
      const start = s.start.getTime()
      const end = s.end.getTime()
      return end >= windowFrom.getTime() && start <= windowTo.getTime()
    })
  }

  const deviceActivityData = useMemo<TimelineBlock[]>(() => {
    const appSessions = filterSessionsByWindow(allApps)
    const siteSessions = filterSessionsByWindow(allSites)

    return [
      { device: t('userTimeline.appLabel') || 'App', sessions: appSessions },
      { device: t('userTimeline.siteLabel') || 'Site', sessions: siteSessions },
    ].filter(block => block.sessions.length > 0)
  }, [allApps, allSites, windowFrom, windowTo, t])

  const bucketEventsByUser = useMemo(
    () => ({
      buckets: bucketData?.buckets || [],
      eventsByBucket: bucketData?.eventsByBucket || {},
    }),
    [bucketData]
  )

  return (
    <section className={styles.container}>
      <h2 className={styles.title}>{t('userTimeline.title')}</h2>

      <div className={styles.controls}>
        <DurationPicker
          value={selectedDuration}
          onChange={setSelectedDuration}
          options={DURATION_OPTIONS}
          label={t('userTimeline.selectDuration')}
        />
        <AppFilter
          selected={selectedAppTypes}
          onChange={setSelectedAppTypes}
          options={APP_TYPE_OPTIONS}
          label={t('userTimeline.filterApps')}
        />
      </div>

      <div className={styles.timeline}>
        {deviceActivityData.length === 0 ? (
          <div className={styles.emptyState}>{t('userTimeline.noData')}</div>
        ) : (
          <>
            {bucketEventsByUser.buckets.length > 0 && (
              <VisTimeline
                buckets={bucketEventsByUser.buckets}
                eventsByBucket={bucketEventsByUser.eventsByBucket}
                from={windowFrom}
                to={windowTo}
                stepMinutes={durationToMinutes(selectedDuration)}
                selectedTypes={selectedAppTypes}
                productivityByName={productivityByName}
              />
            )}
          </>
        )}
      </div>
    </section>
  )
}
