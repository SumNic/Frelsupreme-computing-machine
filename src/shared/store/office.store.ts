import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import { tryCatch } from '../utils'
import { GFPSApiService } from '../api/gfps.servise'
import Servise, { TEmployeeInvitationRow } from '../api/ibronevik.service'
import { TActivitySummary, TTopApp, TTopSite, TWorkerStats, TWorkerTopApp } from '../types/office.types'
import { useUserStore } from './user.store'
import { useTeamStore } from './team.store'
import { TUserDetails } from '../types/user.types'
import {
  TGetManagerBucketsEventsRequest,
  TGetManagerBucketsResponse,
  TBucket,
  TBucketDocument,
  TEventDocument,
  TInvitation,
  TWorkerDocument,
} from '../types/gfps.types'
import { WORKDAY_END_HOUR, WORKDAY_START_HOUR } from '../constants'

interface TState {
  queryEvents: {
    start: Date | undefined
    end: Date | undefined
  }
  overviewLoading: boolean
  lastOverviewKey: string | null
  lastOverviewFetchedAt: number | null
  commonTime: number
  topApps: TTopApp[]
  topSites: TTopSite[]
  productiveTime: number
  averageProductivity: number
  averageDistracting: number
  averageNeutral: number
  workersOnline: number
  users: TWorkerStats[]
  bucketEventsByUserId: Record<number, { buckets: TBucket[]; eventsByBucket: Record<string, TEventDocument[]> }>
  overviewLoadFailed: boolean
}

interface TStore extends TState {
  getOverviewData: () => Promise<void>
}

const initialState: TState = {
  queryEvents: { start: undefined, end: undefined },
  overviewLoading: false,
  lastOverviewKey: null,
  lastOverviewFetchedAt: null,
  commonTime: 0,
  topApps: [],
  topSites: [],
  productiveTime: 0,
  averageProductivity: 0,
  averageDistracting: 0,
  averageNeutral: 0,
  workersOnline: 0,
  users: [],
  bucketEventsByUserId: {},
  overviewLoadFailed: false,
}

