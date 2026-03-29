'use client'

import { useRouter } from 'next/navigation'
import AuthLayout from '@/components/Auth/AuthLayout'
import AuthForm, { ELoginFormFields } from '@/components/Auth/AuthForm'
import { useTranslations } from 'next-intl'
import { getFormData, showAlert } from '@/shared/utils'
import { useAuthStore } from '@/shared/store/auth.store'
import { useTeamStore } from '@/shared/store/team.store'

export default function LoginPage() {
  const t = useTranslations()
  const router = useRouter()

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    const formData = getFormData<Record<`${ELoginFormFields}`, string>>(e.currentTarget)

    if (Object.values(formData).some(el => el === null)) {
      showAlert({ text: [t('auth.login.errors.emptyFields')] }, 2000)
      return
    }

    const data = new FormData()

    data.set('login', formData.email)
    data.set('password', formData.password)
    data.set('type', 'e-mail')

    try {
      await useAuthStore.getState().login(data)

      // После успешного входа проверяем наличие команд
      try {
        await useTeamStore.getState().getUserTeams()
        const teams = useTeamStore.getState().teams

        // Проверяем, есть ли выбранный тариф в sessionStorage
        const selectedTariff = typeof window !== 'undefined' ? sessionStorage.getItem('selectedTariff') : null

        if (selectedTariff) {
          // Если есть выбранный тариф, перенаправляем на профиль с открытым модальным окном
          router.push('/profile?tab=subscription&changePlan=true')
          return
        }

        if (teams.length === 0) {
          // Если команд нет, перенаправляем на настройку команды
          router.push('/team-setup')
          return
        }

        // ПРОВЕРКА ПОДПИСКИ ОТКЛЮЧЕНА - всегда редиректим в офис
        router.push('/office')
      } catch (teamError) {
        // Если произошла ошибка при получении команд, проверяем сохранённые команды
        const savedTeams = useTeamStore.getState().teams
        
        // Проверяем, есть ли выбранный тариф в sessionStorage
        const selectedTariff = typeof window !== 'undefined' ? sessionStorage.getItem('selectedTariff') : null
        
        if (selectedTariff) {
          // Если есть выбранный тариф, перенаправляем на профиль с открытым модальным окном
          router.push('/profile?tab=subscription&changePlan=true')
          return
        }
        
        if (savedTeams.length > 0) {
          // Если есть сохранённые команды, идём в офис
          router.push('/office')
        } else {
          // Если команд нет, идём на team-setup
          router.push('/team-setup')
        }
        console.warn('Failed to load teams from server:', teamError)
      }
    } catch (err) {
      const error = err as { message?: string | string[]; code?: string; status?: string }

      // Определяем тип ошибки и показываем соответствующее сообщение
      let errorMessage = t('auth.login.errors.unknown')

      if (error.message) {
        const message = Array.isArray(error.message) ? error.message[0] : error.message
        const messageLower = message.toLowerCase()

        if (messageLower.includes('wrong password') || messageLower.includes('неверный пароль')) {
          errorMessage = t('auth.login.errors.wrongPassword')
        } else if (messageLower.includes('unauthorized') || messageLower.includes('неавторизован')) {
          errorMessage = t('auth.login.errors.unauthorized')
        } else {
          errorMessage = message
        }
      }

      showAlert(
        {
          text: [errorMessage],
          textBtn: t('common.close'),
        },
        3000
      )
    }
  }

  return (
    <AuthLayout logo={t('auth.branding')} title={t('auth.login.title')} subtitle={t('auth.login.subtitle')}>
      <AuthForm type="login" onSubmit={handleLogin} />
    </AuthLayout>
  )
}
