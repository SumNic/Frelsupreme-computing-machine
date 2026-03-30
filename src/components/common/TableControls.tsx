'use client'

import { useState } from 'react'
import styles from './TableControls.module.css'
import { useTranslations } from 'next-intl'
import { useTeamStore } from '@/shared/store/team.store'

type SearchConfig = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

type FilterOption<TOption extends string = string> = {
  value: TOption
  label: string
}

type SelectFilterConfig<TOption extends string = string> = {
  key: string
  label: string
  type: 'select'
  value: TOption | ''
  onChange: (value: TOption | '') => void
  options: FilterOption<TOption>[]
}

type InputFilterConfig = {
  key: string
  label: string
  type: 'text' | 'number' | 'datetime-local'
  value: string | number
  onChange: (value: string) => void
  options?: never
}

type FilterConfig<TOption extends string = string> = SelectFilterConfig<TOption> | InputFilterConfig

interface Props<TOption extends string = string> {
  search?: SearchConfig | null
  filters?: FilterConfig<TOption>[]
  showFilters?: boolean
  showExport?: boolean
  onExport?: () => void
  onApplyFilters?: () => void
  onResetFilters?: () => void
}

export default function TableControls<TOption extends string = string>({
  search,
  showFilters = false,
  showExport = false,
  filters = [],
  onExport,
  onApplyFilters,
  onResetFilters,
}: Props<TOption>) {
  const t = useTranslations('tableControls')
  const hasSearch = search !== null && typeof search === 'object'
  const [filtersOpen, setFiltersOpen] = useState(false)
  const teamSubscription = useTeamStore(state => state.teamSubscription)
  const tariffId = teamSubscription?.tariff

  // Кнопка экспорта доступна для всех тарифов, кроме 1 и 4
  const isExportDisabled = tariffId === '1' || tariffId === '4'

  return (
    <div className={styles.controls}>
      {hasSearch && search && (
        <div className={`${styles.searchContainer} ${styles.rowOnMobile}`}>
          <div className={styles.searchInputWrapper}>
            <svg
              className={`${styles.searchIcon} lucide lucide-search`}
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
              <circle cx="11" cy="11" r="8"></circle>
              <path d="m21 21-4.3-4.3"></path>
            </svg>
            <input
              type="text"
              placeholder={search.placeholder || 'Поиск...'}
              value={search.value || ''}
              onChange={e => search.onChange(e.target.value)}
              className={styles.searchInput}
            />
          </div>
        </div>
      )}

      <div className={styles.rowOnMobile}>
        {showFilters && (
          <div className={styles.filterDropdownWrapper}>
            <button className={styles.filterBtn} onClick={() => setFiltersOpen(prev => !prev)}>
              <svg
                className="lucide lucide-filter"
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
                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
              </svg>
              {t('filters')}
            </button>
          </div>
        )}

        {showExport && (
          <button
            className={styles.exportBtn}
            onClick={onExport}
            disabled={isExportDisabled}
            title={isExportDisabled ? t('exportDisabled') : undefined}
          >
            <svg
              className="lucide lucide-download"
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
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            {t('export')}
          </button>
        )}
      </div>

      {filtersOpen && (
        <div className={styles.filtersMenu}>
          {filters.map(filter => (
            <div key={filter.key} className={styles.filterField}>
              <label>{filter.label}</label>
              {filter.type === 'select' ? (
                <select value={filter.value || ''} onChange={e => filter.onChange(e.target.value as TOption | '')}>
                  <option value="">—</option>
                  {filter.options?.map(opt => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input type={filter.type} value={filter.value || ''} onChange={e => filter.onChange(e.target.value)} />
              )}
            </div>
          ))}

          <div className={styles.filterActions}>
            <button className={styles.applyBtn} onClick={onApplyFilters}>
              {t('apply')}
            </button>
            <button className={styles.resetBtn} onClick={onResetFilters}>
              {t('reset')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