export const useOfficeStore = create(
  devtools<TStore>((set, get) => ({
    ...initialState,

    getOverviewData: () =>
      tryCatch({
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

          const range = get().queryEvents
          const key = JSON.stringify({
            team_id,
            start: range.start ? range.start.toISOString() : null,
            end: range.end ? range.end.toISOString() : null,
          })

          if (get().overviewLoading && get().lastOverviewKey === key) {
            return
          }

          const lastFetchedAt = get().lastOverviewFetchedAt
          if (get().lastOverviewKey === key && lastFetchedAt && Date.now() - lastFetchedAt < 10_000) {
            return
          }

          set({ overviewLoading: true, lastOverviewKey: key })

          let workersRes
          let invitationUsers
          try {
            workersRes = await GFPSApiService.getManagerWorkers({ team_id })
            invitationUsers = await GFPSApiService.getManagerInvitations({ team_id: String(team_id) })
          } catch (err: any) {
            const msg = err?.message ?? String(err)
            const isUnauthorized = msg.toLowerCase().includes('unauthorized') || err?.status === 'error'
            if (isUnauthorized) {
              try {
                await new Promise(r => setTimeout(r, 1500))
                workersRes = await GFPSApiService.getManagerWorkers({ team_id })
                invitationUsers = await GFPSApiService.getManagerInvitations({ team_id: String(team_id) })
              } catch (retryErr: any) {
                set({ ...initialState, overviewLoadFailed: true })
                return
              }
            } else {
              throw err
            }
          }

          // 1. делаем Map по user.id
          const invitationMap = new Map(
            invitationUsers?.data.data?.invitations
              .filter(inv => inv.user) // убираем null
              .map(inv => [inv.user!.id, inv])
          )

          // 2. мержим
          const workersDoc = workersRes.data.data.workers.map(user => {
            const invitation = invitationMap.get(user.id)

            return {
              ...user,
              invitation: invitation || null,
            }
          })

          // 3. Создаём "виртуальных пользователей"
          const invitedUsers = invitationUsers?.data.data?.invitations
            .filter(inv => !inv.user)
            .map(inv => ({
              id: -inv.id, // важно: уникальный id
              uuid: `invitation-${inv.id}`,
              created: inv.created,
              username: [inv.firstName, inv.lastName].filter(Boolean).join(' ') || undefined,
              firstName: inv.firstName ?? undefined,
              lastName: inv.lastName ?? undefined,
              middleName: inv.middleName ?? undefined,
              email: inv.email,
              role_id: inv.role_id ?? undefined,
              invitation: inv,
            }))

          // Ограничиваем количество работников в зависимости от тарифа
          const teamSubscription = useTeamStore.getState().teamSubscription
          const tariffId = teamSubscription?.tariff
          let limitedWorkersDoc = workersDoc

          if (tariffId) {
            if (tariffId === '1' || tariffId === '4') {
              // Тариф 1 или 4 - максимум 5 работников
              limitedWorkersDoc = workersDoc.slice(0, 5)
            } else if (tariffId === '2' || tariffId === '5') {
              // Тариф 2 или 5 - работников максимум 50
              limitedWorkersDoc = workersDoc.slice(0, 50)
            }
            // Тариф 3 или 6 - 51+ работников (без ограничений)
          }

          const invitedUsersArr = Array.isArray(invitedUsers) ? invitedUsers : []
          limitedWorkersDoc = [...limitedWorkersDoc, ...invitedUsersArr]

          let commonTime = 0
          let topApps: TTopApp[] = []
          let topSites: TTopSite[] = []
          const productiveTimes = {
            productive: 0,
            distracting: 0,
            neutral: 0,
          }
          let workersOnline: Record<string, 1> = {}
          let users: TWorkerStats[] = []
          let bucketEventsByUserId: Record<
            number,
            { buckets: TBucket[]; eventsByBucket: Record<string, TEventDocument[]> }
          > = {}

          const workerIds = limitedWorkersDoc.map(worker => worker.id)
          const resBuckets = await GFPSApiService.getManagerBuckets({ users: workerIds, team_id })
          const bucketsByUser = resBuckets.data.data.buckets || []

          const allBucketHashes = Array.from(
            new Set(Object.values(bucketsByUser).flatMap(bucketsObj => Object.keys(bucketsObj)))
          )

          const eventsByBucket = await queryEventsInChunks(allBucketHashes, get().queryEvents)

          for (const worker of limitedWorkersDoc) {
            const bucketsObj = bucketsByUser[worker.id] ?? {}
            const bucketsCommonData = Object.values(bucketsObj).find(bucket => bucket.type === 'currentwindow')

            if (Object.keys(bucketsObj).length === 0) {
              // Нет бакетов/событий — все равно добавляем пользователя в список с пустой статистикой
              if (!users.some(u => u.worker.id === worker.id)) {
                users.push({
                  worker,
                  agent: {} as TBucketDocument,
                  status: 'offline',
                  activeTime: 0,
                  productivity: 0,
                  lastActivityTime: new Date(0),
                  productiveTimes: {
                    productive: 0,
                    distracting: 0,
                    neutral: 0,
                  },
                } satisfies TWorkerStats)
              }
              continue
            }
            const eventsDoc = pickEventsByBucket(bucketsObj, eventsByBucket)

            const buckets = getBuckets(bucketsObj)

            const allBuckets = getAllBuckets(bucketsObj)
            bucketEventsByUserId[worker.id] = { buckets: allBuckets, eventsByBucket: eventsDoc }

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

            const { categorisedApps, categorisedSites } = getCategorised({ details, buckets, eventsDoc })

            const bucketedEvents = buildBucketedEvents(allBuckets, eventsDoc)
            const webEvents = bucketedEvents.filter(ev => ev._bucketType === 'web.tab.current')
            const appEvents = bucketedEvents.filter(ev => ev._bucketType === 'currentwindow')
            const afkEvents = bucketedEvents.filter(ev => ev._bucketType === 'afkstatus')
            const afkStatusEvents = afkEvents.filter(ev => (ev.data.status || '').toLocaleLowerCase() === 'afk')
            const effectiveAppEvents = subtractIntervalsFromEvents(appEvents, webEvents)
            const activeEvents = subtractIntervalsFromEvents([...webEvents, ...effectiveAppEvents], afkStatusEvents)

            // Гарантируем, что сотрудник добавлен в массив users, даже если нет активности за период
            if (!users.some(u => u.worker.id === worker.id)) {
              users.push({
                worker,
                agent: bucketsCommonData ?? ({} as TBucketDocument),
                status: 'offline',
                activeTime: 0,
                productivity: 0,
                lastActivityTime: new Date(0),
                productiveTimes: {
                  productive: 0,
                  distracting: 0,
                  neutral: 0,
                },
              } satisfies TWorkerStats)
            }

            activeEvents.forEach(adjustedEvent => {
              if (isSiteEvent(adjustedEvent)) {
                calculateTopSites(adjustedEvent, topSites, categorisedSites, productiveTimes, worker.id)
              } else {
                calculateTopApps(adjustedEvent, topApps, categorisedApps, productiveTimes, worker.id)
              }
              commonTime += secondsToMinutes(adjustedEvent.duration)
              calculateUsersStats(
                users,
                workersOnline,
                worker,
                adjustedEvent,
                categorisedApps,
                categorisedSites,
                bucketsCommonData
              )
            })

            users = users.map(user => {
              if (user.worker.id === worker.id) {
                const time = calculateActiveTime(activeEvents)
                const lastEvents = getLastActiveAppAndSite(activeEvents)
                const afk = calculateAfkDurationToday(afkEvents)
                const productivityDuration = getTotalDurationForProductivityToday(
                  activeEvents,
                  categorisedApps,
                  categorisedSites,
                  afk
                )
                const totalActiveToday =
                  productivityDuration.productive.duration +
                  productivityDuration.neutral.duration +
                  productivityDuration.distracting.duration
                const totalWithAfk = totalActiveToday + productivityDuration.afk.duration
                const productivityTodayPercent =
                  totalWithAfk > 0 ? Math.round((productivityDuration.productive.duration / totalWithAfk) * 100) : 0
                const weeklyActivityOverview = getWeeklyActivityOverview(
                  activeEvents,
                  categorisedApps,
                  categorisedSites,
                  afkEvents
                )
                const activitySummary = getActivitySummary(activeEvents, categorisedApps, categorisedSites, afk)
                const sessions = calculateAppSessions(activeEvents)
                const productivityByTimeSlots = getProductivityPercentageByTimeSlots(
                  activeEvents,
                  categorisedApps,
                  categorisedSites,
                  afk
                )
                const topAppsAndSites = getTopAppsAndSites(activeEvents, categorisedApps, categorisedSites)
                const totalDurationByProductivityForApps = getTotalDurationByProductivityForApps(
                  activeEvents,
                  categorisedApps,
                  categorisedSites
                )
                user.activityToday = time.totalDuration
                user.activeTime = time.totalDuration
                user.productivePercent = productivityTodayPercent
                user.sessions = sessions
                user.status = workersOnline[worker.id] ? 'online' : 'offline'
                user.activityByWeek = calculateTotalDurationForWeek(activeEvents)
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
              const productiviyTimeAtDay =
                (user.weeklyActivityOverview?.reduce((sum, day) => sum + day.duration, 0) || 0) / 7
              user.teamProductivityOverview = {
                percent: Math.round((commonActiveTime / user.activeTime) * 100),
                duration: Math.round(commonProductiviyTimeAtDay / (productiviyTimeAtDay || 1)),
                top: 0,
              }
              return user
            })

            users = users.map(user => {
              if (user.teamProductivityOverview?.top !== undefined) {
                user.teamProductivityOverview!.top =
                  users
                    .toSorted((a, b) => a.teamProductivityOverview!.percent - b.teamProductivityOverview!.percent)
                    .findIndex(user => user.worker.id === worker.id) + 1
              }
              return user
            })
          }

          set({
            commonTime: Math.round(commonTime),
            topApps: topApps.sort((a, b) => b.duration - a.duration),
            topSites: topSites.sort((a, b) => b.duration - a.duration),
            productiveTime: Math.round(productiveTimes.productive),
            averageProductivity: Math.round((productiveTimes.productive / commonTime) * 100),
            averageDistracting: Math.round((productiveTimes.distracting / commonTime) * 100),
            averageNeutral: Math.floor((productiveTimes.neutral / commonTime) * 100),
            workersOnline: Object.keys(workersOnline).length,
            users,
            bucketEventsByUserId,
            overviewLoading: false,
            lastOverviewFetchedAt: Date.now(),
          })
        },
        onFinally: () => {
          set({ overviewLoading: false })
        },
      }),
  }))
)

