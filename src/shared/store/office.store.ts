import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { tryCatch } from '../utils'
import { GFPSApiService } from '../api/gfps.servise'
import { TBucket, TEventDocument, TWorkerDocument } from '../types/gfps.types'
import { TActivitySummary, TTopApp, TTopSite, TWorkerStats, TWorkerTopApp } from '../types/office.types'
import { useUserStore } from './user.store'
import { useTeamStore } from './team.store'
import { TUserDetails } from '../types/user.types'
import { TGetManagerBucketsEventsRequest, TGetManagerBucketsResponse } from '../types/api.types'


interface TState {
  queryEvents: {
    start: Date | undefined
    end: Date | undefined
  }
  commonTime: number
  topApps: TTopApp[]
  topSites: TTopSite[]
  productiveTime: number
  averageProductivity: number
  averageDistracting: number
  averageNeutral: number
  workersOnline: number
  users: TWorkerStats[]
  overviewLoadFailed: boolean
}

interface TStore extends TState {
  getOverviewData: () => Promise<void>
}

const initialState: TState = {
  queryEvents: { start: undefined, end: undefined },
  commonTime: 0,
  topApps: [],
  topSites: [],
  productiveTime: 0,
  averageProductivity: 0,
  averageDistracting: 0,
  averageNeutral: 0,
  workersOnline: 0,
  users: [],
  overviewLoadFailed: false
}

