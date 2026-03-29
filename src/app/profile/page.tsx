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

  // Загружаем пользователя при открытии страницы
  useEffect(() => {
    if (!hasUserLoadedRef.current && (!user || !user.u_id)) {
      hasUserLoadedRef.current = true
      useUserStore
        .getState()
        .getUser()
        .then(() => {
        })
        .catch(err => {
          console.error('[ProfilePage] Ошибка при загрузке данных пользователя:', err)
          hasUserLoadedRef.current = false // Позволяем повторить попытку при ошибке
        })
    }
  }, [user])

  useEffect(() => {
    // Загружаем подписку команды (подписку администратора) только один раз при монтировании
    if (!hasLoadedRef.current) {
      if (currentTeam?.c_id) {
        hasLoadedRef.current = true

        // Загружаем подписку администратора команды
        useTeamStore
          .getState()
          .checkTeamSubscription(String(currentTeam.c_id))
          .then(() => {
            const teamSubscription = useTeamStore.getState().teamSubscription
          })
          .catch(err => {
            console.error('[ProfilePage] Ошибка при загрузке подписки команды:', err)
          })
      }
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