/**
 * Запрашивает события по списку бакетов с учетом выбранного диапазона.
 */
const getResolvedRange = (queryEvents: TState['queryEvents']) => {
  if (queryEvents.start && queryEvents.end) {
    return queryEvents
  }
  const now = new Date()
  const end = new Date(now)
  end.setHours(WORKDAY_END_HOUR, 0, 0, 0)
  const start = new Date(end)
  start.setDate(end.getDate() - 6)
  start.setHours(WORKDAY_START_HOUR, 0, 0, 0)
  return { start, end }
}

const queryEventsByBuckets = async (bucketHashes: string[], queryEvents: TState['queryEvents']) => {
  if (bucketHashes.length === 0) {
    return {}
  }

  const query: TGetManagerBucketsEventsRequest = {
    buckets: bucketHashes,
  }

  const resolved = getResolvedRange(queryEvents)
  if (resolved.start && resolved.end) {
    query.start = resolved.start
    query.end = resolved.end
    query.limit = -1
  }

  const res = await GFPSApiService.getManagerBucketsEvents(query)
  return res.data.data.events
}

const queryEventsInChunks = async (bucketHashes: string[], queryEvents: TState['queryEvents']) => {
  const unique = Array.from(new Set(bucketHashes))
  if (unique.length === 0) return {}

  const chunkSize = 60
  const eventsByBucket: Record<string, TEventDocument[]> = {}

  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize)
    const eventsChunk = await queryEventsByBuckets(chunk, queryEvents)
    Object.assign(eventsByBucket, eventsChunk)
  }

  return eventsByBucket
}

const pickEventsByBucket = (
  bucketsObj: TGetManagerBucketsResponse['data']['buckets'][number],
  eventsByBucket: Record<string, TEventDocument[]>
) => {
  const picked: Record<string, TEventDocument[]> = {}
  if (!bucketsObj) return picked
  for (const hash of Object.keys(bucketsObj)) {
    if (eventsByBucket[hash]) {
      picked[hash] = eventsByBucket[hash]
    }
  }
  return picked
}

/**
 * Возвращает список бакетов, исключая afkstatus.
 */
const getBuckets = (bucketsObj: TGetManagerBucketsResponse['data']['buckets'][number]) => {
  const buckets: TBucket[] = []

  for (const key in bucketsObj) {
    const bucketEl = bucketsObj[key]
    if (bucketEl.hostname === 'unknown') {
      continue
    }
    if (bucketEl.type !== 'afkstatus') {
      buckets.push({
        type: bucketEl.type,
        hash: key,
        id: bucketEl.id,
      })
    }
  }

  return buckets
}

/**
 * Возвращает список всех бакетов без фильтрации.
 */
const getAllBuckets = (bucketsObj: TGetManagerBucketsResponse['data']['buckets'][number]) => {
  const buckets: TBucket[] = []

  for (const key in bucketsObj) {
    const bucketEl = bucketsObj[key]
    if (bucketEl.hostname === 'unknown') {
      continue
    }
    buckets.push({
      type: bucketEl.type,
      hash: key,
      id: bucketEl.id,
    })
  }

  return buckets
}

/**
 * Агрегирует топ приложений и время по продуктивности.
 */
const calculateTopApps = (
  ev: TEventDocument,
  topApps: TTopApp[],
  categorisedApps: { name: string; productivity: TUserDetails['eff_typ'] }[],
  productiveTimes: { productive: number; distracting: number; neutral: number },
  worker_id: number
) => {
  if (ev.data.app) {
    const productivity = getBestAppProductivity(categorisedApps, ev)
    const topAppIndex = topApps.findIndex(el => el.name === (productivity?.name || ev.data.app))
    if (productivity) {
      productiveTimes[productivity.productivity] += secondsToMinutes(ev.duration)
    } else {
      productiveTimes.neutral += secondsToMinutes(ev.duration)
    }
    if (topAppIndex === -1) {
      topApps.push({
        id: ev.id,
        name: productivity?.name || ev.data.app,
        title: ev.data.title,
        users: [worker_id],
        duration: secondsToMinutes(ev.duration),
        productivity: productivity?.productivity || 'neutral',
      })
    } else {
      const topApp = topApps[topAppIndex]
      topApps[topAppIndex] = {
        ...topApp,
        duration: topApp.duration + secondsToMinutes(ev.duration),
        users: topApp.users.includes(worker_id) ? topApp.users : [...topApp.users, worker_id],
      }
    }
  }
}

/**
 * Агрегирует топ сайтов и время по продуктивности.
 */
const calculateTopSites = (
  ev: TEventDocument,
  topSites: TTopSite[],
  categorisedSites: { name: string; productivity: TUserDetails['eff_typ'] }[],
  productiveTimes: { productive: number; distracting: number; neutral: number },
  worker_id: number
) => {
  if (ev.data.title || ev.data.app) {
    const baseName = ev.data.title || ev.data.app || ''
    if (!baseName) return
    const productivity = getBestSiteProductivity(categorisedSites, ev)
    const topSiteIndex = topSites.findIndex(el => el.name === (productivity?.name || baseName))
    if (productivity) {
      productiveTimes[productivity.productivity] += secondsToMinutes(ev.duration)
    } else {
      productiveTimes.neutral += secondsToMinutes(ev.duration)
    }
    if (topSiteIndex === -1) {
      topSites.push({
        id: ev.id,
        name: productivity?.name || baseName,
        title: ev.data.title,
        visits: { [worker_id]: 1 },
        duration: secondsToMinutes(ev.duration),
        productivity: productivity?.productivity || 'neutral',
      })
    } else {
      const topSite = topSites[topSiteIndex]
      topSite.visits[worker_id] += 1
      topSites[topSiteIndex] = {
        ...topSite,
        duration: topSite.duration + secondsToMinutes(ev.duration),
        visits: topSite.visits,
      }
    }
  }
}

