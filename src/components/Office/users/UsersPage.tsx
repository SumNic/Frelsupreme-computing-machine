'use client';

import { useState, useEffect } from 'react';
import UsersControls from '@/components/Office/users/UsersControls';
import SectionContainer from '@/components/Office/SectionContainer';
import UsersTable from '@/components/Office/users/UsersTable';
import { useTeamStore } from '@/shared/store/team.store';
import { useTranslations } from 'next-intl';
import styles from './UsersPage.module.css';

export type TFilters = {
  status: string
  timeFrom: string | null
  timeTo: string | null
}

export default function UsersPage() {
  const t = useTranslations('sections');
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<TFilters>({ status: '', timeFrom: null, timeTo: null });
  
  const currentTeam = useTeamStore(state => state.currentTeam);
  const inviteCode = useTeamStore(state => state.inviteCode);
  const [copied, setCopied] = useState(false);

  // Код приглашения команды (group_invite_code) берется из car.details.group_invite_code или car.c_details.group_invite_code
  // Приоритет: сначала details.group_invite_code (как в реальном API), потом c_details.group_invite_code
  // НЕ используем ref_code пользователя (uid906) - это реферальный код, не код команды
  // Если кода нет, значит он еще не сгенерирован на бэкенде при создании команды
  const currentTeamAny = currentTeam as any
  const displayInviteCode = inviteCode || 
                            currentTeamAny?.details?.group_invite_code || 
                            currentTeam?.c_details?.group_invite_code ||
                            null;
  
  // Логируем для отладки
  useEffect(() => {
    if (currentTeam) {
      console.log('[UsersPage] currentTeam:', currentTeam)
      console.log('[UsersPage] currentTeam.c_details:', currentTeam.c_details)
      console.log('[UsersPage] currentTeam.details:', (currentTeam as any).details)
      console.log('[UsersPage] inviteCode из стора:', inviteCode)
      console.log('[UsersPage] displayInviteCode:', displayInviteCode)
    }
  }, [currentTeam, inviteCode, displayInviteCode])

  const handleCopyCode = async () => {
    if (displayInviteCode) {
      try {
        await navigator.clipboard.writeText(displayInviteCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error('Failed to copy invite code:', err);
      }
    }
  };

  return (
    <main>
      <SectionContainer titleKey="sectionSystemUsers">
        {currentTeam && (
          <div className={styles.inviteCodeContainer}>
            <span className={styles.inviteCodeLabel}>{t('inviteCodeLabel') || 'Код приглашения:'}</span>
            <div className={styles.inviteCodeWrapper}>
              {displayInviteCode ? (
                <>
                  <code className={styles.inviteCode}>{displayInviteCode}</code>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className={styles.copyButton}
                    title={t('copyInviteCode') || 'Скопировать код'}
                  >
                    {copied ? (t('copied') || 'Скопировано') : (t('copy') || 'Копировать')}
                  </button>
                </>
              ) : (
                <span className={styles.noCodeMessage}>
                  {t('inviteCodeNotGenerated') || 'Код будет сгенерирован на бэкенде'}
                </span>
              )}
            </div>
          </div>
        )}
        <UsersControls
          onSearch={setSearchQuery}
          onFilterChange={setFilters}
        />
        <UsersTable
          searchQuery={searchQuery}
          filters={filters}
        />
      </SectionContainer>
    </main>
  );
}
