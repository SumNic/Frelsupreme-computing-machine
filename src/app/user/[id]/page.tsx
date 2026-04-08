'use client'

import { useState, useEffect, use, useMemo } from 'react'
import UserPageHeader from '@/components/User/UserPageHeader'
import { notFound } from 'next/navigation'
import UserStats from '@/components/User/UserStats'
import UserTabs from '@/components/User/UserTabs'
import UserOverview from '@/components/User/Overview/UserOverview'
import UserWebsitesTab from '@/components/User/Websites/UserWebsitesTab'
import UserAppsTab from '@/components/User/Apps/UserAppsTab'
import UserAnalytics from '@/components/User/Analytics/UserAnalytics'
import UserTimeline from '@/components/User/Timeline/UserTimeline'
import { PrivateRoute } from '@/components/common/PrivateRoute'
import { useOfficeStore } from '@/shared/store/office.store'
import { useTeamStore } from '@/shared/store/team.store'
import { useUserStore } from '@/shared/store/user.store'
import { useRolesStore } from '@/shared/store/roles.store'
import { TWorkerStats } from '@/shared/types/office.types'
import { TTeamMember } from '@/shared/types/team.types'
import { OVERVIEW_POLL_INTERVAL_MS } from '@/shared/constants'
import { TRole } from '@/shared/api/ibronevik.service'
import { TBucketDocument } from '@/shared/types/gfps.types'

/** Минимальный TWorkerStats для участника без данных GFPS (например из Ibronevik) */
function memberToWorkerStats(m: TTeamMember, _roles: TRole[]): TWorkerStats {
  const id = Number(m.u_id) || 0
  const uuid = m.u_id || String(id)
  const worker = {
    id,
    uuid,
    created: m.joined_at ?? new Date(0).toISOString(),
    username: m.u_name?.trim() || `Участник ${m.u_id}`,
    email: m.u_email?.trim() || '',
    role_id: m.u_role ? String(m.u_role) : undefined,
    invitation: null,
  }
  const emptyProductivity = {
    productive: { duration: 0, percent: 0 },
    neutral: { duration: 0, percent: 0 },
    distracting: { duration: 0, percent: 0 },
    afk: { duration: 0, percent: 0 },
  }
  const emptyProductivityByTimeSlots = [
    { timeSlot: '09:00 - 12:00', productivity: { productive: 0, neutral: 0, distracting: 0, afk: 0 } },
    { timeSlot: '12:00 - 15:00', productivity: { productive: 0, neutral: 0, distracting: 0, afk: 0 } },
    { timeSlot: '15:00 - 18:00', productivity: { productive: 0, neutral: 0, distracting: 0, afk: 0 } },
  ]
  return {
    worker,
    status: 'offline',
    agent: {} as TBucketDocument,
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
    appsActivity: [],
    sitesActivity: [],
    productivityByTimeSlots: emptyProductivityByTimeSlots,
    topApps: [],
    topSites: [],
    totalDurationByProductivityForApps: { productive: 0, neutral: 0, distracting: 0 },
    teamProductivityOverview: { percent: 0, duration: 0, top: 0 },
  } as TWorkerStats
}

/** Минимальный TWorkerStats из текущего пользователя (профиль «себя») */
function userToWorkerStats(u: {
  u_id: string
  u_name?: string | null
  u_email?: string | null
  u_role?: number
}, _roles: TRole[]): TWorkerStats {
  const id = Number(u.u_id) || 0
  const worker = {
    id,
    uuid: u.u_id,
    created: new Date(0).toISOString(),
    username: (u.u_name || '').trim() || `Пользователь ${u.u_id}`,
    email: (u.u_email || '').trim() || '',
    role_id: u.u_role ? String(u.u_role) : undefined,
    invitation: null,
  }
  const emptyProductivity = {
    productive: { duration: 0, percent: 0 },
    neutral: { duration: 0, percent: 0 },
    distracting: { duration: 0, percent: 0 },
    afk: { duration: 0, percent: 0 },
  }
  const emptyProductivityByTimeSlots = [
    { timeSlot: '09:00 - 12:00', productivity: { productive: 0, neutral: 0, distracting: 0, afk: 0 } },
    { timeSlot: '12:00 - 15:00', productivity: { productive: 0, neutral: 0, distracting: 0, afk: 0 } },
    { timeSlot: '15:00 - 18:00', productivity: { productive: 0, neutral: 0, distracting: 0, afk: 0 } },
  ]
  return {
    worker,
    status: 'offline',
    agent: {} as TBucketDocument,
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
    appsActivity: [],
    sitesActivity: [],
    productivityByTimeSlots: emptyProductivityByTimeSlots,
    topApps: [],
    topSites: [],
    totalDurationByProductivityForApps: { productive: 0, neutral: 0, distracting: 0 },
    teamProductivityOverview: { percent: 0, duration: 0, top: 0 },
  } as TWorkerStats
}