interface GetCategorisedProps {
  details: TUserDetails[] | null
  buckets: TBucket[]
  eventsDoc: { [hash: string]: TEventDocument[] }
}
/**
 * Возвращает списки приложений и сайтов с продуктивностью.
 */
function getCategorised({ details, buckets, eventsDoc }: GetCategorisedProps) {
  const categorisedAppsObj: Record<string, { name: string; productivity: TUserDetails['eff_typ'] }[]> = {}
  const categorisedSitesObj: Record<string, { name: string; productivity: TUserDetails['eff_typ'] }[]> = {}
  const categorisedAppsNames: Record<string, Set<string>> = {}
  const categorisedSitesNames: Record<string, Set<string>> = {}

  if (!details) return { categorisedApps: [], categorisedSites: [] }

  details.forEach(detail => {
    const key = detail.name.join('.')
    const isSite = detail?.data?.sourceType === 'site'
    const regex = detail.rule?.regex?.toLocaleLowerCase()
    const reg = new RegExp(regex || '""')

    buckets.forEach(el => {
      if (isSite && el.type !== 'web.tab.current') return
      if (!isSite && el.type !== 'currentwindow') return
      const events = eventsDoc[el.hash] || []

      events.forEach(ev => {
        if (isSite) {
          if (!isSiteEvent(ev)) return
          const title = ev.data.title?.toLocaleLowerCase() || ''
          let productivity = null
          if (reg.test(title)) {
            productivity = detail.eff_typ
          }
          if (!categorisedSitesObj[key]) {
            categorisedSitesObj[key] = []
            categorisedSitesNames[key] = new Set()
          }
          const siteName = ev.data.title || ''
          if (!siteName) return
          if (!productivity) {
            if (categorisedSitesNames[key]!.has(siteName)) return
            categorisedSitesNames[key]!.add(siteName)
            categorisedSitesObj[key].push({
              name: siteName,
              productivity: 'neutral',
            })
            return
          }
          if (categorisedSitesNames[key]!.has(siteName)) return
          categorisedSitesNames[key]!.add(siteName)
          categorisedSitesObj[key].push({
            name: siteName,
            productivity,
          })
          return
        }

        if (ev.data.app && !isSiteEvent(ev)) {
          const name = ev.data.app!.toLocaleLowerCase()
          let productivity = null
          if (reg.test(name)) {
            productivity = detail.eff_typ
          }
          if (!categorisedAppsObj[key]) {
            categorisedAppsObj[key] = []
            categorisedAppsNames[key] = new Set()
          }
          let appName = ev.data.app
          if (!productivity) {
            if (categorisedAppsNames[key]!.has(appName)) return
            categorisedAppsNames[key]!.add(appName)
            categorisedAppsObj[key].push({
              name: appName,
              productivity: 'neutral',
            })
            return
          }
          if (categorisedAppsNames[key]!.has(appName)) return
          categorisedAppsNames[key]!.add(appName)
          categorisedAppsObj[key].push({
            name: appName,
            productivity,
          })
        }
      })
    })
  })

  return {
    categorisedApps: Object.values(categorisedAppsObj).reduce((acc, curr) => acc.concat(curr), []),
    categorisedSites: Object.values(categorisedSitesObj).reduce((acc, curr) => acc.concat(curr), []),
  }
}

/**
 * Обновляет агрегированную статистику пользователя по одному событию.
 */
const calculateUsersStats = (
  users: TWorkerStats[],
  workersOnline: Record<string, 1>,
  worker: TWorkerDocument & { invitation: TInvitation | null},
  ev: TEventDocument,
  categorisedApps: { name: string; productivity: TUserDetails['eff_typ'] }[],
  categorisedSites: { name: string; productivity: TUserDetails['eff_typ'] }[],
  agent: TBucketDocument | undefined
) => {
  const wasInLastMinute = wasEventInLastMinute(ev.timestamp)
  if (wasInLastMinute) workersOnline[worker.id] = 1
  const userIndex = users.findIndex(el => el.worker.id === worker.id)
  const u = users[userIndex]

  const lastTime = new Date(ev.timestamp)
  const currentTime = new Date(0)

  if (!u) {
    let productiveTimes = {
      productive: 0,
      distracting: 0,
      neutral: 0,
    }
    let apps: TTopApp[] = []
    let sites: TTopSite[] = []
    let commonTime = Object.values(productiveTimes).reduce((acc, n) => acc + n, 0)
    let productivity = Math.round((productiveTimes.productive / commonTime) * 100)

    if (isSiteEvent(ev)) {
      calculateTopSites(ev, sites, categorisedSites, productiveTimes, worker.id)
    } else {
      calculateTopApps(ev, apps, categorisedApps, productiveTimes, worker.id)
    }

    users.push({
      worker,
      agent: agent ?? ({} as TBucketDocument),
      status: 'offline',
      activeTime: 0,
      productivity,
      lastActivityTime: currentTime > lastTime ? currentTime : lastTime,
      productiveTimes,
    } satisfies TWorkerStats)
    return
  }

  const activeTime = u.activeTime
  const productiveTimes = u.productiveTimes
  const commonTime = Object.values(productiveTimes).reduce((acc, n) => acc + n, 0)
  const productivity = Math.round((productiveTimes.productive / commonTime) * 100)

  let apps: TTopApp[] = []
  let sites: TTopSite[] = []

  if (isSiteEvent(ev)) {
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
    productiveTimes,
  }
}

/**
 * Проверяет, было ли событие в пределах последней минуты.
 */
function wasEventInLastMinute(timestamp: string) {
  const eventDate = new Date(timestamp) as any
  const now = new Date() as any
  const differenceInMs = now - eventDate
  const differenceInMinutes = differenceInMs / (1000 * 60)
  return differenceInMinutes <= 1
}

