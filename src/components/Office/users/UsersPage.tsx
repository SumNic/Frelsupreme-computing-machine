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
  const [searchQuery, setSearchQuery] = useState('')
  const [filters, setFilters] = useState<TFilters>({ status: '', timeFrom: null, timeTo: null })

  const currentTeam = useTeamStore(state => state.currentTeam)
  const inviteCode = useTeamStore(state => state.inviteCode)
  const getCarInviteCodes = useTeamStore(state => state.getCarInviteCodes)
  const getTeamAdminId = useTeamStore(state => state.getTeamAdminId)
  const fetchTeamMembers = useTeamStore(state => state.fetchTeamMembers)
  const teamMembersLoading = useTeamStore(state => state.teamMembersLoading)
  const officeUsers = useOfficeStore(state => state.users)
  const user = useUserStore(state => state.user)
  const [copied, setCopied] = useState(false)

  /** Одна таблица «Пользователи Системы»: при наличии данных GFPS — они, иначе участники команды из ibronevik (как на макете) */
  const tableUsers = useMemo(() => {
    if (officeUsers.length > 0) return officeUsers
  }, [officeUsers])

  const usersForTable = tableUsers !== undefined ? tableUsers : officeUsers


  const currentTeamAny = currentTeam as any
  const isAdmin = currentTeam && user && getTeamAdminId(currentTeam) === String(user.u_id)

  // Код приглашения: group_invite_code или первый car-код (если нет группового)
  const groupCode =
    inviteCode || currentTeamAny?.details?.group_invite_code || currentTeam?.c_details?.group_invite_code || null

  // Участники команды (ibronevik car/members)
  useEffect(() => {
    if (!currentTeam?.c_id) return
    fetchTeamMembers(currentTeam.c_id).catch(() => {})
  }, [currentTeam?.c_id, fetchTeamMembers])



  return (
    <div className="mainContent">
      <SectionContainer titleKey="sectionSystemUsers">
        {teamMembersLoading && officeUsers.length === 0 ? (
          <p className={styles.teamMembersEmpty}>{t('sections.loading')}</p>
        ) : (
          <UsersTable users={usersForTable} />
        )}
      </SectionContainer>
    </div>
  )
}