export default function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const users = useOfficeStore(state => state.users)
  const getOverviewData = useOfficeStore(state => state.getOverviewData)
  const currentTeam = useTeamStore(state => state.currentTeam)
  const teamMembers = useTeamStore(state => state.teamMembers)
  const fetchTeamMembers = useTeamStore(state => state.fetchTeamMembers)
  const user = useUserStore(state => state.user)
  const roles = useRolesStore(state => state.roles)
  const loadRoles = useRolesStore(state => state.loadRoles)

  const { id } = use(params)
  const idNum = id ? parseInt(id, 10) : NaN

  const [employee, setEmployee] = useState<TWorkerStats | null>(null)
  const [resolved, setResolved] = useState(false)

  const [isRangeLoading, setIsRangeLoading] = useState(false)
  const queryEvents = useOfficeStore(state => state.queryEvents)

  const getDefaultWeekRange = () => {
    const now = new Date()
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999)
    const start = new Date(end)
    start.setDate(end.getDate() - 6)
    start.setHours(0, 0, 0, 0)
    return { from: start, to: end }
  }

  useEffect(() => {
    if (queryEvents.start || queryEvents.end) return
    try {
      const raw = sessionStorage.getItem('officeDateRange')
      if (raw) {
        const parsed = JSON.parse(raw)
        const from = parsed?.from ? new Date(parsed.from) : undefined
        const to = parsed?.to ? new Date(parsed.to) : undefined
        if (from && to) {
          useOfficeStore.setState({ queryEvents: { start: from, end: to } })
          return
        }
      }
    } catch {
      // ignore storage errors
    }
    const { from, to } = getDefaultWeekRange()
    useOfficeStore.setState({ queryEvents: { start: from, end: to } })
    try {
      sessionStorage.setItem('officeDateRange', JSON.stringify({ from: from.toISOString(), to: to.toISOString() }))
    } catch {
      // ignore storage errors
    }
  }, [queryEvents.start, queryEvents.end])

  useEffect(() => {
    if (user?.u_id) {
      loadRoles()
    }
  }, [user?.u_id, loadRoles])

  const dateRange = { from: queryEvents.start, to: queryEvents.end }

  const handleDateChange = (range: { from: Date | undefined; to: Date | undefined }) => {
    useOfficeStore.setState({
      queryEvents: {
        start: range.from,
        end: range.to,
      },
    })
    try {
      const payload = {
        from: range.from ? range.from.toISOString() : null,
        to: range.to ? range.to.toISOString() : null,
      }
      sessionStorage.setItem('officeDateRange', JSON.stringify(payload))
    } catch {
      // ignore storage errors
    }
  }

  useEffect(() => {
    if (!currentTeam?.c_id) return
    if ((dateRange.from && dateRange.to) || (!dateRange.from && !dateRange.to)) {
      setIsRangeLoading(true)
      getOverviewData()
        .catch(() => {})
        .finally(() => setIsRangeLoading(false))
    } else {
      setIsRangeLoading(false)
    }
  }, [currentTeam?.c_id, dateRange.from, dateRange.to, getOverviewData])

  useEffect(() => {
    if (!currentTeam?.c_id) return
    if (!((dateRange.from && dateRange.to) || (!dateRange.from && !dateRange.to))) return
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
  }, [currentTeam?.c_id, dateRange.from, dateRange.to, getOverviewData])

  // Загрузка overview и участников команды при необходимости; resolved = true когда данные для резолва готовы
  useEffect(() => {
    if (!currentTeam?.c_id) {
      return
    }
    Promise.all([
      users.length === 0 ? getOverviewData().catch(() => {}) : Promise.resolve(),
      fetchTeamMembers(currentTeam.c_id),
    ]).finally(() => setResolved(true))
  }, [currentTeam?.c_id, getOverviewData, fetchTeamMembers])

  // Резолв employee: себя (user.u_id), GFPS (users), иначе teamMembers по u_id
  useEffect(() => {
    if (idNum !== idNum) {
      setEmployee(null)
      return
    }
    // Страница «себя»: id совпадает с текущим пользователем — показываем профиль из user store
    // if (user && String(user.u_id) === String(id)) {
    //   setEmployee(userToWorkerStats(user, roles))
    //   return
    // }
    const fromGFPS = users.find(u => u.worker.id === idNum)
    if (fromGFPS) {
      setEmployee(fromGFPS)
      return
    }
    if (!resolved) return
    const member = teamMembers.find(m => String(m.u_id) === String(id) || Number(m.u_id) === idNum)
    if (member) {
      setEmployee(memberToWorkerStats(member, roles))
      return
    }
    setEmployee(null)
  }, [id, idNum, user, users, teamMembers, resolved])

  const roleName = useMemo(() => {
    if (!employee) return undefined
    const roleId = employee.worker.role_id
    const found = roles.find(r => String(r.r_id) === String(roleId))
    return found?.r_name
  }, [employee, roles])

  if (idNum !== idNum) notFound()
  if (!currentTeam?.c_id) return <div style={{ padding: '2rem', textAlign: 'center' }}>Загрузка...</div>
  if (!resolved && !employee) return <div style={{ padding: '2rem', textAlign: 'center' }}>Загрузка...</div>
  if (resolved && !employee) notFound()
  if (!employee) return null

  const tabComponents = {
    overview: UserOverview,
    apps: UserAppsTab,
    websites: UserWebsitesTab,
    timeline: UserTimeline,
    analytics: UserAnalytics,
  }

  return (
    <PrivateRoute>
      <main>
        <UserPageHeader employee={employee} roleName={roleName} dateRange={dateRange} onDateChange={handleDateChange} />
        {isRangeLoading && (
          <div style={{ padding: '0.75rem 2rem', textAlign: 'center', color: '#6b7280' }}>
            Загрузка данных по выбранному периоду...
          </div>
        )}
        <div style={{ boxSizing: 'border-box', maxWidth: '1200px', margin: '0 auto', marginTop: '2rem' }}>
          <UserStats user={employee} />
          <UserTabs>
            {({ activeTab }: { activeTab: keyof typeof tabComponents }) => {
              const Component = tabComponents[activeTab]
              return <Component user={employee} />
            }}
          </UserTabs>
        </div>
      </main>
    </PrivateRoute>
  )
}