/**
 * Переводит секунды в минуты.
 */
function secondsToMinutes(seconds: number) {
  return seconds / 60
}

/**
 * Считает количество сессий приложений (без событий сайтов).
 */
function calculateAppSessions(events: TEventDocument[]) {
  // Сессия = непрерывное нахождение в приложении (без сайтов/AFK)
  const appEvents = events
    .filter(ev => ev.data.app && !isSiteEvent(ev))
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

type TBucketedEvent = TEventDocument & {
  _bucketType?: string
  _bucketHash?: string
}

/**
 * Нормализует события (обрезка по рабочему дню) и добавляет мета-информацию бакета.
 */
function buildBucketedEvents(buckets: TBucket[], eventsDoc: { [hash: string]: TEventDocument[] }): TBucketedEvent[] {
  const bucketedEvents: TBucketedEvent[] = []

  buckets.forEach(bucket => {
    const events = eventsDoc[bucket.hash] || []
    events.forEach(ev => {
      const overlapSeconds = getEventOverlapSeconds(ev)
      if (overlapSeconds <= 0) return
      const clippedStartMs = getEventClippedStartMs(ev)
      const adjustedEvent: TBucketedEvent =
        overlapSeconds === ev.duration
          ? { ...ev, _bucketType: bucket.type, _bucketHash: bucket.hash }
          : {
              ...ev,
              duration: overlapSeconds,
              timestamp: new Date(clippedStartMs).toISOString(),
              _bucketType: bucket.type,
              _bucketHash: bucket.hash,
            }
      bucketedEvents.push(adjustedEvent)
    })
  })

  return bucketedEvents
}

/**
 * Возвращает интервал события в миллисекундах.
 */
function getEventRangeMs(ev: TEventDocument) {
  const start = new Date(ev.timestamp).getTime()
  const end = start + ev.duration * 1000
  return { start, end }
}

/**
 * Объединяет пересекающиеся интервалы времени.
 */
function mergeIntervals(intervals: Array<{ start: number; end: number }>) {
  if (!intervals.length) return []
  const sorted = intervals.slice().sort((a, b) => a.start - b.start)
  const merged: Array<{ start: number; end: number }> = [sorted[0]]

  for (let i = 1; i < sorted.length; i += 1) {
    const last = merged[merged.length - 1]
    const curr = sorted[i]
    if (curr.start <= last.end) {
      last.end = Math.max(last.end, curr.end)
    } else {
      merged.push({ ...curr })
    }
  }

  return merged
}

/**
 * Вычитает интервалы WEB из APP (APP \ WEB), чтобы не было двойного учета времени браузера.
 */
function subtractIntervalsFromEvents(appEvents: TBucketedEvent[], webEvents: TBucketedEvent[]) {
  if (!appEvents.length) return []
  const webIntervals = mergeIntervals(webEvents.map(ev => getEventRangeMs(ev)))
  if (!webIntervals.length) return appEvents

  const result: TBucketedEvent[] = []

  appEvents.forEach(ev => {
    const { start, end } = getEventRangeMs(ev)
    if (end <= start) return
    let cursor = start

    for (const interval of webIntervals) {
      if (interval.end <= cursor) continue
      if (interval.start >= end) break

      if (interval.start > cursor) {
        const segEnd = Math.min(interval.start, end)
        const durationSeconds = (segEnd - cursor) / 1000
        if (durationSeconds > 0) {
          result.push({
            ...ev,
            duration: durationSeconds,
            timestamp: new Date(cursor).toISOString(),
          })
        }
      }

      cursor = Math.max(cursor, interval.end)
      if (cursor >= end) break
    }

    if (cursor < end) {
      const durationSeconds = (end - cursor) / 1000
      if (durationSeconds > 0) {
        result.push({
          ...ev,
          duration: durationSeconds,
          timestamp: new Date(cursor).toISOString(),
        })
      }
    }
  })

  return result
}

/**
 * Возвращает границы рабочего дня для заданной даты.
 */
function getWorkdayRangeMs(timestampMs: number) {
  const d = new Date(timestampMs)
  const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), WORKDAY_START_HOUR).getTime()
  const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), WORKDAY_END_HOUR).getTime()
  return { start, end }
}

/**
 * Считает пересечение события с рабочим днем в секундах.
 */
function getEventOverlapSeconds(ev: TEventDocument) {
  const start = new Date(ev.timestamp).getTime()
  const end = start + ev.duration * 1000
  const { start: rangeStart, end: rangeEnd } = getWorkdayRangeMs(start)
  const overlapMs = Math.min(end, rangeEnd) - Math.max(start, rangeStart)
  return overlapMs > 0 ? overlapMs / 1000 : 0
}

/**
 * Ограничивает старт события границами рабочего дня.
 */
function getEventClippedStartMs(ev: TEventDocument) {
  const start = new Date(ev.timestamp).getTime()
  const { start: rangeStart, end: rangeEnd } = getWorkdayRangeMs(start)
  if (start < rangeStart) return rangeStart
  if (start >= rangeEnd) return rangeEnd
  return start
}

/**
 * Определяет, является ли событие сайтом (WEB) или приложением.
 */
function isSiteEvent(ev: TEventDocument) {
  if (ev.data.url) return true
  return false
}

/**
 * Выбирает лучшую продуктивность среди записей с одинаковым name.
 */
function getBestProductivityByName(items: { name: string; productivity: TUserDetails['eff_typ'] }[], name: string) {
  let best: { name: string; productivity: TUserDetails['eff_typ'] } | undefined
  let bestRank = -1

  items.forEach(item => {
    if (item.name !== name) return
    const rank = item.productivity === 'productive' ? 3 : item.productivity === 'neutral' ? 2 : 1
    if (rank > bestRank) {
      best = item
      bestRank = rank
    }
  })

  return best
}

function getBestAppProductivity(
  categorisedApps: { name: string; productivity: TUserDetails['eff_typ'] }[],
  ev: TEventDocument
) {
  if (!ev.data.app) return undefined
  const appName = ev.data.title ? ev.data.app + ' - ' + ev.data.title : ev.data.app
  return getBestProductivityByName(categorisedApps, appName) || getBestProductivityByName(categorisedApps, ev.data.app)
}

