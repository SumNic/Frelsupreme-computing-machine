'use client';

import { useState, useEffect, use } from 'react';
import UserPageHeader from '@/components/User/UserPageHeader';
import { notFound } from 'next/navigation';
import UserStats from '@/components/User/UserStats';
import UserTabs from '@/components/User/UserTabs';
import UserOverview from '@/components/User/Overview/UserOverview';
import UserWebsitesTab from '@/components/User/Websites/UserWebsitesTab';
import UserAppsTab from '@/components/User/Apps/UserAppsTab';
import UserAnalytics from '@/components/User/Analytics/UserAnalytics';
import UserTimeline from '@/components/User/Timeline/UserTimeline';
import { useOfficeStore } from '@/shared/store/office.store';
import { useTeamStore } from '@/shared/store/team.store';
import { useUserStore } from '@/shared/store/user.store';
import { TWorkerStats } from '@/shared/types/office.types';
import { TTeamMember } from '@/shared/types/team.types';

/** Минимальный TWorkerStats для участника без данных GFPS (например из Ibronevik) */
function memberToWorkerStats(m: TTeamMember): TWorkerStats {
  const id = Number(m.u_id) || 0;
  const emptyProductivity = { productive: { duration: 0, percent: 0 }, neutral: { duration: 0, percent: 0 }, distracting: { duration: 0, percent: 0 }, afk: { duration: 0, percent: 0 } };
  return {
    id,
    name: m.u_name?.trim() || `Участник ${m.u_id}`,
    email: m.u_email?.trim() || undefined,
    status: 'Offline',
    activeTime: 0,
    productivity: 0,
    lastActivityTime: new Date(0),
    productiveTimes: { productive: 0, distracting: 0, neutral: 0 },
    activityToday: 0,
    productivePercent: 0,
    activityByWeek: 0,
    afk: 0,
    lastActiveApp: undefined,
    lastActiveSite: undefined,
    productivityDurationToday: emptyProductivity,
    weeklyActivityOverview: [],
    role: m.u_role?.trim() || undefined,
  } as TWorkerStats & { role?: string };
}

/** Минимальный TWorkerStats из текущего пользователя (профиль «себя») */
function userToWorkerStats(u: { u_id: string; u_name?: string | null; u_email?: string | null; u_role?: string }): TWorkerStats & { role?: string } {
  const emptyProductivity = { productive: { duration: 0, percent: 0 }, neutral: { duration: 0, percent: 0 }, distracting: { duration: 0, percent: 0 }, afk: { duration: 0, percent: 0 } };
  return {
    id: Number(u.u_id) || 0,
    name: (u.u_name || '').trim() || `Пользователь ${u.u_id}`,
    email: (u.u_email || '').trim() || undefined,
    status: 'Offline',
    activeTime: 0,
    productivity: 0,
    lastActivityTime: new Date(0),
    productiveTimes: { productive: 0, distracting: 0, neutral: 0 },
    activityToday: 0,
    productivePercent: 0,
    activityByWeek: 0,
    afk: 0,
    lastActiveApp: undefined,
    lastActiveSite: undefined,
    productivityDurationToday: emptyProductivity,
    weeklyActivityOverview: [],
    role: (u.u_role || '').trim() || undefined,
  } as TWorkerStats & { role?: string };
}

export default function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const users = useOfficeStore(state => state.users);
  const getOverviewData = useOfficeStore(state => state.getOverviewData);
  const currentTeam = useTeamStore(state => state.currentTeam);
  const teamMembers = useTeamStore(state => state.teamMembers);
  const fetchTeamMembers = useTeamStore(state => state.fetchTeamMembers);
  const user = useUserStore(state => state.user);

  const { id } = use(params);
  const idNum = id ? parseInt(id, 10) : NaN;

  const [employee, setEmployee] = useState<TWorkerStats | null>(null);
  const [resolved, setResolved] = useState(false);

  const [dateRange, setDateRange] = useState({
    from: new Date('2025-07-01'),
    to: new Date('2025-07-05'),
  });

  // Загрузка overview и участников команды при необходимости; resolved = true когда данные для резолва готовы
  useEffect(() => {
    if (!currentTeam?.c_id) {
      setResolved(true);
      return;
    }
    Promise.all([
      users.length === 0 ? getOverviewData().catch(() => {}) : Promise.resolve(),
      fetchTeamMembers(currentTeam.c_id),
    ]).finally(() => setResolved(true));
  }, [currentTeam?.c_id, getOverviewData, fetchTeamMembers]);

  // Резолв employee: себя (user.u_id), GFPS (users), иначе teamMembers по u_id
  useEffect(() => {
    if (idNum !== idNum) {
      setEmployee(null);
      return;
    }
    // Страница «себя»: id совпадает с текущим пользователем — показываем профиль из user store
    if (user && String(user.u_id) === String(id)) {
      setEmployee(userToWorkerStats(user));
      return;
    }
    const fromGFPS = users.find(u => u.id === idNum);
    if (fromGFPS) {
      setEmployee(fromGFPS);
      return;
    }
    if (!resolved) return;
    const member = teamMembers.find(m => String(m.u_id) === String(id) || Number(m.u_id) === idNum);
    if (member) {
      setEmployee(memberToWorkerStats(member));
      return;
    }
    setEmployee(null);
  }, [id, idNum, user, users, teamMembers, resolved]);

  if (idNum !== idNum) notFound();
  if (!resolved && !employee) return <div style={{ padding: '2rem', textAlign: 'center' }}>Загрузка...</div>;
  if (resolved && !employee) notFound();
  if (!employee) return null;

  const tabComponents = {
    overview: UserOverview,
    apps: UserAppsTab,
    websites: UserWebsitesTab,
    timeline: UserTimeline,
    analytics: UserAnalytics,
  };

  return (
    <main>
      <UserPageHeader
        employee={employee}
        dateRange={dateRange}
        onDateChange={setDateRange}
      />
      <div style={{ boxSizing: 'border-box', maxWidth: '1200px', margin: '0 auto', marginTop: '2rem' }}>
        <UserStats user={employee} />
        <UserTabs>
          {({ activeTab }: { activeTab: keyof typeof tabComponents }) => {
            const Component = tabComponents[activeTab];
            return (
              <Component user={employee} />
            );
          }}
        </UserTabs>
      </div>
    </main>
  );
}
