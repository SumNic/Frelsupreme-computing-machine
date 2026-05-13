'use client'

import { useEffect } from 'react'
import OfficeNavTabs from '@/components/Office/OfficeNav'

import OverviewPage from '@/components/Office/overview/OverviewPage'
import UsersPage from '@/components/Office/users/UsersPage'
import SettingsPage from '@/components/Office/settings/SettingsPage'
import { PrivateRoute } from '@/components/common/PrivateRoute'
import UnifiedHeader from '@/components/common/UnifiedHeader'
import { useOfficeStore } from '@/shared/store/office.store'
import { useTeamStore } from '@/shared/store/team.store'
import { OVERVIEW_POLL_INTERVAL_MS } from '@/shared/constants'

const tabComponents = {
  overview: OverviewPage,
  users: UsersPage,
  settings: SettingsPage,
}

export default function OfficeCombinedPage() {
  const currentTeam = useTeamStore(state => state.currentTeam)
  const getOverviewData = useOfficeStore(state => state.getOverviewData)

  useEffect(() => {
    if (!currentTeam?.c_id) return
    let isActive = true
    let inFlight = false

    const tick = () => {
      if (!isActive || inFlight) return
      inFlight = true
      getOverviewData()
        .catch(() => {})
        .finally(() => {
          inFlight = false
        })
    }

    tick()
    const id = setInterval(tick, OVERVIEW_POLL_INTERVAL_MS)
    return () => {
      isActive = false
      clearInterval(id)
    }
  }, [currentTeam?.c_id, getOverviewData])

  return (
    <PrivateRoute>
      <UnifiedHeader />
      <OfficeNavTabs defaultTab="overview">
        {({ activeTab }) => {
          const Component = tabComponents[activeTab]
          return <Component />
        }}
      </OfficeNavTabs>
    </PrivateRoute>
  )
}