export const useOfficeStore = create(
  devtools<TStore>((set, get) => ({
    ...initialState,

    getOverviewData: () => tryCatch({
      callback: async () => {
        set({ overviewLoadFailed: false })

        const currentTeam = useTeamStore.getState().currentTeam
        const team_id = currentTeam?.c_id ? parseInt(currentTeam.c_id, 10) : 0

        if (!team_id) {
          console.warn('No team selected, cannot fetch overview data')
          return
        }

        const token = typeof localStorage !== 'undefined' ? localStorage.getItem('token') : null
        const u_hash = typeof localStorage !== 'undefined' ? localStorage.getItem('u_hash') : null
        if (!token || !u_hash) {
          console.warn('No auth (token/u_hash), skipping overview fetch')
          return
        }

        let workersRes
        try {
          workersRes = await GFPSApiService.getManagerWorkers({ team_id })
        } catch (err: any) {
          const msg = err?.message ?? String(err)
          const isUnauthorized = msg.toLowerCase().includes('unauthorized') || err?.status === 'error'
          if (isUnauthorized) {
            try {
              await new Promise(r => setTimeout(r, 1500))
              workersRes = await GFPSApiService.getManagerWorkers({ team_id })
            } catch (retryErr: any) {
              set({ ...initialState, overviewLoadFailed: true })
              return
            }
          } else {
            throw err
          }
        }

        const workersDoc = workersRes.data.data.workers

        let commonTime = 0
        let topApps: TTopApp[] = []
        let topSites: TTopSite[] = []
        const productiveTimes = {
          productive: 0,
          distracting: 0,
          neutral: 0
        }
        let workersOnline: Record<string, 1> = {}
        let users: TWorkerStats[] = []

        for (const worker of workersDoc) {
          const bucketsRes = await GFPSApiService.getManagerBuckets({ users: [worker.id], team_id })
          
          const bucketsObj = bucketsRes.data.data.buckets[worker.id]

          const eventsRes = await queryEvents(bucketsObj, get().queryEvents)
          const eventsDoc = eventsRes.data.data.events

          const buckets = getBuckets(bucketsObj)

          // Извлекаем массив категорий из u_details
          const u_details = useUserStore.getState().user?.u_details
          let details: TUserDetails[] | null = null

          if (u_details) {
            
            // Если это объект с полем categories
            if (typeof u_details === 'object' && !Array.isArray(u_details) && 'categories' in u_details) {
              const categories = (u_details as any).categories
              if (Array.isArray(categories)) {
                details = categories
              } else if (typeof categories === 'object' && categories !== null) {
                // Если categories - это объект с числовыми ключами, преобразуем в массив
                details = Object.values(categories)
              }
            }
            // Если это массив категорий напрямую
            else if (Array.isArray(u_details)) {
              details = u_details
            }
          }
          
          const browserRegexes = getBrowserRegexes(details)
          
          const categorisedApps = getCategorisedApps({ details, buckets, eventsDoc, browserRegexes })
          const categorisedSites = getCategorisedSites({ details, buckets, eventsDoc, browserRegexes })

          let allEvents: TEventDocument[] = []

          buckets.forEach(el => {
            const events = eventsDoc[el.hash]
            if (el.type === 'afkstatus') {
              return
            }
            events.forEach(ev => {
              const overlapSeconds = getEventOverlapSeconds(ev)
              if (overlapSeconds <= 0) return
              const clippedStartMs = getEventClippedStartMs(ev)
              const adjustedEvent = overlapSeconds === ev.duration
                ? ev
                : { ...ev, duration: overlapSeconds, timestamp: new Date(clippedStartMs).toISOString() }
              allEvents.push(adjustedEvent)
              if (isSiteEvent(adjustedEvent, browserRegexes)) {
                calculateTopSites(adjustedEvent, topSites, categorisedSites, productiveTimes, worker.id)
              } else {
                calculateTopApps(adjustedEvent, topApps, categorisedApps, productiveTimes, worker.id)
              }
              commonTime += secondsToMinutes(adjustedEvent.duration)
              calculateUsersStats(users, workersOnline, worker, adjustedEvent, browserRegexes, categorisedApps, categorisedSites)
            })
          })

          users = users.map(user => {
            if (user.id === worker.id) {
              const time = calculateActiveTime(allEvents)
              const lastEvents = getLastActiveAppAndSite(allEvents, browserRegexes)
              const afk = calculateIdleTimeToday(allEvents)
              const productivityDuration = getTotalDurationForProductivityToday(allEvents, categorisedApps, categorisedSites, browserRegexes, afk)
              const totalActiveToday = productivityDuration.productive.duration + productivityDuration.neutral.duration + productivityDuration.distracting.duration
              const totalWithAfk = totalActiveToday + productivityDuration.afk.duration
              const productivityTodayPercent = totalWithAfk > 0
                ? Math.round((productivityDuration.productive.duration / totalWithAfk) * 100)
                : 0
              const weeklyActivityOverview = getWeeklyActivityOverview(allEvents, categorisedApps, categorisedSites, browserRegexes, afk)
              const activitySummary = getActivitySummary(allEvents, categorisedApps, categorisedSites, browserRegexes, afk)
              const sessions = calculateAppSessions(allEvents, browserRegexes)
              const productivityByTimeSlots = getProductivityPercentageByTimeSlots(allEvents, categorisedApps, categorisedSites, browserRegexes, afk)
              const topAppsAndSites = getTopAppsAndSites(allEvents, categorisedApps, categorisedSites, browserRegexes)
              const totalDurationByProductivityForApps = getTotalDurationByProductivityForApps(allEvents, categorisedApps, categorisedSites, browserRegexes)
              user.activityToday = time.totalDuration
              user.activeTime = time.totalDuration
              user.productivePercent = productivityTodayPercent
              user.sessions = sessions
              user.status = workersOnline[worker.id] ? 'online' : 'offline'
              user.activityByWeek = calculateTotalDurationForWeek(allEvents)
              user.afk = afk
              user.lastActiveApp = lastEvents.lastApp
              user.lastActiveSite = lastEvents.lastSite
              user.productivityDurationToday = productivityDuration
              user.weeklyActivityOverview = weeklyActivityOverview
              user.appsActivity = activitySummary.appsActivity
              user.sitesActivity = activitySummary.sitesActivity
              user.productivityByTimeSlots = productivityByTimeSlots
              user.topApps = topAppsAndSites.topApps
              user.topSites = topAppsAndSites.topSites
              user.totalDurationByProductivityForApps = totalDurationByProductivityForApps
            }
            return user
          })

          let commonActiveTime = 0
          let commonProductiviyTimeAtDay = 0

          users.forEach(user => {
            const totalDuration = user.weeklyActivityOverview?.reduce((sum, day) => sum + day.duration, 0)
            commonActiveTime += user.activeTime
            commonProductiviyTimeAtDay += (totalDuration || 0) / 7
          })

          users = users.map(user => {
            const productiviyTimeAtDay = (user.weeklyActivityOverview?.reduce((sum, day) => sum + day.duration, 0) || 0) / 7
            user.teamProductivityOverview = {
              percent: Math.round(commonActiveTime / user.activeTime * 100),
              duration: Math.round(commonProductiviyTimeAtDay / (productiviyTimeAtDay || 1)),
              top: 0
            }
            return user
          })

          users = users.map(user => {
            if (user.teamProductivityOverview?.top !== undefined) {
              user.teamProductivityOverview!.top = users.toSorted((a, b) => (
                a.teamProductivityOverview!.percent - b.teamProductivityOverview!.percent
              )).findIndex(user => user.id === worker.id) + 1
            }
            return user
          })
        }

        set({
          commonTime: Math.round(commonTime),
          topApps: topApps.sort((a, b) => b.duration - a.duration),
          topSites: topSites.sort((a, b) => b.duration - a.duration),
          productiveTime: Math.round(productiveTimes.productive),
          averageProductivity: Math.round(productiveTimes.productive / commonTime * 100),
          averageDistracting: Math.round(productiveTimes.distracting / commonTime * 100),
          averageNeutral: Math.floor(productiveTimes.neutral / commonTime * 100),
          workersOnline: Object.keys(workersOnline).length,
          users
        })
      }
    }),

  }))
)

const queryEvents = async (
  bucketsObj: TGetManagerBucketsResponse['data']['buckets'][number],
  queryEvents: TState['queryEvents']
) => {

  const query: TGetManagerBucketsEventsRequest = {
    buckets: Object.keys(bucketsObj)
  }

  if ( queryEvents.start && queryEvents.end ) {
    query.start = queryEvents.start
    query.end = queryEvents.end
    query.limit = -1
  }

  return GFPSApiService.getManagerBucketsEvents(query)
}

const getBuckets = ( bucketsObj: TGetManagerBucketsResponse['data']['buckets'][number] ) => {
  const buckets: TBucket[] = []

  for ( const key in bucketsObj ) {
    const bucketEl = bucketsObj[key]
    if ( bucketEl.type !== 'afkstatus' ) {
      buckets.push({
        type: bucketEl.type,
        hash: key
      })
    }
    
  }

  return buckets
}