function getBestSiteProductivity(
  categorisedSites: { name: string; productivity: TUserDetails['eff_typ'] }[],
  ev: TEventDocument
) {
  const baseName = ev.data.title || ev.data.app || ''
  if (!baseName) return undefined
  const siteName = ev.data.app && ev.data.title ? `${ev.data.app} - ${ev.data.title}` : baseName
  return getBestProductivityByName(categorisedSites, siteName) || getBestProductivityByName(categorisedSites, baseName)
}

/**
 * Суммирует активное время за текущий день.
 */
function calculateActiveTime(events: TEventDocument[]) {
  const today = new Date()
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_START_HOUR).getTime()
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_END_HOUR).getTime()
  let totalDurationMs = 0

  events.forEach(event => {
    const eventStart = new Date(event.timestamp).getTime()
    const eventEnd = eventStart + event.duration * 1000
    const overlapMs = Math.min(eventEnd, endOfDay) - Math.max(eventStart, startOfDay)
    if (overlapMs > 0) totalDurationMs += overlapMs
  })

  return {
    totalDuration: Math.round(totalDurationMs / (1000 * 60)),
  }
}

/**
 * Суммирует активное время за текущую неделю.
 */
const calculateTotalDurationForWeek = (events: TEventDocument[]): number => {
  const today = new Date()
  const dayOfWeek = today.getDay()
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1
  const startOfWeek = new Date(today)
  startOfWeek.setDate(today.getDate() - diffToMonday)
  startOfWeek.setHours(0, 0, 0, 0) // Начало недели: 00:00:00 понедельника
  const endOfWeek = new Date(startOfWeek)
  endOfWeek.setDate(startOfWeek.getDate() + 5) // Конец недели: 00:00:00 субботы

  let totalDurationMs = 0

  events.forEach(event => {
    const eventStart = new Date(event.timestamp).getTime()
    const eventEnd = eventStart + event.duration * 1000
    const overlapMs = Math.min(eventEnd, endOfWeek.getTime()) - Math.max(eventStart, startOfWeek.getTime())
    if (overlapMs > 0) totalDurationMs += overlapMs
  })

  return Math.round(totalDurationMs / (1000 * 60))
}

/**
 * Суммирует длительность событий в заданном диапазоне (в минутах).
 */
function sumDurationMinutesForRange(events: TEventDocument[], rangeStartMs: number, rangeEndMs: number) {
  let totalMs = 0
  events.forEach(event => {
    const start = new Date(event.timestamp).getTime()
    const end = start + event.duration * 1000
    const overlapMs = Math.min(end, rangeEndMs) - Math.max(start, rangeStartMs)
    if (overlapMs > 0) totalMs += overlapMs
  })
  return Math.round(totalMs / (1000 * 60))
}

/**
 * Считает AFK длительность за текущий день.
 */
function calculateAfkDurationToday(events: TEventDocument[]) {
  const today = new Date()
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_START_HOUR).getTime()
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_END_HOUR).getTime()
  return sumDurationMinutesForRange(events, startOfDay, endOfDay)
}

/**
 * Возвращает последние активные приложение и сайт.
 */
const getLastActiveAppAndSite = (
  events: TEventDocument[]
): { lastApp: string | undefined; lastSite: string | undefined } => {
  let lastApp: { timestamp: number; app: string | undefined } = { timestamp: 0, app: '' }
  let lastSite: { timestamp: number; name: string | undefined } = { timestamp: 0, name: '' }

  events.forEach(event => {
    const eventTime = new Date(event.timestamp).getTime()
    if (!isSiteEvent(event) && event.data.app) {
      if (lastApp.app === '' || eventTime > lastApp.timestamp) {
        lastApp = { timestamp: eventTime, app: event.data.title }
      }
    }
    if (isSiteEvent(event)) {
      if (lastSite.name === '' || eventTime > lastSite.timestamp) {
        lastSite = { timestamp: eventTime, name: event.data.title || event.data.app }
      }
    }
  })

  return {
    lastApp: lastApp.app,
    lastSite: lastSite.name,
  }
}

/**
 * Считает длительность по продуктивности за текущий день.
 */
