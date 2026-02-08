'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import AuthLayout from '@/components/Auth/AuthLayout'
import TeamSetup from '@/components/Auth/TeamSetup/TeamSetup'
import { PrivateRoute } from '@/components/common/PrivateRoute'

export default function TeamSetupPage() {
  const t = useTranslations()
  const router = useRouter()

  const handleComplete = () => {
    // Даём стору отрисоваться (currentTeam/teams уже установлены в joinByCarCode), затем уходим в офис
    requestAnimationFrame(() => {
      router.replace('/office')
    })
  }

  return (
    <PrivateRoute>
    <AuthLayout
      logo={t('auth.branding')}
      title={t('teamSetup.title')}
      subtitle={t('teamSetup.subtitle')}
    >
      <TeamSetup onComplete={handleComplete} />
    </AuthLayout>
    </PrivateRoute>
  )
}