const calculateTopApps = (
  ev: TEventDocument,
  topApps: TTopApp[],
  categorisedApps: { name: string, productivity: TUserDetails["eff_typ"] }[],
  productiveTimes: { productive: number, distracting: number, neutral: number },
  worker_id: number
) => {
  if ( ev.data.app ) {
    const appName = ev.data.title ? ev.data.app+' - '+ev.data.title : ev.data.app
    let productivity = categorisedApps.find(el => el.name === appName)
    if ( !productivity ) productivity = categorisedApps.find(el => el.name === ev.data.app)
    const topAppIndex = topApps.findIndex(el => el.name === (productivity?.name || ev.data.app))
    if ( productivity ) {
      productiveTimes[productivity.productivity] += secondsToMinutes(ev.duration)
    } else {
      productiveTimes.neutral += secondsToMinutes(ev.duration)
    }
    if ( topAppIndex === -1 ) {
      topApps.push({
        id: ev.id,
        name: productivity?.name || ev.data.app,
        title: ev.data.title,
        users: [worker_id],
        duration: secondsToMinutes(ev.duration),
        productivity: productivity?.productivity || "neutral"
      })
    } else {
      const topApp = topApps[topAppIndex]
      topApps[topAppIndex] = {
        ...topApp,
        duration: topApp.duration + secondsToMinutes(ev.duration),
        users: topApp.users.includes(worker_id) ? topApp.users : [...topApp.users, worker_id]
      }
    }
  }
}

const calculateTopSites = (
  ev: TEventDocument,
  topSites: TTopSite[],
  categorisedSites: { name: string, productivity: TUserDetails["eff_typ"] }[],
  productiveTimes: { productive: number, distracting: number, neutral: number },
  worker_id: number
) => {
  if ( ev.data.title || ev.data.app ) {
    const baseName = ev.data.title || ev.data.app || ''
    if (!baseName) return
    let siteName = (ev.data.app && ev.data.title) ? `${ev.data.app} - ${ev.data.title}` : baseName
    let productivity = categorisedSites.find(el => el.name === siteName)
    const topSiteIndex = topSites.findIndex(el => el.name === (productivity?.name || baseName))
    if ( productivity ) {
      productiveTimes[productivity.productivity] += secondsToMinutes(ev.duration)
    } else {
      productiveTimes.neutral += secondsToMinutes(ev.duration)
    }
    if ( topSiteIndex === -1 ) {
      topSites.push({
        id: ev.id,
        name: productivity?.name || baseName,
        title: ev.data.title,
        visits: { [worker_id]: 1 },
        duration: secondsToMinutes(ev.duration),
        productivity: productivity?.productivity || "neutral"
      })
    } else {
      const topSite = topSites[topSiteIndex]
      topSite.visits[worker_id] += 1
      topSites[topSiteIndex] = {
        ...topSite,
        duration: topSite.duration + secondsToMinutes(ev.duration),
        visits: topSite.visits
      }
    }
  }
}

interface GetCategorisedAppsProps {
  details: TUserDetails[] | null
  buckets: TBucket[]
  eventsDoc: { [hash: string]: TEventDocument[] }
  browserRegexes: RegExp[]
}
function getCategorisedApps({ details, buckets, eventsDoc, browserRegexes }: GetCategorisedAppsProps) {

  const categorisedAppsObj = details?.reduce<Record<string, { name: string, productivity: TUserDetails['eff_typ'] }[]>>((acc, detail) => {
    if (isSiteRule(detail)) {
      return acc
    }
    buckets.forEach(el => {
      const events = eventsDoc[el.hash]
      
      events.forEach(ev => {
        if ( ev.data.app && !isSiteEvent(ev, browserRegexes) ) {
          const reg = new RegExp(detail.rule.regex?.toLocaleLowerCase() || '""')
          const title = ev.data.title.toLocaleLowerCase()
          const name = ev.data.app!.toLocaleLowerCase()
          let productivity = null
          if ( reg.test(title) || reg.test(name) ) {
            productivity = detail.eff_typ
          }
          const key = detail.name.join('.')
          if ( !acc[key] ) {
            acc[key] = []
          }
          let appName = ev.data.app
          if ( !productivity ) {
            acc[key].push({
              name: appName,
              productivity: 'neutral'
            })
            return acc
          }
          appName = ev.data.title ? ev.data.app+' - '+ev.data.title : ev.data.app
          if ( acc[key].find(el => el.name === appName) ) {
            return acc
          }
          acc[key].push({
            name: appName,
            productivity
          })
        }
      })
    })
    return acc
  }, {})

  return Object.values(categorisedAppsObj || {}).reduce((acc, curr) => acc.concat(curr), [])
}

