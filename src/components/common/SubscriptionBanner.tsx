'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useState, useEffect } from 'react'
import { useTeamSubscription } from '@/shared/hooks/useTeamSubscription'
import styles from './SubscriptionBanner.module.css'

export function SubscriptionBanner() {
  const router = useRouter()
  const t = useTranslations('subscription')
  const { isActive, daysLeft, isAdmin, isLoading } = useTeamSubscription()
  const [shouldAnimate, setShouldAnimate] = useState(false)

  // Анимация только при первом появлении, не при перезагрузке
  useEffect(() => {
    // Проверяем, был ли баннер уже показан в этой сессии
    const bannerShown = sessionStorage.getItem('subscriptionBannerShown')
    if (!bannerShown) {
      setShouldAnimate(true)
      sessionStorage.setItem('subscriptionBannerShown', 'true')
    }
  }, [])

  // Не показываем баннер если:
  // - Загрузка еще идет
  // - Подписка активна и до окончания больше 7 дней
  if (isLoading || (isActive && daysLeft > 7)) {
    return null
  }

  // Определяем вариант баннера
  let variant: 'warning' | 'error' = 'warning'
  let message = ''
  let buttonText = ''

  if (!isActive || daysLeft === 0) {
    // Подписка истекла — только админ может продлить
    variant = 'error'
    message = t('expired')
    buttonText = isAdmin ? t('renewNow') : t('contactAdmin')
  } else if (daysLeft <= 3) {
    // За 3 дня или меньше - оранжевый
    variant = 'error'
    message = t('expiringSoon', { days: daysLeft })
    buttonText = isAdmin ? t('renewNow') : t('learnMore')
  } else if (daysLeft <= 7) {
    // За 7 дней - желтый
    variant = 'warning'
    message = t('expiringWarning', { days: daysLeft })
    buttonText = isAdmin ? t('renewNow') : t('learnMore')
  }

  const handleClick = () => {
    router.push('/profile?tab=subscription')
  }

  return (
    <div className={`${styles.banner} ${styles[variant]} ${shouldAnimate ? styles.animate : ''}`}>
      <div className={styles.bannerContent}>
        <div className={styles.bannerIcon}>
          {variant === 'error' ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
            </svg>
          )}
        </div>
        <span className={styles.bannerMessage}>{message}</span>
        <button className={styles.bannerButton} onClick={handleClick}>
          {buttonText}
        </button>
      </div>
    </div>
  )
}
