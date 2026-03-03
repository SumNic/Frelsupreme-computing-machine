'use client'

import { useState, useMemo } from 'react'
import Table from '@/components/common/Table'
import TableControls from '@/components/common/TableControls'
import { useTranslations } from 'next-intl'
import { useFormatDuration } from '@/shared/utils/useFormatDuration'
import ProgressBar from '@/components/common/ProgressBar'
import CategoryLabel from '@/components/common/CategoryLabel'
import { TActivitySummary, TWorkerStats } from '@/shared/types/office.types'

interface Props {
  user: TWorkerStats
}
type CategoryValue = 'productive' | 'neutral' | 'distracting'

export default function ApplicationsTable({ user }: Props) {
  const t = useTranslations()
  const formatDuration = useFormatDuration()

  const [draftSearch, setDraftSearch] = useState('')
  const [draftCategory, setDraftCategory] = useState<CategoryValue | ''>('')
  const [draftMinTime, setDraftMinTime] = useState('')

  const [selectedCategory, setSelectedCategory] = useState<CategoryValue | ''>('')
  const [minTime, setMinTime] = useState('')

  const columns = [
    { key: 'id', label: t('ApplicationsTable.columns.name'), wrap: true },
    { key: 'category', label: t('ApplicationsTable.columns.category') },
    { key: 'usageTime', label: t('ApplicationsTable.columns.usageTime') },
    { key: 'usagePercent', label: t('ApplicationsTable.columns.usagePercent') },
    { key: 'sessions', label: t('ApplicationsTable.columns.sessions') },
  ]

  const rawData = useMemo(() => user?.appsActivity || [], [user?.appsActivity])

  const categories: { value: CategoryValue; label: string }[] = [
    { value: 'productive', label: t('ApplicationsTable.categories.productive') },
    { value: 'neutral', label: t('ApplicationsTable.categories.neutral') },
    { value: 'distracting', label: t('ApplicationsTable.categories.distracting') },
  ]

  const filteredData = useMemo(() => {
    return rawData?.filter(row => {
      const matchesSearch = row.name.toLowerCase().includes(draftSearch.toLowerCase())
      const matchesCategory = selectedCategory ? row.productivity === selectedCategory : true
      const matchesMinTime = minTime ? Math.round(row.duration) >= Number(minTime) : true
      return matchesSearch && matchesCategory && matchesMinTime
    })
  }, [draftSearch, selectedCategory, minTime, rawData])

  const renderCell = (key: string, value: any, row: TActivitySummary) => {
    if (key === 'category') return <CategoryLabel category={row.productivity} />
    if (key === 'usageTime') return formatDuration(row.duration)
    if (key === 'usagePercent') return <ProgressBar percent={row.usagePercent} />
    return value
  }

  return (
    <div>
      <TableControls<CategoryValue>
        search={{
          value: draftSearch,
          onChange: setDraftSearch,
          placeholder: t('ApplicationsTable.searchPlaceholder', { defaultValue: 'Search websites...' }),
        }}
        filters={[
          {
            key: 'category',
            label: t('ApplicationsTable.filter.category'),
            type: 'select',
            value: draftCategory,
            onChange: setDraftCategory,
            options: categories,
          },
          {
            key: 'minTime',
            label: t('ApplicationsTable.filter.minTime'),
            type: 'number',
            value: draftMinTime,
            onChange: setDraftMinTime,
          },
        ]}
        onApplyFilters={() => {
          setSelectedCategory(draftCategory)
          setMinTime(draftMinTime)
        }}
        onResetFilters={() => {
          setDraftSearch('')
          setDraftCategory('')
          setDraftMinTime('')
          setSelectedCategory('')
          setMinTime('')
        }}
        // showExport={true}
      />
      <Table columns={columns} data={filteredData} renderCell={renderCell} />
    </div>
  )
}