interface GetCategorisedSitesProps {
  details: TUserDetails[] | null
  buckets: TBucket[]
  eventsDoc: { [hash: string]: TEventDocument[] }
  browserRegexes: RegExp[]
}
function getCategorisedSites({ details, buckets, eventsDoc, browserRegexes }: GetCategorisedSitesProps) {

  const categorisedSitesObj = details?.reduce<Record<string, { name: string, productivity: TUserDetails['eff_typ'] }[]>>((acc, detail) => {
    if (!isSiteRule(detail)) {
      return acc
    }
    buckets.forEach(el => {
      const events = eventsDoc[el.hash]
      events.forEach(ev => {
        if (!isSiteEvent(ev, browserRegexes)) return
        const reg = new RegExp(detail.rule.regex?.toLocaleLowerCase() || '""')
        const title = ev.data.title?.toLocaleLowerCase() || ''
        const appName = ev.data.app?.toLocaleLowerCase() || ''
        let productivity = null
        if ( reg.test(title) || (appName && reg.test(appName)) ) {
          productivity = detail.eff_typ
        }
        const key = detail.name.join('.')
        if ( !acc[key] ) {
          acc[key] = []
        }
        const baseName = ev.data.title || ev.data.app || ''
        if (!baseName) return acc
        if ( !productivity ) {
          acc[key].push({
            name: baseName,
            productivity: 'neutral'
          })
          return acc
        }
        const siteName = (ev.data.app && ev.data.title) ? `${ev.data.app} - ${ev.data.title}` : baseName
        if ( acc[key].find(el => el.name === siteName) ) {
          return acc
        }
        acc[key].push({
          name: siteName,
          productivity
        })
      })
    })
    return acc
  }, {})

  return Object.values(categorisedSitesObj || {}).reduce((acc, curr) => acc.concat(curr), [])
}

const calculateUsersStats = (
  users: TWorkerStats[],
  workersOnline: Record<string, 1>,
  worker: TWorkerDocument,
  ev: TEventDocument,
  browserRegexes: RegExp[],
  categorisedApps: { name: string, productivity: TUserDetails["eff_typ"] }[],
  categorisedSites: { name: string, productivity: TUserDetails["eff_typ"] }[],
) => {
  const wasInLastMinute = wasEventInLastMinute(ev.timestamp)
  if ( wasInLastMinute ) workersOnline[worker.id] = 1
  const userIndex = users.findIndex(el => el.id === worker.id)
  const u = users[userIndex]

  const lastTime = new Date(ev.timestamp)
  const currentTime = new Date(0)

  if ( !u ) {
    let productiveTimes = {
      productive: 0,
      distracting: 0,
      neutral: 0
    }
    let apps: TTopApp[] = []
    let sites: TTopSite[] = []
    let commonTime = Object.values(productiveTimes).reduce((acc, n) => acc + n, 0)
    let productivity = Math.round(productiveTimes.productive / commonTime * 100)

    if (isSiteEvent(ev, browserRegexes)) {
      calculateTopSites(ev, sites, categorisedSites, productiveTimes, worker.id)
    } else {
      calculateTopApps(ev, apps, categorisedApps, productiveTimes, worker.id)
    }

    users.push({
      id: worker.id,
      name: worker.username,
      status: 'offline',
      activeTime: 0,
      productivity,
      lastActivityTime: currentTime > lastTime ? currentTime : lastTime,
      productiveTimes
    } satisfies TWorkerStats)
    return
  }

  const activeTime = u.activeTime
  const productiveTimes = u.productiveTimes
  const commonTime = Object.values(productiveTimes).reduce((acc, n) => acc + n, 0)
  const productivity = Math.round(productiveTimes.productive / commonTime * 100)

  let apps: TTopApp[] = []
  let sites: TTopSite[] = []

  if (isSiteEvent(ev, browserRegexes)) {
    calculateTopSites(ev, sites, categorisedSites, productiveTimes, worker.id)
  } else {
    calculateTopApps(ev, apps, categorisedApps, productiveTimes, worker.id)
  }

  const isNewerEvent = lastTime > u.lastActivityTime
  const nextLastActivityTime = isNewerEvent ? lastTime : u.lastActivityTime

  users[userIndex] = {
    ...u,
    activeTime,
    productivity,
    lastActivityTime: nextLastActivityTime,
    productiveTimes
  }
}

function wasEventInLastMinute( timestamp: string ) {
  const eventDate = new Date(timestamp) as any
  const now = new Date() as any
  const differenceInMs = now - eventDate;
  const differenceInMinutes = differenceInMs / (1000 * 60);
  return differenceInMinutes <= 1;
}

function secondsToMinutes(seconds: number) {
  return seconds / 60
}

function calculateAppSessions(events: TEventDocument[], browserRegexes: RegExp[]) {
  // Сессия = непрерывное нахождение в приложении (без сайтов/AFK)
  const appEvents = events
    .filter(ev => ev.data.app && !isSiteEvent(ev, browserRegexes))
    .slice()
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

  let sessions = 0
  let lastApp: string | null = null

  for (const ev of appEvents) {
    if (ev.data.app !== lastApp) {
      sessions += 1
      lastApp = ev.data.app || null
    }
  }

  return sessions
}

type TDetailRule = TUserDetails & {
  data?: TUserDetails['data'] & {
    sourceType?: 'site' | 'program'
  }
}

const WORKDAY_START_HOUR = 0
const WORKDAY_END_HOUR = 24

function getWorkdayRangeMs(timestampMs: number) {
  const d = new Date(timestampMs)
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), WORKDAY_START_HOUR).getTime()
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), WORKDAY_END_HOUR).getTime()
  return { start, end }
}

function getEventOverlapSeconds(ev: TEventDocument) {
  const start = new Date(ev.timestamp).getTime()
  const end = start + (ev.duration * 1000)
  const { start: rangeStart, end: rangeEnd } = getWorkdayRangeMs(start)
  const overlapMs = Math.min(end, rangeEnd) - Math.max(start, rangeStart)
  return overlapMs > 0 ? overlapMs / 1000 : 0
}

