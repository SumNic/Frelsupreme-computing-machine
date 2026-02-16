'use client'

import ProfileHeader from '@/components/Profile/ProfileHeader'
import ProfileTabs from '@/components/Profile/ProfileTabs'
import ProfileOverview from '@/components/Profile/overview/ProfileOverview'
import ProfileSubscription from '@/components/Profile/subscription/ProfileSubscription'
import ProfileSettings from '@/components/Profile/settings/ProfileSettings'
import styles from '@/components/Office/SectionContainer.module.css'
import { TTab } from '@/shared/types/profile.types'
import { PrivateRoute } from '@/components/common/PrivateRoute'
import { useEffect, useRef } from 'react'
import { useTeamStore } from '@/shared/store/team.store'
import { useUserStore } from '@/shared/store/user.store'

const tabComponents = {
  profile: ProfileOverview,
  subscription: ProfileSubscription,
  settings: ProfileSettings,
}

export default function ProfilePage() {
  const hasLoadedRef = useRef(false)
  const hasUserLoadedRef = useRef(false)
  const currentTeam = useTeamStore(state => state.currentTeam)
  const user = useUserStore(state => state.user)

  console.log('[ProfilePage] Компонент отрендерен')
  console.log('[ProfilePage] currentTeam:', currentTeam)
  console.log('[ProfilePage] user:', user)

  // Загружаем пользователя при открытии страницы
  useEffect(() => {
    if (!hasUserLoadedRef.current && (!user || !user.u_id)) {
      hasUserLoadedRef.current = true
      console.log('[ProfilePage] Загружаем данные пользователя с API')
      useUserStore
        .getState()
        .getUser()
        .then(() => {
          console.log('[ProfilePage] Данные пользователя успешно загружены')
        })
        .catch(err => {
          console.error('[ProfilePage] Ошибка при загрузке данных пользователя:', err)
          hasUserLoadedRef.current = false // Позволяем повторить попытку при ошибке
        })
    }
  }, [user])

  useEffect(() => {
    console.log('[ProfilePage] useEffect вызван, hasLoadedRef.current:', hasLoadedRef.current)
    console.log('[ProfilePage] currentTeam?.c_id:', currentTeam?.c_id)

    // Загружаем подписку команды (подписку администратора) только один раз при монтировании
    if (!hasLoadedRef.current) {
      if (currentTeam?.c_id) {
        hasLoadedRef.current = true
        console.log('[ProfilePage] Начинаем загрузку подписки команды с API, c_id:', currentTeam.c_id)

        // Загружаем подписку администратора команды
        useTeamStore
          .getState()
          .checkTeamSubscription(String(currentTeam.c_id))
          .then(() => {
            console.log('[ProfilePage] Подписка команды успешно загружена с API')
            const teamSubscription = useTeamStore.getState().teamSubscription
            console.log('[ProfilePage] Данные подписки команды:', teamSubscription)
          })
          .catch(err => {
            console.error('[ProfilePage] Ошибка при загрузке подписки команды:', err)
          })
      } else {
        console.log('[ProfilePage] currentTeam или c_id отсутствует, ждем загрузки команды')
      }
    } else {
      console.log('[ProfilePage] Подписка уже загружалась, пропускаем')
    }
  }, [currentTeam?.c_id])

  return (
    <PrivateRoute>
      <ProfileHeader />
      <ProfileTabs>
        {({ activeTab }: { activeTab: TTab['value'] }) => {
          const Component = tabComponents[activeTab]
          return (
            <div className={styles.mainContent}>
              <Component />
            </div>
          )
        }}
      </ProfileTabs>
    </PrivateRoute>
  )
}
