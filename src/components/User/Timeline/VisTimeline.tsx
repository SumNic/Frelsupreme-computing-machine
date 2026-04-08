'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { TBucket, TEventDocument } from '@/shared/types/gfps.types'
import 'vis-timeline/styles/vis-timeline-graph2d.css'
import styles from './VisTimeline.module.css'

type TimelineGroup = {
  id: string
  content: string
}

type TimelineItem = {
  id: string
  group: string
  content: string
  title?: string
  start: Date
  end: Date
  style?: string
  sourceBucketHash: string
  sourceEventId: number
}

type ProductivityType = 'productive' | 'neutral' | 'distracting'
type EditableValue = string | number | boolean | null
type EditableEvent = TEventDocument & { data: Record<string, EditableValue> }
type BucketedEvent = TEventDocument & { _bucketType?: string; _bucketHash?: string }

interface Props {
  buckets: TBucket[]
  eventsByBucket: Record<string, TEventDocument[] | undefined>
  from: Date
  to: Date
  stepMinutes: number
  selectedTypes: string[]
  productivityByName: Record<string, ProductivityType>
}

const PRODUCTIVITY_COLORS: Record<ProductivityType, string> = {
  productive: '#22c55e',
  neutral: '#3b82f6',
  distracting: '#ef4444',
}

const ALLOWED_BUCKET_TYPES = new Set(['web.tab.current', 'currentwindow', 'afkstatus'])
const AFK_COLOR = '#94a3b8'
const NOT_AFK_COLOR = '#10b981'

