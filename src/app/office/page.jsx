'use client'

import OfficeHeader from '@/components/Office/OfficeHeader'
import OfficeNavTabs from '@/components/Office/OfficeNav'

import OverviewPage from '@/components/Office/overview/OverviewPage'
import UsersPage from '@/components/Office/users/UsersPage'
import SettingsPage from '@/components/Office/settings/SettingsPage'
import { PrivateRoute } from '@/components/common/PrivateRoute'

const tabComponents = {
  overview: OverviewPage,
  users: UsersPage,
  settings: SettingsPage,
}

export default function OfficeCombinedPage() {
  return (
    <PrivateRoute>
      <OfficeHeader />
      <OfficeNavTabs defaultTab="overview">
        {({ activeTab }) => {
          const Component = tabComponents[activeTab]
          return <Component />
        }}
      </OfficeNavTabs>
    </PrivateRoute>
  )
}
