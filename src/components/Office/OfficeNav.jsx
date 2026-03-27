'use client'

import { useTranslations } from 'next-intl'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import Tabs from '@/components/common/Tabs'
import styles from './OfficeNav.module.css'

export default function OfficeNavTabs({ children, defaultTab = 'overview' }) {
  const t = useTranslations('tabs')

  const officeTabs = [
    { value: 'overview', label: t('overview') },
    { value: 'users', label: t('users') },
    { value: 'settings', label: t('settings') },
  ]

  return (
    <div className={styles.wrapper}>
      <Tabs tabs={officeTabs} defaultTab={defaultTab} render={children} useUrl={true} urlParam="tab" />
    </div>
  )
}