function getEventClippedStartMs(ev: TEventDocument) {
  const start = new Date(ev.timestamp).getTime()
  const { start: rangeStart, end: rangeEnd } = getWorkdayRangeMs(start)
  if (start < rangeStart) return rangeStart
  if (start >= rangeEnd) return rangeEnd
  return start
}


function isSiteRule(detail: TDetailRule) {
  return detail?.data?.sourceType === 'site'
}

function getBrowserRegexes(details: TUserDetails[] | null): RegExp[] {
  const regexes: RegExp[] = []

  if (details) {
    details.forEach(detail => {
      const ruleName = detail.name?.[detail.name.length - 1]
      const isBrowserRule = ruleName?.toLowerCase() === 'браузеры'
      if (!isBrowserRule && !isSiteRule(detail)) return
      if (detail.rule?.operator !== 'regex' || !detail.rule.regex) return
      try {
        regexes.push(new RegExp(detail.rule.regex.toLocaleLowerCase()))
      } catch {
        // Ignore invalid user regex so it doesn't break event processing
      }
    })
  }

  return regexes
}

function isSiteEvent(ev: TEventDocument, browserRegexes: RegExp[]) {
  const appName = ev.data.app?.toLocaleLowerCase()
  if (!appName) return false
  return browserRegexes.some(reg => reg.test(appName))
}

function calculateActiveTime( events: TEventDocument[] ) {
  const today = new Date()
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_START_HOUR).getTime()
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_END_HOUR).getTime()
  let totalDuration = 0;

  events.forEach(event => {
    const eventTime = new Date(event.timestamp).getTime()

    if (eventTime >= startOfDay && eventTime < endOfDay) {
      totalDuration += secondsToMinutes(event.duration);
    }
  });
  
  return {
    totalDuration: Math.round(totalDuration),
  }
}

const calculateTotalDurationForWeek = (events: TEventDocument[]): number => {
  const today = new Date();
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay()); // Начало недели (пн)
  const endOfWeek = new Date(today);
  endOfWeek.setDate(startOfWeek.getDate() + 7); // Конец недели (вс)

  let totalDuration = 0;

  events.forEach(event => {
    const eventTime = new Date(event.timestamp).getTime()
    if (eventTime >= startOfWeek.getTime() && eventTime < endOfWeek.getTime()) {
      totalDuration += secondsToMinutes(event.duration);
    }
  })

  return Math.round(totalDuration)
}

function calculateIdleTimeForRange(events: TEventDocument[], rangeStartMs: number, rangeEndMs: number) {
  const idleGapMs = 5 * 60 * 1000

  const rangeEvents = events
    .filter(event => {
      const ts = new Date(event.timestamp).getTime()
      return ts >= rangeStartMs && ts < rangeEndMs
    })
    .slice()
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())

  let idleMs = 0
  let prevEnd: number | null = null

  rangeEvents.forEach(event => {
    const start = new Date(event.timestamp).getTime()
    const end = start + (event.duration * 1000)

    if (prevEnd !== null) {
      const gap = start - prevEnd
      if (gap > idleGapMs) {
        idleMs += gap
      }
    }

    prevEnd = Math.max(prevEnd ?? end, end)
  })

  return Math.round(idleMs / (1000 * 60))
}

function calculateIdleTimeToday( events: TEventDocument[] ) {
  const today = new Date()
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_START_HOUR).getTime()
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_END_HOUR).getTime()
  return calculateIdleTimeForRange(events, startOfDay, endOfDay)
}

const getLastActiveAppAndSite = (
  events: TEventDocument[],
  browserRegexes: RegExp[]
): { lastApp: string | undefined; lastSite: string | undefined } => {
  let lastApp: { timestamp: number; app: string|undefined } = { timestamp: 0, app: '' }
  let lastSite: { timestamp: number; name: string|undefined } = { timestamp: 0, name: '' }

  events.forEach(event => {
    const eventTime = new Date(event.timestamp).getTime()
    if (!isSiteEvent(event, browserRegexes) && event.data.app) {
      if ((lastApp.app === '') || (eventTime > lastApp.timestamp)) {
        lastApp = { timestamp: eventTime, app: event.data.title };
      }
    }
    if (isSiteEvent(event, browserRegexes)) {
      if ((lastSite.name === '') || (eventTime > lastSite.timestamp)) {
        lastSite = { timestamp: eventTime, name: event.data.title || event.data.app };
      }
    }
  });

  return {
      lastApp: lastApp.app,
      lastSite: lastSite.name
  };
}

