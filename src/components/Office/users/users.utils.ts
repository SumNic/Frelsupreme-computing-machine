import type { TWorkerStats } from '@/shared/types/office.types'
import type { TFilters } from './users.types'

type TranslationFn = (key: string, values?: Record<string, any>) => string

type CsvRowValue = string | number | null | undefined

type LastActivityValue = Date | string | number | null | undefined

const normalizeStatus = (status: string | number | null | undefined) => String(status ?? '').toLowerCase()

export const localizeStatus = (status: string | number | null | undefined, t: TranslationFn) => {
  const statusValue = normalizeStatus(status)
  return (
    {
      online: t('online'),
      idle: t('idle'),
      offline: t('offline'),
    }[statusValue] || String(status ?? '')
  )
}

const formatLastActivity = (value: LastActivityValue) => {
  if (!value) return '—'
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return '—'
  return `${date.toLocaleTimeString()}, ${date.toLocaleDateString()}`
}

export const filterUsers = (users: TWorkerStats[], searchQuery: string, filters: TFilters) => {
  const searchLower = searchQuery.toLowerCase()
  const timeFromMs = filters.timeFrom ? new Date(filters.timeFrom).getTime() : null
  const timeToMs = filters.timeTo ? new Date(filters.timeTo).getTime() : null

  return users.filter(row => {
    const searchStr = [row.worker.username, row.worker.firstName, row.worker.lastName, row.worker.email]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    const matchesSearch = !searchQuery.trim() || searchStr.includes(searchLower)

    const matchesStatus = !filters.status || row.status === filters.status

    const matchesTimeFrom =
      timeFromMs === null ||
      Number.isNaN(timeFromMs) ||
      (row.lastActivityTime && new Date(row.lastActivityTime).getTime() >= timeFromMs)

    const matchesTimeTo =
      timeToMs === null ||
      Number.isNaN(timeToMs) ||
      (row.lastActivityTime && new Date(row.lastActivityTime).getTime() <= timeToMs)

    return matchesSearch && matchesStatus && matchesTimeFrom && matchesTimeTo
  })
}

const csvEscape = (value: CsvRowValue) => {
  if (value === null || value === undefined) return ''
  const str = String(value)
  const needsQuotes = /[",\n\r]/.test(str)
  const escaped = str.replace(/"/g, '""')
  return needsQuotes ? `"${escaped}"` : escaped
}

export const buildUsersCsv = (users: TWorkerStats[], t: TranslationFn, formatDuration: (minutes: number) => string) => {
  const headers = [t('name'), t('email'), t('status'), t('activeTime'), t('productivity'), t('lastActivity')]

  const rows = users.map(row => {
    const email = row.worker.email
    const activeTime = row.activeTime === 0 ? '—' : formatDuration(row.activeTime)
    const productivity = row.productivity === 0 && row.activeTime === 0 ? '—' : `${row.productivity}%`

    return [
      row.worker.username,
      row.worker.firstName,
      row.worker.lastName,
      email ?? '',
      localizeStatus(row.status, t),
      activeTime,
      productivity,
      formatLastActivity(row.lastActivityTime as LastActivityValue),
    ]
  })

  const lines = [headers, ...rows].map(line => line.map(csvEscape).join(','))
  return `${lines.join('\r\n')}\r\n`
}

export const makeUsersCsvFilename = (prefix = 'users') => {
  const now = new Date()
  const yyyy = now.getFullYear()
  const mm = String(now.getMonth() + 1).padStart(2, '0')
  const dd = String(now.getDate()).padStart(2, '0')
  return `${prefix}-${yyyy}-${mm}-${dd}.csv`
}
