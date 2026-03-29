'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useAuthStore } from '@/shared/store/auth.store'
import AuthLayout from '@/components/Auth/AuthLayout'
import AuthForm, { EFormFields } from '@/components/Auth/AuthForm'
import { getFormData, showAlert } from '@/shared/utils'

export default function RegistrationPage() {
  const t = useTranslations()

  const router = useRouter()

  const handleRegister = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    const formData = getFormData<Record<`${EFormFields}`, string>>(e.currentTarget)

    if (Object.values(formData).some(el => el === null)) {
      showAlert({ text: [t('auth.register.errors.emptyFields')] }, 2000)
      return
    }

    if (formData.password !== formData.confirmPassword) {
      showAlert({ text: [t('auth.register.errors.passwordsDontMatch')] }, 2000)
      return
    }

    if (formData.terms !== 'on') {
      showAlert({ text: [t('auth.register.errors.termsRequired')] }, 2000)
      return
    }

    const data = new FormData()

    data.set('u_name', formData.name)
    data.set('u_email', formData.email)
    data.set('u_role', '2')
    data.set('data', JSON.stringify({ password: formData.password }))

    useAuthStore
      .getState()
      .register(data)
      .then(async () => {
        // После успешной регистрации автоматически авторизуем пользователя
        // чтобы получить токены для создания команды
        const loginData = new FormData()
        loginData.set('login', formData.email)
        loginData.set('password', formData.password)
        loginData.set('type', 'e-mail')

        try {
          await useAuthStore.getState().login(loginData)
          
          // Проверяем, есть ли выбранный тариф в sessionStorage
          const selectedTariff = typeof window !== 'undefined' ? sessionStorage.getItem('selectedTariff') : null
          
          if (selectedTariff) {
            // Если есть выбранный тариф, перенаправляем на профиль с открытым модальным окном
            router.push('/profile?tab=subscription&changePlan=true')
          } else {
            // Иначе перенаправляем на настройку команды
            router.push('/team-setup')
          }
        } catch (loginErr) {
          // Если авторизация не удалась, всё равно перенаправляем на team-setup
          // Пользователь сможет авторизоваться вручную
          console.warn('Auto-login after registration failed:', loginErr)
          router.push('/team-setup')
        }
      })
      .catch(err =>
        showAlert(
          {
            text: err.message ? [err.message] : [t('common.error')],
            textBtn: t('common.close'),
          },
          3000
        )
      )
  }

  return (
    <AuthLayout logo={t('auth.branding')} title={t('auth.register.title')} subtitle={t('auth.register.subtitle')}>
      <AuthForm type="register" onSubmit={handleRegister} />
    </AuthLayout>
  )
}