const getTotalDurationForProductivityToday = (
  events: TEventDocument[],
  categorisedApps: { name: string, productivity: TUserDetails["eff_typ"] }[],
  categorisedSites: { name: string, productivity: TUserDetails["eff_typ"] }[],
  browserRegexes: RegExp[],
  afkDuration: number
) => {  
  const today = new Date();
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_START_HOUR).getTime();
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_END_HOUR).getTime();
  
  const productivityDuration = {
      productive: 0,
      neutral: 0,
      distracting: 0
  };

  events.forEach(ev => {
      const eventTime = new Date(ev.timestamp).getTime();
      if (eventTime >= startOfDay && eventTime < endOfDay) {
          let productivityLevel = null;

          if (isSiteEvent(ev, browserRegexes)) {
              const siteName = (ev.data.app && ev.data.title) ? `${ev.data.app} - ${ev.data.title}` : (ev.data.title || ev.data.app || '')
              let siteInfo = categorisedSites.find(el => el.name === siteName)
              if (siteInfo) {
                  productivityLevel = siteInfo.productivity;
              }
          } else if (ev.data.app) {
              const appName = ev.data.title ? ev.data.app+' - '+ev.data.title : ev.data.app
              let appInfo = categorisedApps.find(el => el.name === appName)
              if ( !appInfo ) appInfo = categorisedApps.find(el => el.name === ev.data.app)
              if (appInfo) {
                  productivityLevel = appInfo.productivity
              }
          }

          if (productivityLevel) {
              productivityDuration[productivityLevel] += secondsToMinutes(ev.duration)
          } else {
              productivityDuration.neutral += secondsToMinutes(ev.duration)
          }
      }
  });

  const totalActiveDuration = productivityDuration.productive + productivityDuration.neutral + productivityDuration.distracting + afkDuration
  console.log(totalActiveDuration, 'totalActiveDuration');
  
  console.log(productivityDuration.neutral, 'productivityDuration.neutral')
  console.log(productivityDuration.distracting, 'productivityDuration.distracting')
  return {
    productive: {
      duration: productivityDuration.productive,
      percent: (productivityDuration.productive / totalActiveDuration) * 100 || 0
    },
    neutral: {
      duration: productivityDuration.neutral,
        percent: (productivityDuration.neutral / totalActiveDuration) * 100 || 0
    },
    distracting: {
      duration: productivityDuration.distracting,
        percent: (productivityDuration.distracting / totalActiveDuration) * 100 || 0
    },
    afk: {
      duration: afkDuration,
      percent: (afkDuration / totalActiveDuration) * 100 || 0
    }
  }
};