const getTotalDurationForProductivityToday = (
  events: TEventDocument[],
  categorisedApps: { name: string; productivity: TUserDetails['eff_typ'] }[],
  categorisedSites: { name: string; productivity: TUserDetails['eff_typ'] }[],
  afkDuration: number
) => {
  const today = new Date()
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_START_HOUR).getTime()
  const endOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate(), WORKDAY_END_HOUR).getTime()

  const productivityDuration = {
    productive: 0,
    neutral: 0,
    distracting: 0,
  }

  events.forEach(ev => {
    const eventTime = new Date(ev.timestamp).getTime()
    if (eventTime >= startOfDay && eventTime < endOfDay) {
      let productivityLevel = null

      if (isSiteEvent(ev)) {
        const siteInfo = getBestSiteProductivity(categorisedSites, ev)
        if (siteInfo) {
          productivityLevel = siteInfo.productivity
        }
      } else if (ev.data.app) {
        const appInfo = getBestAppProductivity(categorisedApps, ev)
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
  })

  const totalActiveDuration =
    productivityDuration.productive + productivityDuration.neutral + productivityDuration.distracting + afkDuration
  return {
    productive: {
      duration: productivityDuration.productive,
      percent: (productivityDuration.productive / totalActiveDuration) * 100 || 0,
    },
    neutral: {
      duration: productivityDuration.neutral,
      percent: (productivityDuration.neutral / totalActiveDuration) * 100 || 0,
    },
    distracting: {
      duration: productivityDuration.distracting,
      percent: (productivityDuration.distracting / totalActiveDuration) * 100 || 0,
    },
    afk: {
      duration: afkDuration,
      percent: (afkDuration / totalActiveDuration) * 100 || 0,
    },
  }
}

/**
 * Формирует недельный обзор активности и продуктивности.
 */
const getWeeklyActivityOverview = (
  events: TEventDocument[],
  categorisedAppsObj: { name: string; productivity: TUserDetails['eff_typ'] }[],
  categorisedSitesObj: { name: string; productivity: TUserDetails['eff_typ'] }[],
  afkEvents: TEventDocument[]
): Array<{
  timestamp: Date
  duration: number
  topApp: string
  topSite: string
  productivity: {
    productive: number
    neutral: number
    distracting: number
    afk: number
  }
}> => {
  const now = new Date()
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const msPerDay = 24 * 60 * 60 * 1000
  const weeklyActivity = Array(7)
    .fill(null)
    .map((_, index) => ({
      timestamp: new Date(startOfToday.getTime() - index * msPerDay),
      activeDuration: 0,
      afkDuration: 0,
      apps: new Map<string, number>(),
      sites: new Map<string, number>(),
      productivityDuration: {
        productive: 0,
        neutral: 0,
        distracting: 0,
      },
    }))

  events.forEach(ev => {
    const eventTime = new Date(ev.timestamp).getTime()
    const eventDate = new Date(eventTime)
    const eventStartOfDay = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate()).getTime()
    const diffInDays = Math.floor((startOfToday.getTime() - eventStartOfDay) / msPerDay)

    if (diffInDays >= 0 && diffInDays < 7) {
      const currentDay = weeklyActivity[diffInDays]
      const durationMinutes = secondsToMinutes(ev.duration)

      currentDay.activeDuration += durationMinutes

      if (isSiteEvent(ev)) {
        const baseName =
          ev.data.app && ev.data.title ? `${ev.data.app} - ${ev.data.title}` : ev.data.title || ev.data.app || ''
        if (!baseName) return
        const siteInfo = getBestSiteProductivity(categorisedSitesObj, ev)
        if (siteInfo) {
          currentDay.productivityDuration[siteInfo.productivity] += durationMinutes
          currentDay.sites.set(siteInfo.name, (currentDay.sites.get(siteInfo.name) || 0) + durationMinutes)
        } else {
          currentDay.productivityDuration.neutral += durationMinutes
          currentDay.sites.set(baseName, (currentDay.sites.get(baseName) || 0) + durationMinutes)
        }
      } else if (ev.data.app) {
        const appInfo = getBestAppProductivity(categorisedAppsObj, ev)
        if (appInfo) {
          currentDay.productivityDuration[appInfo.productivity] += durationMinutes
          currentDay.apps.set(appInfo.name, (currentDay.apps.get(appInfo.name) || 0) + durationMinutes)
        } else if (ev.data.app) {
          currentDay.productivityDuration.neutral += durationMinutes
          currentDay.apps.set(ev.data.app, (currentDay.apps.get(ev.data.app) || 0) + durationMinutes)
        }
      }
    }
  })

  weeklyActivity.forEach(day => {
    const dayStart = new Date(
      day.timestamp.getFullYear(),
      day.timestamp.getMonth(),
      day.timestamp.getDate(),
      WORKDAY_START_HOUR
    ).getTime()
    const dayEnd = new Date(
      day.timestamp.getFullYear(),
      day.timestamp.getMonth(),
      day.timestamp.getDate(),
      WORKDAY_END_HOUR
    ).getTime()
    day.afkDuration = sumDurationMinutesForRange(afkEvents, dayStart, dayEnd)
  })

  return weeklyActivity.map(day => {
    const topApp = Array.from(day.apps.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None'
    const topSite = Array.from(day.sites.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'None'
    const totalDuration = day.activeDuration + day.afkDuration
    return {
      timestamp: day.timestamp,
      duration: Math.round(day.activeDuration),
      topApp,
      topSite,
      productivity: {
        productive: (day.productivityDuration.productive / totalDuration) * 100 || 0,
        neutral: (day.productivityDuration.neutral / totalDuration) * 100 || 0,
        distracting: (day.productivityDuration.distracting / totalDuration) * 100 || 0,
        afk: (day.afkDuration / totalDuration) * 100 || 0,
      },
    }
  })
}

/**
 * Формирует сводку активности по приложениям и сайтам.
 */
const getActivitySummary = (
  events: TEventDocument[],
  categorisedAppsObj: { name: string; productivity: TUserDetails['eff_typ'] }[],
  categorisedSitesObj: { name: string; productivity: TUserDetails['eff_typ'] }[],
  afkDuration: number
): { appsActivity: TActivitySummary[]; sitesActivity: TActivitySummary[] } => {
  const appsActivityMap = new Map<string, TActivitySummary>()
  const sitesActivityMap = new Map<string, TActivitySummary>()

  const sortedEvents = events.slice().sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
  let lastAppKey: string | null = null
  let lastSiteKey: string | null = null

  sortedEvents.forEach(ev => {
    const eventTime = new Date(ev.timestamp)
    const duration = secondsToMinutes(ev.duration)

    let productivityLevel = null
    const isSite = isSiteEvent(ev)

    if (isSite) {
      const siteInfo = getBestSiteProductivity(categorisedSitesObj, ev)
      productivityLevel = siteInfo?.productivity || null
    } else if (ev.data.app) {
      const appInfo = getBestAppProductivity(categorisedAppsObj, ev)
      productivityLevel = appInfo?.productivity || null
    }

    const key = isSite ? ev.data.title || ev.data.app : ev.data.app
    const activityMap = isSite ? sitesActivityMap : appsActivityMap

    const safeKey = key || ''

    if (activityMap.has(safeKey)) {
      const existingActivity = activityMap.get(safeKey)!
      existingActivity.duration += duration
      if (isSite) {
        if (safeKey && safeKey !== lastSiteKey) {
          existingActivity.sessions += 1
        }
      } else if (safeKey && safeKey !== lastAppKey) {
        existingActivity.sessions += 1
      }
      existingActivity.end = eventTime
    } else {
      const initialSessions = !isSite && safeKey && safeKey !== lastAppKey ? 1 : 1
      activityMap.set(safeKey, {
        id: safeKey,
        name: (isSite ? ev.data.title || ev.data.app : ev.data.title || ev.data.app) || '',
        duration,
        productivity: productivityLevel,
        usagePercent: 0,
        sessions: initialSessions,
        start: eventTime,
        end: eventTime,
      })
    }

    if (safeKey) {
      if (isSite) lastSiteKey = safeKey
      else lastAppKey = safeKey
    }
  })

  const totalAppsDuration = Array.from(appsActivityMap.values()).reduce((sum, activity) => sum + activity.duration, 0)

  const totalSitesDuration = Array.from(sitesActivityMap.values()).reduce((sum, activity) => sum + activity.duration, 0)

  appsActivityMap.forEach(activity => {
    activity.usagePercent = totalAppsDuration > 0 ? Math.round((activity.duration / totalAppsDuration) * 100) : 0
  })

  sitesActivityMap.forEach(activity => {
    activity.usagePercent = totalSitesDuration > 0 ? Math.round((activity.duration / totalSitesDuration) * 100) : 0
  })

  return {
    appsActivity: Array.from(appsActivityMap.values()),
    sitesActivity: Array.from(sitesActivityMap.values()),
  }
}

/**
 * Считает проценты продуктивности по временным слотам.
 */
const getProductivityPercentageByTimeSlots = (
  events: TEventDocument[],
  categorisedAppsObj: { name: string; productivity: TUserDetails['eff_typ'] }[],
  categorisedSitesObj: { name: string; productivity: TUserDetails['eff_typ'] }[],
  afkDuration: number
): {
  timeSlot: string
  productivity: {
    productive: number
    neutral: number
    distracting: number
    afk: number
  }
}[] => {
  const timeSlots = [
    { name: '09:00 - 12:00', start: 9, end: 12 },
    { name: '12:00 - 15:00', start: 12, end: 15 },
    { name: '15:00 - 18:00', start: 15, end: 18 },
  ]

  const productivityData = timeSlots.map(slot => ({
    timeSlot: slot.name,
    productivity: {
      productive: 0,
      neutral: 0,
      distracting: 0,
      afk: 0,
    },
    totalDuration: 0,
  }))

  events.forEach(ev => {
    const eventTime = new Date(ev.timestamp)
    const hours = eventTime.getHours()
    const duration = secondsToMinutes(ev.duration)

    timeSlots.forEach((slot, index) => {
      if (hours >= slot.start && hours < slot.end) {
        let productivityLevel = null

        if (isSiteEvent(ev)) {
          const siteInfo = getBestSiteProductivity(categorisedSitesObj, ev)
          if (siteInfo) {
            productivityLevel = siteInfo.productivity
          }
        } else if (ev.data.app) {
          const appInfo = getBestAppProductivity(categorisedAppsObj, ev)
          if (appInfo) {
            productivityLevel = appInfo.productivity
          }
        }

        if (productivityLevel) {
          productivityData[index].productivity[productivityLevel] += duration
          productivityData[index].totalDuration += duration
        }
      }
    })
  })

  productivityData.forEach(data => {
    const totalDuration = data.totalDuration
    const totalActiveDuration = totalDuration + afkDuration

    data.productivity.productive = (data.productivity.productive / totalActiveDuration) * 100 || 0
    data.productivity.neutral = (data.productivity.neutral / totalActiveDuration) * 100 || 0
    data.productivity.distracting = (data.productivity.distracting / totalActiveDuration) * 100 || 0
    data.productivity.afk = (afkDuration / totalActiveDuration) * 100 || 0
  })

  return productivityData
}

/**
 * Собирает топ приложений и сайтов за период.
 */
const getTopAppsAndSites = (
  events: TEventDocument[],
  categorisedAppsObj: { name: string; productivity: TUserDetails['eff_typ'] }[],
  categorisedSitesObj: { name: string; productivity: TUserDetails['eff_typ'] }[]
): { topApps: TWorkerTopApp[]; topSites: TWorkerTopApp[] } => {
  const appMetrics: Map<string, TWorkerTopApp> = new Map()
  const siteMetrics: Map<string, TWorkerTopApp> = new Map()

  events.forEach(ev => {
    const duration = secondsToMinutes(ev.duration)

    if (isSiteEvent(ev)) {
      const baseName = ev.data.title || ''
      if (!baseName) return
      const siteInfo = getBestSiteProductivity(categorisedSitesObj, ev)
      if (siteInfo) {
        const key = baseName
        if (!siteMetrics.has(key)) {
          siteMetrics.set(key, {
            name: siteInfo.name,
            duration: 0,
            productivity: siteInfo.productivity,
          })
        }
        const topSite = siteMetrics.get(key)!
        topSite.duration += duration
      }
    } else if (ev.data.app) {
      const appInfo = getBestAppProductivity(categorisedAppsObj, ev)
      if (appInfo) {
        const key = ev.data.app!
        if (key && !appMetrics.has(key || '')) {
          appMetrics.set(key, {
            name: appInfo.name,
            duration: 0,
            productivity: appInfo.productivity,
          })
        }
        const topApp = appMetrics.get(key)!
        topApp.duration += duration
      }
    }
  })

  return {
    topApps: Array.from(appMetrics.values()),
    topSites: Array.from(siteMetrics.values()),
  }
}

/**
 * Суммирует длительность по продуктивности для приложений.
 */
const getTotalDurationByProductivityForApps = (
  events: TEventDocument[],
  categorisedAppsObj: { name: string; productivity: TUserDetails['eff_typ'] }[],
  categorisedSitesObj: { name: string; productivity: TUserDetails['eff_typ'] }[]
): {
  productive: number
  neutral: number
  distracting: number
} => {
  const durationByProductivity = {
    productive: 0,
    neutral: 0,
    distracting: 0,
  }

  events.forEach(ev => {
    if (isSiteEvent(ev)) return
    if (ev.data.app) {
      const appInfo = getBestAppProductivity(categorisedAppsObj, ev)
      if (appInfo) {
        const duration = secondsToMinutes(ev.duration)
        switch (appInfo.productivity) {
          case 'productive':
            durationByProductivity.productive += duration
            break
          case 'neutral':
            durationByProductivity.neutral += duration
            break
          case 'distracting':
            durationByProductivity.distracting += duration
            break
        }
      }
    }
  })

  return durationByProductivity
}
