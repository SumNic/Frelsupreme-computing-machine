'use client'

import { useState, useEffect, useMemo } from 'react'
import SectionContainer from '@/components/Office/SectionContainer'
import UsersTable from '@/components/Office/users/UsersTable'
import { useTeamStore } from '@/shared/store/team.store'
import { useUserStore } from '@/shared/store/user.store'
import { useOfficeStore } from '@/shared/store/office.store'
import { useTranslations } from 'next-intl'
import type { TFilters } from './users.types'
import styles from './UsersPage.module.css'

export default function UsersPage() {
  const t = useTranslations()

  const currentTeam = useTeamStore(state => state.currentTeam)
  const fetchTeamMembers = useTeamStore(state => state.fetchTeamMembers)
  const teamMembersLoading = useTeamStore(state => state.teamMembersLoading)
  const officeUsers = useOfficeStore(state => state.users)
  const lastOverviewFetchedAt = useOfficeStore(state => state.lastOverviewFetchedAt)
  const overviewLoadFailed = useOfficeStore(state => state.overviewLoadFailed)

  useEffect(() => {
    if (!currentTeam?.c_id) return
    fetchTeamMembers(currentTeam.c_id).catch(() => {})
  }, [currentTeam?.c_id, fetchTeamMembers])

  const showLoading = !lastOverviewFetchedAt && !overviewLoadFailed

  return (
    <div className="mainContent">
      <SectionContainer titleKey="sectionSystemUsers">
        {showLoading || (teamMembersLoading && officeUsers.length === 0) ? (
          <p className={styles.teamMembersEmpty}>{t('sections.loading')}</p>
        ) : (
          <UsersTable />
        )}
      </SectionContainer>
    </div>
  )
}