const getWeeklyActivityOverview = (
  events: TEventDocument[],
  categorisedAppsObj: { name: string, productivity: TUserDetails["eff_typ"] }[],
  categorisedSitesObj: { name: string, productivity: TUserDetails["eff_typ"] }[],
  browserRegexes: RegExp[],
  afkDuration: number
): Array<{
  timestamp: Date;
  duration: number;
  topApp: string;
  topSite: string;
  productivity: {
      productive: number;
      neutral: number;
      distracting: number;
      afk: number;
  };
}> => {
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const msPerDay = 24 * 60 * 60 * 1000
  const weeklyActivity = Array(7).fill(null).map((_, index) => ({
      timestamp: new Date(startOfToday.getTime() - (index * msPerDay)),
      activeDuration: 0,
      afkDuration: 0,
      apps: new Map<string, number>(),
      sites: new Map<string, number>(),
      productivityDuration: {
          productive: 0,
          neutral: 0,
          distracting: 0
      }
  }));

  events.forEach(ev => {
      const eventTime = new Date(ev.timestamp).getTime();
      const eventDate = new Date(eventTime);
      const eventStartOfDay = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate()).getTime()
      const diffInDays = Math.floor((startOfToday.getTime() - eventStartOfDay) / msPerDay);

      if (diffInDays >= 0 && diffInDays < 7) {
          const currentDay = weeklyActivity[diffInDays];
          const durationMinutes = secondsToMinutes(ev.duration);

          currentDay.activeDuration += durationMinutes;

          if (isSiteEvent(ev, browserRegexes)) {
              const baseName = (ev.data.app && ev.data.title) ? `${ev.data.app} - ${ev.data.title}` : (ev.data.title || ev.data.app || '')
              if (!baseName) return
              let siteInfo = categorisedSitesObj.find(el => el.name === baseName)
              if (siteInfo) {
                  currentDay.productivityDuration[siteInfo.productivity] += durationMinutes;
                  currentDay.sites.set(siteInfo.name, (currentDay.sites.get(siteInfo.name) || 0) + durationMinutes);
              } else {
                  currentDay.productivityDuration.neutral += durationMinutes;
                  currentDay.sites.set(baseName, (currentDay.sites.get(baseName) || 0) + durationMinutes);
              }
          } else if (ev.data.app) {
            const appName = ev.data.title ? ev.data.app+' - '+ev.data.title : ev.data.app
            let appInfo = categorisedAppsObj.find(el => el.name === appName)
            if ( !appInfo ) appInfo = categorisedAppsObj.find(el => el.name === ev.data.app)
              if (appInfo) {
                  currentDay.productivityDuration[appInfo.productivity] += durationMinutes;
                  currentDay.apps.set(appInfo.name, (currentDay.apps.get(appInfo.name) || 0) + durationMinutes);
              } else if (ev.data.app) {
                  currentDay.productivityDuration.neutral += durationMinutes;
                  currentDay.apps.set(ev.data.app, (currentDay.apps.get(ev.data.app) || 0) + durationMinutes);
              }
          }
      }
  });

  weeklyActivity.forEach(day => {
      const dayStart = new Date(day.timestamp.getFullYear(), day.timestamp.getMonth(), day.timestamp.getDate(), WORKDAY_START_HOUR).getTime()
      const dayEnd = new Date(day.timestamp.getFullYear(), day.timestamp.getMonth(), day.timestamp.getDate(), WORKDAY_END_HOUR).getTime()
      day.afkDuration = calculateIdleTimeForRange(events, dayStart, dayEnd)
  })

  return weeklyActivity.map(day => {
      const topApp = Array.from(day.apps.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None';
      const topSite = Array.from(day.sites.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None';
      const totalDuration = day.activeDuration + day.afkDuration;
      console.log(totalDuration, 'totalDuration');
      
      console.log(day.productivityDuration.neutral, 'day.productivityDuration.neutral')
      console.log(day.productivityDuration.distracting, 'day.productivityDuration.distracting')
      return {
          timestamp: day.timestamp,
          duration: Math.round(day.activeDuration),
          topApp,
          topSite,
          productivity: {
              productive: (day.productivityDuration.productive / totalDuration) * 100 || 0,
              neutral: (day.productivityDuration.neutral / totalDuration) * 100 || 0,
              distracting: (day.productivityDuration.distracting / totalDuration) * 100 || 0,
              afk: (day.afkDuration / totalDuration) * 100 || 0
          }
      };
  });
};

const getActivitySummary = (
  events: TEventDocument[],
  categorisedAppsObj: { name: string, productivity: TUserDetails["eff_typ"] }[],
  categorisedSitesObj: { name: string, productivity: TUserDetails["eff_typ"] }[],
  browserRegexes: RegExp[],
  afkDuration: number
): { appsActivity: TActivitySummary[]; sitesActivity: TActivitySummary[] } => {
  const appsActivityMap = new Map<string, TActivitySummary>();
  const sitesActivityMap = new Map<string, TActivitySummary>();

  const sortedEvents = events
    .slice()
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
  let lastAppKey: string | null = null
  let lastSiteKey: string | null = null

  sortedEvents.forEach(ev => {
      const eventTime = new Date(ev.timestamp);
      const duration = secondsToMinutes(ev.duration);
      
      let productivityLevel = null
      const isSite = isSiteEvent(ev, browserRegexes)

      if (isSite) {
        const siteName = (ev.data.app && ev.data.title) ? `${ev.data.app} - ${ev.data.title}` : (ev.data.title || ev.data.app || '')
        let siteInfo = categorisedSitesObj.find(el => el.name === siteName)
        productivityLevel = siteInfo?.productivity || null
      } else if (ev.data.app) {
        const appName = ev.data.title ? ev.data.app+' - '+ev.data.title : ev.data.app
        let appInfo = categorisedAppsObj.find(el => el.name === appName)
        if ( !appInfo ) appInfo = categorisedAppsObj.find(el => el.name === ev.data.app)
        if ( appInfo?.productivity === 'productive' ) console.log(appInfo);
        productivityLevel = appInfo?.productivity || null
      }

      const key = isSite
        ? (ev.data.title || ev.data.app)
        : ev.data.app;
      const activityMap = isSite ? sitesActivityMap : appsActivityMap;

      const safeKey = key || ''

      if (activityMap.has(safeKey)) {
        const existingActivity = activityMap.get(safeKey)!;
        existingActivity.duration += duration;
        if (isSite) {
          if (safeKey && safeKey !== lastSiteKey) {
            existingActivity.sessions += 1;
          }
        } else if (safeKey && safeKey !== lastAppKey) {
          existingActivity.sessions += 1;
        }
        existingActivity.end = eventTime;
      } else {
        const initialSessions = !isSite && safeKey && safeKey !== lastAppKey ? 1 : 1
        activityMap.set(safeKey, {
          id: safeKey,
          name: (isSite ? (ev.data.title||ev.data.app) : (ev.data.title||ev.data.app)) || '',
          duration,
          productivity: productivityLevel,
          usagePercent: 0,
          sessions: initialSessions,
          start: eventTime,
          end: eventTime
        });
      }

      if (safeKey) {
        if (isSite) lastSiteKey = safeKey;
        else lastAppKey = safeKey;
      }
  });

  const totalAppsDuration = Array.from(appsActivityMap.values())
    .reduce((sum, activity) => sum + activity.duration, 0);

  const totalSitesDuration = Array.from(sitesActivityMap.values())
    .reduce((sum, activity) => sum + activity.duration, 0);

  appsActivityMap.forEach(activity => {
    activity.usagePercent = totalAppsDuration > 0 ? Math.round((activity.duration / totalAppsDuration) * 100) : 0;
  });

  sitesActivityMap.forEach(activity => {
    activity.usagePercent = totalSitesDuration > 0 ? Math.round((activity.duration / totalSitesDuration) * 100) : 0;
  });

  return {
      appsActivity: Array.from(appsActivityMap.values()),
      sitesActivity: Array.from(sitesActivityMap.values())
  };
};

const getProductivityPercentageByTimeSlots = (
  events: TEventDocument[],
  categorisedAppsObj: { name: string, productivity: TUserDetails["eff_typ"] }[],
  categorisedSitesObj: { name: string, productivity: TUserDetails["eff_typ"] }[],
  browserRegexes: RegExp[],
  afkDuration: number
): {
  timeSlot: string;
  productivity: {
      productive: number;
      neutral: number;
      distracting: number;
      afk: number;
  };
}[] => {
  const timeSlots = [
      { name: '09:00 - 12:00', start: 9, end: 12 },
      { name: '12:00 - 15:00', start: 12, end: 15 },
      { name: '15:00 - 18:00', start: 15, end: 18 }
  ];

  const productivityData = timeSlots.map(slot => ({
      timeSlot: slot.name,
      productivity: {
          productive: 0,
          neutral: 0,
          distracting: 0,
          afk: 0
      },
      totalDuration: 0
  }));

  events.forEach(ev => {
      const eventTime = new Date(ev.timestamp);
      const hours = eventTime.getHours();
      const duration = secondsToMinutes(ev.duration);

      timeSlots.forEach((slot, index) => {
          if (hours >= slot.start && hours < slot.end) {
              let productivityLevel = null;

              if (isSiteEvent(ev, browserRegexes)) {
                const siteName = (ev.data.app && ev.data.title) ? `${ev.data.app} - ${ev.data.title}` : (ev.data.title || ev.data.app || '')
                let siteInfo = categorisedSitesObj.find(el => el.name === siteName)
                  if (siteInfo) {
                      productivityLevel = siteInfo.productivity;
                  }
              } else if (ev.data.app) {
                const appName = ev.data.title ? ev.data.app+' - '+ev.data.title : ev.data.app
                let appInfo = categorisedAppsObj.find(el => el.name === appName)
                if ( !appInfo ) appInfo = categorisedAppsObj.find(el => el.name === ev.data.app)
                  if (appInfo) {
                      productivityLevel = appInfo.productivity;
                  }
              }

              if (productivityLevel) {
                  productivityData[index].productivity[productivityLevel] += duration;
                  productivityData[index].totalDuration += duration;
              }
          }
      });
  });

  productivityData.forEach(data => {
      const totalDuration = data.totalDuration;
      const totalActiveDuration = totalDuration + afkDuration;

      data.productivity.productive = (data.productivity.productive / totalActiveDuration) * 100 || 0;
      data.productivity.neutral = (data.productivity.neutral / totalActiveDuration) * 100 || 0;
      data.productivity.distracting = (data.productivity.distracting / totalActiveDuration) * 100 || 0;
      data.productivity.afk = (afkDuration / totalActiveDuration) * 100 || 0; 
  });

  return productivityData;
};

const getTopAppsAndSites = (
  events: TEventDocument[],
  categorisedAppsObj: { name: string, productivity: TUserDetails["eff_typ"] }[],
  categorisedSitesObj: { name: string, productivity: TUserDetails["eff_typ"] }[],
  browserRegexes: RegExp[],
): { topApps: TWorkerTopApp[]; topSites: TWorkerTopApp[] } => {
  const appMetrics: Map<string, TWorkerTopApp> = new Map();
  const siteMetrics: Map<string, TWorkerTopApp> = new Map();

  events.forEach(ev => {
      const duration = secondsToMinutes(ev.duration);

      if (isSiteEvent(ev, browserRegexes)) {
          const baseName = (ev.data.app && ev.data.title) ? `${ev.data.app} - ${ev.data.title}` : (ev.data.title || ev.data.app || '')
          if (!baseName) return
          let siteInfo = categorisedSitesObj.find(el => el.name === baseName)
          if (siteInfo) {
            const key = baseName;
            if (!siteMetrics.has(key)) {
                siteMetrics.set(key, {
                    name: siteInfo.name,
                    duration: 0,
                    productivity: siteInfo.productivity
                });
            }
            const topSite = siteMetrics.get(key)!;
            topSite.duration += duration;
          }
      } else if (ev.data.app) {
          const appName = ev.data.title ? ev.data.app+' - '+ev.data.title : ev.data.app
          let appInfo = categorisedAppsObj.find(el => el.name === appName)
          if ( !appInfo ) appInfo = categorisedAppsObj.find(el => el.name === ev.data.app)
          if (appInfo) {
              const key = ev.data.app!;
              if (key && !appMetrics.has(key||'')) {
                appMetrics.set(key, {
                  name: appInfo.name,
                  duration: 0,
                  productivity: appInfo.productivity
                });
              }
              const topApp = appMetrics.get(key)!;
              topApp.duration += duration;
          }
      }
  });

  return {
      topApps: Array.from(appMetrics.values()),
      topSites: Array.from(siteMetrics.values())
  };
};

const getTotalDurationByProductivityForApps = (
  events: TEventDocument[],
  categorisedAppsObj: { name: string, productivity: TUserDetails["eff_typ"] }[],
  categorisedSitesObj: { name: string, productivity: TUserDetails["eff_typ"] }[],
  browserRegexes: RegExp[],
): {
  productive: number;
  neutral: number;
  distracting: number;
} => {
  const durationByProductivity = {
      productive: 0,
      neutral: 0,
      distracting: 0
  };

  events.forEach(ev => {
      if (isSiteEvent(ev, browserRegexes)) return
      if (ev.data.app) {
        const appName = ev.data.title ? ev.data.app+' - '+ev.data.title : ev.data.app
        let appInfo = categorisedAppsObj.find(el => el.name === appName)
        if ( !appInfo ) appInfo = categorisedAppsObj.find(el => el.name === ev.data.app)
          if (appInfo) {
              const duration = secondsToMinutes(ev.duration);
              switch(appInfo.productivity) {
                  case 'productive':
                      durationByProductivity.productive += duration;
                      break;
                  case 'neutral':
                      durationByProductivity.neutral += duration;
                      break;
                  case 'distracting':
                      durationByProductivity.distracting += duration;
                      break;
              }
          }
      }
  });

  return durationByProductivity;
};