function getBucketLabel(bucket: TBucket) {
  return bucket.id || bucket.type || bucket.hash
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function formatDateTime(date: Date, locale: string) {
  const dateLocale = locale === 'ru' ? 'ru-RU' : 'en-US'
  return date.toLocaleString(dateLocale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function buildTooltip(
  ev: TEventDocument,
  start: Date,
  end: Date,
  locale: string,
  labels: { start: string; stop: string; duration: string; app: string; title: string; url: string }
) {
  const app = ev.data?.app || '-'
  const url = ev.data.url
  const title = ev.data?.title || `event ${ev.id}`
  const titleWithLineBreaks = escapeHtml(title).replace(/\r?\n/g, '<br>')

  const content = [
    `${labels.start}: ${escapeHtml(formatDateTime(start, locale))}`,
    `${labels.stop}: ${escapeHtml(formatDateTime(end, locale))}`,
    `${labels.duration}: ${Math.round(ev.duration)}s`,
    `${url ? labels.url : labels.app}: ${url ? url : escapeHtml(app)}`,
    `${labels.title}: <span style="white-space: normal; overflow-wrap: anywhere; word-break: break-word;">${titleWithLineBreaks}</span>`,
  ].join('<br>')

  return `<div style="max-width: 360px; white-space: normal;">${content}</div>`
}

function formatDateTimeLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`
}

function cloneEvent(event: TEventDocument): EditableEvent {
  return {
    ...event,
    data: { ...(event.data || {}) },
  }
}

function getEventType(ev: TEventDocument, productivityByName: Record<string, ProductivityType>): ProductivityType {
  const appKey = (ev.data?.app || '').trim().toLowerCase()
  const titleKey = (ev.data?.title || '').trim().toLowerCase()
  const appTitleKey = appKey && titleKey ? `${appKey} - ${titleKey}` : ''

  if (appTitleKey && productivityByName[appTitleKey]) return productivityByName[appTitleKey]
  if (appKey && productivityByName[appKey]) return productivityByName[appKey]
  if (titleKey && productivityByName[titleKey]) return productivityByName[titleKey]
  return 'neutral'
}

function getEventRangeMs(ev: TEventDocument) {
  const start = new Date(ev.timestamp).getTime()
  const end = start + ev.duration * 1000
  return { start, end }
}

function mergeIntervals(intervals: Array<{ start: number; end: number }>) {
  if (!intervals.length) return []
  const sorted = intervals.slice().sort((a, b) => a.start - b.start)
  const merged: Array<{ start: number; end: number }> = [sorted[0]]

  for (let i = 1; i < sorted.length; i += 1) {
    const last = merged[merged.length - 1]
    const curr = sorted[i]
    if (curr.start <= last.end) {
      last.end = Math.max(last.end, curr.end)
    } else {
      merged.push({ ...curr })
    }
  }

  return merged
}

/**
 * Вычитает интервалы WEB из APP (APP \ WEB), чтобы не было двойного учета времени браузера.
 */
function subtractIntervalsFromEvents(appEvents: BucketedEvent[], webEvents: BucketedEvent[]) {
  if (!appEvents.length) return []
  const webIntervals = mergeIntervals(webEvents.map(ev => getEventRangeMs(ev)))
  if (!webIntervals.length) return appEvents

  const result: BucketedEvent[] = []

  appEvents.forEach(ev => {
    const { start, end } = getEventRangeMs(ev)
    if (end <= start) return
    let cursor = start

    for (const interval of webIntervals) {
      if (interval.end <= cursor) continue
      if (interval.start >= end) break

      if (interval.start > cursor) {
        const segEnd = Math.min(interval.start, end)
        const durationSeconds = (segEnd - cursor) / 1000
        if (durationSeconds > 0) {
          result.push({
            ...ev,
            duration: durationSeconds,
            timestamp: new Date(cursor).toISOString(),
          })
        }
      }

      cursor = Math.max(cursor, interval.end)
      if (cursor >= end) break
    }

    if (cursor < end) {
      const durationSeconds = (end - cursor) / 1000
      if (durationSeconds > 0) {
        result.push({
          ...ev,
          duration: durationSeconds,
          timestamp: new Date(cursor).toISOString(),
        })
      }
    }
  })

  return result
}

export default function VisTimeline({
  buckets,
  eventsByBucket,
  from,
  to,
  stepMinutes,
  selectedTypes,
  productivityByName,
}: Props) {
  const t = useTranslations()
  const locale = useLocale()
  const containerRef = useRef<HTMLDivElement | null>(null)
  const timelineRef = useRef<any>(null)
  const itemsRef = useRef<TimelineItem[]>([])
  const localEventsRef = useRef<Record<string, TEventDocument[] | undefined>>({})
  const [localEventsByBucket, setLocalEventsByBucket] =
    useState<Record<string, TEventDocument[] | undefined>>(eventsByBucket)
  const [editingState, setEditingState] = useState<{
    bucketHash: string
    eventId: number
    event: EditableEvent
  } | null>(null)

  useEffect(() => {
    setLocalEventsByBucket(eventsByBucket)
  }, [eventsByBucket])

  useEffect(() => {
    localEventsRef.current = localEventsByBucket
  }, [localEventsByBucket])

  const visibleBuckets = useMemo(() => buckets.filter(bucket => ALLOWED_BUCKET_TYPES.has(bucket.type)), [buckets])

  /* ---------- GROUPS ---------- */
  const groups = useMemo<TimelineGroup[]>(() => {
    return visibleBuckets
      .slice()
      .sort((a, b) => {
        if (a.type === 'afkstatus' && b.type !== 'afkstatus') return 1
        if (a.type !== 'afkstatus' && b.type === 'afkstatus') return -1
        return 0
      })
      .map(bucket => ({
        id: bucket.id || bucket.hash,
        content: getBucketLabel(bucket),
      }))
  }, [visibleBuckets])

  /* ---------- ITEMS ---------- */
  const tooltipLabels = useMemo(
    () => ({
      start: t('userTimeline.tooltip.start'),
      stop: t('userTimeline.tooltip.stop'),
      duration: t('userTimeline.tooltip.duration'),
      app: t('userTimeline.tooltip.app'),
      title: t('userTimeline.tooltip.title'),
      url: 'url',
    }),
    [t]
  )

  const effectiveEventsByBucket = useMemo(() => {
    const bucketedEvents: BucketedEvent[] = []

    visibleBuckets.forEach(bucket => {
      const events = localEventsByBucket[bucket.hash] || []
      events.forEach(ev => {
        bucketedEvents.push({
          ...ev,
          _bucketType: bucket.type,
          _bucketHash: bucket.hash,
        })
      })
    })

    const webEvents = bucketedEvents.filter(ev => ev._bucketType === 'web.tab.current')
    const appEvents = bucketedEvents.filter(ev => ev._bucketType === 'currentwindow')
    const afkEvents = bucketedEvents.filter(ev => ev._bucketType === 'afkstatus')
    
    const effectiveAppEvents = subtractIntervalsFromEvents(appEvents, webEvents)
    const allEvents = [...webEvents, ...effectiveAppEvents, ...afkEvents]

    const grouped: Record<string, TEventDocument[] | undefined> = {}
    allEvents.forEach(ev => {
      const hash = (ev as BucketedEvent)._bucketHash
      if (!hash) return
      if (!grouped[hash]) grouped[hash] = []
      grouped[hash]!.push(ev)
    })

    return grouped
  }, [visibleBuckets, localEventsByBucket])

  const items = useMemo<TimelineItem[]>(() => {
    const data: TimelineItem[] = []

    visibleBuckets.forEach(bucket => {
      const groupId = bucket.id || bucket.hash
      const events = effectiveEventsByBucket[bucket.hash] || []

      events.forEach((ev, i) => {
        const start = new Date(ev.timestamp)
        const end = new Date(start.getTime() + ev.duration * 1000)

        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return
        if (end < from || start > to) return

        const eventType = getEventType(ev, productivityByName)
        if (bucket.type !== 'afkstatus' && !selectedTypes.includes(eventType)) return

        const color =
          bucket.type !== 'afkstatus'
            ? PRODUCTIVITY_COLORS[eventType]
            : ev.data.status === 'afk'
              ? AFK_COLOR
              : NOT_AFK_COLOR
        const status = typeof ev.data?.status === 'string' ? ev.data.status : ''
        const title = ev.data?.app || ev.data?.title || `event ${ev.id}`
        const content = status ? status : title
        const tooltip = buildTooltip(ev, start, end, locale, tooltipLabels)

        data.push({
          id: `${bucket.hash}_${ev.id || i}_${start.getTime()}`,
          group: groupId,
          content,
          title: tooltip,
          start,
          end,
          style: `background-color: ${color}; border-color: ${color};`,
          sourceBucketHash: bucket.hash,
          sourceEventId: ev.id,
        })
      })
    })

    return data
  }, [visibleBuckets, effectiveEventsByBucket, productivityByName, selectedTypes, locale, tooltipLabels, from, to])

  useEffect(() => {
    itemsRef.current = items
  }, [items])

  /* ---------- INIT ---------- */

  const options: any = {
    stack: false,

    tooltip: {
      followMouse: true,
      overflowMethod: 'flip',
      delay: 0,
    },
    min: from,
    max: to,
  }

  useEffect(() => {
    let destroyed = false

    const init = async () => {
      if (!containerRef.current) return

      const mod = await import('vis-timeline/esnext')
      if (destroyed) return

      const Timeline = mod.Timeline

      timelineRef.current = new Timeline(containerRef.current, items, groups, options)
      timelineRef.current.on('select', (properties: any) => {
        if (!properties?.items?.length || properties.items.length !== 1) return

        const selectedId = String(properties.items[0])
        const selectedItem = itemsRef.current.find(item => String(item.id) === selectedId)
        if (!selectedItem) return

        const bucketEvents = localEventsRef.current[selectedItem.sourceBucketHash] || []
        const event = bucketEvents.find(ev => ev.id === selectedItem.sourceEventId)
        if (!event) return

        setEditingState({
          bucketHash: selectedItem.sourceBucketHash,
          eventId: event.id,
          event: cloneEvent(event),
        })
      })

      // 🔥 стартовый масштаб
      const windowMs = stepMinutes * 60 * 1000
      timelineRef.current.setWindow(from, new Date(from.getTime() + windowMs), { animation: false })
    }

    init()

    return () => {
      destroyed = true
      if (timelineRef.current) {
        timelineRef.current.destroy()
        timelineRef.current = null
      }
    }
  }, []) // только 1 раз

  /* ---------- UPDATE DATA ---------- */
  useEffect(() => {
    if (!timelineRef.current) return

    timelineRef.current.setData({ groups, items })
    timelineRef.current.setOptions({ min: from, max: to })
  }, [groups, items, from, to])

  /* ---------- UPDATE SCALE ---------- */
  useEffect(() => {
    if (!timelineRef.current) return

    const center = timelineRef.current.getWindow().start
    const windowMs = stepMinutes * 60 * 1000

    timelineRef.current.setWindow(center, new Date(center.getTime() + windowMs), { animation: true })
  }, [stepMinutes])

  const onChangeStart = (value: string) => {
    if (!editingState) return
    const nextStart = new Date(value)
    if (Number.isNaN(nextStart.getTime())) return
    const currentEndMs = new Date(editingState.event.timestamp).getTime() + editingState.event.duration * 1000
    const nextDuration = Math.max(0, Math.round((currentEndMs - nextStart.getTime()) / 1000))
    setEditingState({
      ...editingState,
      event: {
        ...editingState.event,
        timestamp: nextStart.toISOString(),
        duration: nextDuration,
      },
    })
  }

  const onChangeEnd = (value: string) => {
    if (!editingState) return
    const nextEnd = new Date(value)
    if (Number.isNaN(nextEnd.getTime())) return
    const startMs = new Date(editingState.event.timestamp).getTime()
    const nextDuration = Math.max(0, Math.round((nextEnd.getTime() - startMs) / 1000))
    setEditingState({
      ...editingState,
      event: {
        ...editingState.event,
        duration: nextDuration,
      },
    })
  }

  const onChangeDataField = (key: string, value: EditableValue) => {
    if (!editingState) return
    setEditingState({
      ...editingState,
      event: {
        ...editingState.event,
        data: {
          ...editingState.event.data,
          [key]: value,
        },
      },
    })
  }

  // const saveEditedEvent = () => {
  //   if (!editingState) return
  //   const { bucketHash, eventId, event } = editingState
  //   setLocalEventsByBucket(prev => {
  //     const bucketEvents = prev[bucketHash] || []
  //     return {
  //       ...prev,
  //       [bucketHash]: bucketEvents.map(ev => (ev.id === eventId ? { ...event } : ev)),
  //     }
  //   })
  //   setEditingState(null)
  // }

  // const deleteEditedEvent = () => {
  //   if (!editingState) return
  //   const { bucketHash, eventId } = editingState
  //   setLocalEventsByBucket(prev => {
  //     const bucketEvents = prev[bucketHash] || []
  //     return {
  //       ...prev,
  //       [bucketHash]: bucketEvents.filter(ev => ev.id !== eventId),
  //     }
  //   })
  //   setEditingState(null)
  // }

  return (
    <>
      {editingState && (
        <div className={styles.overlay} onClick={() => setEditingState(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t('userTimeline.editEvent.title')}
            onClick={e => e.stopPropagation()}
            className={styles.modal}
          >
            <div className={styles.header}>
              <h3>{t('userTimeline.editEvent.title')}</h3>
              <button
                className={styles.close}
                onClick={() => setEditingState(null)}
                aria-label={t('userTimeline.editEvent.cancel')}
              >
                ✕
              </button>
            </div>

            <table className={styles.table}>
              <tbody>
                <tr>
                  <th>{t('userTimeline.editEvent.bucket')}</th>
                  <td>{editingState.bucketHash}</td>
                </tr>
                <tr>
                  <th>{t('userTimeline.editEvent.id')}</th>
                  <td>{editingState.event.id}</td>
                </tr>
                <tr>
                  <th>{t('userTimeline.editEvent.start')}</th>
                  <td>
                    <input
                      className={styles.input}
                      type="datetime-local"
                      step={1}
                      value={formatDateTimeLocalInput(new Date(editingState.event.timestamp))}
                      onChange={e => onChangeStart(e.target.value)}
                    />
                  </td>
                </tr>
                <tr>
                  <th>{t('userTimeline.editEvent.end')}</th>
                  <td>
                    <input
                      className={styles.input}
                      type="datetime-local"
                      step={1}
                      value={formatDateTimeLocalInput(
                        new Date(new Date(editingState.event.timestamp).getTime() + editingState.event.duration * 1000)
                      )}
                      onChange={e => onChangeEnd(e.target.value)}
                    />
                  </td>
                </tr>
                <tr>
                  <th>{t('userTimeline.editEvent.duration')}</th>
                  <td>{Math.round(editingState.event.duration)}s</td>
                </tr>
              </tbody>
            </table>

            <hr className={styles.separator} />

            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{t('userTimeline.editEvent.key')}</th>
                  <th>{t('userTimeline.editEvent.value')}</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(editingState.event.data || {}).map(([k, v]) => (
                  <tr key={k}>
                    <td>
                      <input className={styles.input} value={k} disabled />
                    </td>
                    <td>
                      {typeof v === 'boolean' ? (
                        <input type="checkbox" checked={v} onChange={e => onChangeDataField(k, e.target.checked)} />
                      ) : typeof v === 'number' ? (
                        <input
                          className={styles.input}
                          type="number"
                          value={v}
                          onChange={e => onChangeDataField(k, Number(e.target.value))}
                        />
                      ) : (
                        <input
                          className={styles.input}
                          value={String(v ?? '')}
                          onChange={e => onChangeDataField(k, e.target.value)}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <hr className={styles.separator} />

            <div className={styles.footer}>
              {/* <button type="button" className={styles.danger} onClick={deleteEditedEvent}>
                {t('userTimeline.editEvent.delete')}
              </button>
              <div className={styles.actions}>
                <button type="button" className={styles.btn} onClick={() => setEditingState(null)}>
                  {t('userTimeline.editEvent.cancel')}
                </button>
                <button type="button" className={`${styles.btn} ${styles.primary}`} onClick={saveEditedEvent}>
                  {t('userTimeline.editEvent.save')}
                </button>
              </div> */}
            </div>
          </div>
        </div>
      )}
      <div className={styles.timelineRoot} ref={containerRef} />
    </>
  )
}
