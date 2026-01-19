'use client';

import { ReactNode, useState, useEffect } from 'react'
import { useSearchParams, useRouter, usePathname } from 'next/navigation'
import { TTab } from '@/shared/types/profile.types'

import styles from './Tabs.module.css';

interface TabsProps {
  tabs: TTab[]
  defaultTab: TTab['value'] | ''
  render: ( data: { activeTab: TTab['value'] } ) => ReactNode
  useUrl?: boolean // Опциональный параметр для использования URL
  urlParam?: string // Имя параметра в URL (по умолчанию 'tab')
}
export default function Tabs({ tabs = [], defaultTab = '', render, useUrl = false, urlParam = 'tab' }: TabsProps) {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  
  // Если useUrl=true, используем URL параметр, иначе локальное состояние
  const urlTab = useUrl ? searchParams.get(urlParam) : null
  const initialTab = (urlTab as TTab['value']) || defaultTab || (tabs[0]?.value as TTab['value']) || 'profile'
  
  const [activeTab, setActiveTab] = useState<TTab['value']>(initialTab as TTab['value'])

  // Синхронизируем с URL при изменении searchParams (при перезагрузке страницы)
  useEffect(() => {
    if (!useUrl) return
    
    // Если есть вкладка в URL, используем её (при перезагрузке страницы)
    if (urlTab) {
      // Проверяем, что вкладка из URL валидна
      const isValidTab = tabs.some(tab => tab.value === urlTab)
      if (isValidTab) {
        setActiveTab(urlTab as TTab['value'])
      }
    }
    // Если в URL нет вкладки, но есть defaultTab, используем его и обновляем URL
    else if (defaultTab) {
      const params = new URLSearchParams(searchParams.toString())
      params.set(urlParam, defaultTab)
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
      setActiveTab(defaultTab)
    }
    // Если нет ни URL, ни defaultTab, используем первую вкладку и обновляем URL
    else if (tabs.length > 0 && tabs[0]?.value) {
      const firstTab = tabs[0].value as TTab['value']
      const params = new URLSearchParams(searchParams.toString())
      params.set(urlParam, firstTab)
      router.replace(`${pathname}?${params.toString()}`, { scroll: false })
      setActiveTab(firstTab)
    }
    // Используем только примитивные значения в зависимостях
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlTab, useUrl, pathname, urlParam, defaultTab])

  const handleTabChange = (tabValue: TTab['value']) => {
    setActiveTab(tabValue)
    
    // Если useUrl=true, обновляем URL
    if (useUrl) {
      const params = new URLSearchParams(searchParams.toString())
      params.set(urlParam, tabValue)
      router.push(`${pathname}?${params.toString()}`, { scroll: false })
    }
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.tabsRow}>
        {tabs.map((tab) => (
          <button
            key={tab.value}
            onClick={() => handleTabChange(tab.value)}
            className={`${styles.tab} ${
              activeTab === tab.value ? styles.active : ''
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className={styles.tabContent}>
        {render({ activeTab })}
      </div>
    </div>
  );
}
