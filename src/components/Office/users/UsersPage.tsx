'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import UsersControls from '@/components/Office/users/UsersControls';
import SectionContainer from '@/components/Office/SectionContainer';
import UsersTable from '@/components/Office/users/UsersTable';
import { useTeamStore } from '@/shared/store/team.store';
import { useUserStore } from '@/shared/store/user.store';
import { useOfficeStore } from '@/shared/store/office.store';
import { useTranslations } from 'next-intl';
import type { TWorkerStats } from '@/shared/types/office.types';
import type { TTeamMember } from '@/shared/types/team.types';
import { useFormatDuration } from '@/shared/utils/useFormatDuration';
import { buildUsersCsv, filterUsers, makeUsersCsvFilename } from './users.utils';
import type { TFilters } from './users.types';
import styles from './UsersPage.module.css';

/** Участников команды (ibronevik) в формат строк таблицы «Пользователи Системы» — как на макете с именем и email */
function teamMembersToWorkerStats(members: TTeamMember[]): TWorkerStats[] {
  return members.map((m) => ({
    id: Number(m.u_id) || 0,
    name: m.u_name?.trim() || `Участник ${m.u_id}`,
    email: m.u_email?.trim() || undefined,
    status: 'offline',
    activeTime: 0,
    productivity: 0,
    lastActivityTime: new Date(0),
    productiveTimes: { productive: 0, distracting: 0, neutral: 0 },
  }))
}

export default function UsersPage() {
  const t = useTranslations();
  const tUsersTable = useTranslations('UsersTable');
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<TFilters>({ status: '', timeFrom: null, timeTo: null });
  const [firstCarCode, setFirstCarCode] = useState<string | null>(null);
  const formatDuration = useFormatDuration();

  const currentTeam = useTeamStore(state => state.currentTeam);
  const inviteCode = useTeamStore(state => state.inviteCode);
  const getCarInviteCodes = useTeamStore(state => state.getCarInviteCodes);
  const getTeamAdminId = useTeamStore(state => state.getTeamAdminId);
  const fetchTeamMembers = useTeamStore(state => state.fetchTeamMembers);
  const teamMembers = useTeamStore(state => state.teamMembers);
  const teamMembersLoading = useTeamStore(state => state.teamMembersLoading);
  const officeUsers = useOfficeStore(state => state.users);
  const user = useUserStore(state => state.user);
  const [copied, setCopied] = useState(false);

  /** Одна таблица «Пользователи Системы»: при наличии данных GFPS — они, иначе участники команды из ibronevik (как на макете) */
  const tableUsers = useMemo(() => {
    if (officeUsers.length > 0) return officeUsers
  }, [officeUsers])

  const usersForTable = tableUsers !== undefined ? tableUsers : officeUsers

  const filteredUsers = useMemo(
    () => filterUsers(usersForTable || [], searchQuery, filters),
    [usersForTable, searchQuery, filters]
  )

  const currentTeamAny = currentTeam as any;
  const isAdmin = currentTeam && user && getTeamAdminId(currentTeam) === String(user.u_id);

  // Код приглашения: group_invite_code или первый car-код (если нет группового)
  const groupCode = inviteCode ||
    currentTeamAny?.details?.group_invite_code ||
    currentTeam?.c_details?.group_invite_code ||
    null;
  const displayInviteCode = groupCode || firstCarCode;

  // Для админа при отсутствии группового кода подгружаем car-коды
  useEffect(() => {
    if (!currentTeam?.c_id || !isAdmin || groupCode) {
      setFirstCarCode(null);
      return;
    }
    getCarInviteCodes(currentTeam.c_id)
      .then((codes) => {
        const keys = Object.keys(codes || {});
        setFirstCarCode(keys.length > 0 ? keys[0] : null);
      })
      .catch(() => setFirstCarCode(null));
  }, [currentTeam?.c_id, isAdmin, groupCode, getCarInviteCodes])

  // Участники команды (ibronevik car/members)
  useEffect(() => {
    if (!currentTeam?.c_id) return;
    fetchTeamMembers(currentTeam.c_id).catch(() => {});
  }, [currentTeam?.c_id, fetchTeamMembers])

  const handleCopyCode = async () => {
    if (!displayInviteCode) return
    const toCopy = firstCarCode && displayInviteCode === firstCarCode && currentTeam?.c_id
      ? `${currentTeam.c_id}:${firstCarCode}`
      : displayInviteCode
    try {
      await navigator.clipboard.writeText(toCopy)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Failed to copy invite code:', err)
    }
  }

  const handleExportCsv = () => {
    const csv = buildUsersCsv(filteredUsers, tUsersTable, formatDuration)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = makeUsersCsvFilename('users')
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <main>
      <SectionContainer titleKey="sectionSystemUsers">
        {currentTeam && (
          <div className={styles.inviteCodeContainer}>
            <span className={styles.inviteCodeLabel}>{t('sections.inviteCodeLabel')}</span>
            <div className={styles.inviteCodeWrapper}>
              {displayInviteCode ? (
                <>
                  <code className={styles.inviteCode}>{currentTeam.c_id}:{displayInviteCode}</code>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className={styles.copyButton}
                    title={t('sections.copyInviteCode')}
                  >
                    {copied ? (t('sections.copied')) : (t('sections.copy'))}
                  </button>
                </>
              ) : (
                <span className={styles.noCodeMessage}>
                  {isAdmin
                    ? (t('sections.inviteCodeCreateInSettings'))
                    : (t('sections.inviteCodeNotGenerated'))}
                  {isAdmin && (
                    <Link href="/office?tab=settings" className={styles.settingsLink}>
                      {' '}{t('sections.goToSettings')}
                    </Link>
                  )}
                </span>
              )}
            </div>
          </div>
        )}        
        
        { /** {isAdmin && officeUsers.length === 0 && teamMembers.length <= 1 && !teamMembersLoading && (
          <p className={styles.membersFromServerHint} title={t('sections.membersFromServerHint') || ''}>
            {t('sections.membersFromServerHint')}
          </p>
        )} */}
        <UsersControls
          onSearch={setSearchQuery}
          onFilterChange={setFilters}
          onExport={handleExportCsv}
        />
        {teamMembersLoading && officeUsers.length === 0 ? (
          <p className={styles.teamMembersEmpty}>{t('sections.loading')}</p>
        ) : (
          <UsersTable
            searchQuery={searchQuery}
            filters={filters}
            users={usersForTable}
          />
        )}
      </SectionContainer>
    </main>
  );
}
