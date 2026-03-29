'use client'

import { useTranslations } from 'next-intl'
import styles from './ProfileSubscription.module.css'
import RenewSubscriptionModal from './RenewSubscriptionModal'
import ChangePlanModal from './ChangePlanModal'
import Pricing from '@/components/Landing/NewLanding/Pricing'
import { useState, useEffect, useRef, useMemo } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useUserStore } from '@/shared/store/user.store'
import { useTeamStore } from '@/shared/store/team.store'
import { TSubscription } from '@/shared/types/team.types'
import { useStaticStore } from '@/shared/store/static.store'
import { TSubscriptionStatuses } from '@/shared/types/static.types'
import ApiService from '@/shared/api/ibronevik.service'
import { TPayment } from '@/shared/types/api.types'
import { useTeamSubscription } from '@/shared/hooks/useTeamSubscription'

function formatSubscriptionDate(rawValue?: string | null) {
  if (!rawValue) return '-'

  const numericValue = Number(rawValue)
  const date =
    Number.isFinite(numericValue) && !Number.isNaN(numericValue)
      ? new Date(numericValue < 1_000_000_000_000 ? numericValue * 1000 : numericValue)
      : new Date(rawValue)

  if (Number.isNaN(date.getTime())) return rawValue

  return date.toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function ProfileSubscription() {
  const t = useTranslations()
  const tr = useTranslations()
  const searchParams = useSearchParams()
  const router = useRouter()

  // Состояния для управления модалками
  const [showChangePlanModal, setShowChangePlanModal] = useState(false)
  const [selectedTariffForChange, setSelectedTariffForChange] = useState<string | null>(null)
  const [showChange, setShowChange] = useState(false)

  // Получаем подписку команды (подписку администратора), а не текущего пользователя
  const teamSubscription = useTeamStore(state => state.teamSubscription)
  const teamSubscriptions = useTeamStore(state => state.teamSubscriptions)
  const subscriptionLoading = useTeamStore(state => state.subscriptionLoading)
  const checkTeamSubscription = useTeamStore(state => state.checkTeamSubscription)
  const checkPaymentStatus = useTeamStore(state => state.checkPaymentStatus)
  const user = useUserStore(state => state.user)
  const currentTeam = useTeamStore(state => state.currentTeam)
  const hasLoadedRef = useRef(false)
  const paymentHandledRef = useRef(false)

  // Проверяем, является ли текущий пользователь администратором команды
  // Используем функцию из store, которая правильно обрабатывает все случаи
  const getTeamAdminId = useTeamStore(state => state.getTeamAdminId)

  const adminId = currentTeam ? getTeamAdminId(currentTeam) : null

  // Проверяем права: глобальный админ (u_role=4) или администратор команды
  const isTeamAdmin = (() => {
    if (!user) return false
    // Глобальный администратор (u_role = "4") может управлять подписками всех команд
    if (user.u_role === '4') {
      return true
    }
    // Администратор команды может управлять подпиской своей команды
    if (adminId && adminId === String(user.u_id)) {
      return true
    }
    return false
  })()

  // Загружаем подписку команды, если она еще не загружена
  useEffect(() => {
    if (!hasLoadedRef.current && currentTeam?.c_id && !subscriptionLoading && !teamSubscription) {
      hasLoadedRef.current = true
      checkTeamSubscription(String(currentTeam.c_id))
        .catch(err => {
          console.error('[ProfileSubscription] Ошибка загрузки подписки:', err)
          hasLoadedRef.current = false // Позволяем повторить попытку
        })
    }
  }, [currentTeam?.c_id, subscriptionLoading, teamSubscription, checkTeamSubscription])

  // Преобразуем teamSubscription в массив для совместимости с компонентом
  const subscription = teamSubscription ? [teamSubscription] : []

  // Используем хук для получения статуса подписки и триала
  const { daysLeft: trialDaysLeft, isTrial, isActive } = useTeamSubscription()

  const [showRenew, setShowRenew] = useState(false)
  const [paymentCheckState, setPaymentCheckState] = useState<'idle' | 'checking' | 'success' | 'failed'>(() => {
    const hasPId =
      !!searchParams.get('p_id') || (typeof window !== 'undefined' && !!sessionStorage.getItem('pendingPaymentId'))
    return hasPId ? 'checking' : 'idle'
  })

  // Проверяем, есть ли параметр changePlan в URL или selectedTariff в sessionStorage (после гидратации)
  useEffect(() => {
    // Не открываем Pricing во время проверки оплаты/возврата из платежа
    if (paymentCheckState !== 'idle') return
    const hasChangePlan = !!searchParams.get('changePlan')
    const hasSelectedTariff = typeof window !== 'undefined' && !!sessionStorage.getItem('selectedTariff')
    if (hasChangePlan || hasSelectedTariff) {
      setShowChange(true)
    }
  }, [searchParams, paymentCheckState])

  const [payments, setPayments] = useState<TPayment[]>([])
  const [paymentsLoading, setPaymentsLoading] = useState(false)

  useEffect(() => {
    const p_id = searchParams.get('p_id') || sessionStorage.getItem('pendingPaymentId')
    if (!p_id) return
    if (paymentHandledRef.current) return
    if (!currentTeam?.c_id) return

    paymentHandledRef.current = true

    const clearReturnQuery = () => {
      const params = new URLSearchParams(searchParams.toString())
      params.delete('payment_return')
      params.delete('p_id')
      params.delete('payment_status')
      const query = params.toString()
      router.replace(query ? `/profile?${query}` : '/profile', { scroll: false })
      sessionStorage.removeItem('pendingPaymentId')
    }

    checkPaymentStatus(p_id)
      .then(async isSucceeded => {
        setPaymentCheckState(isSucceeded ? 'success' : 'failed')
        if (isSucceeded) {
          await checkTeamSubscription(String(currentTeam.c_id), true)
          // Сбрасываем showChange после успешной оплаты
          setShowChange(false)
          setShowChangePlanModal(false)
        }
      })
      .catch(() => {
        setPaymentCheckState('failed')
      })
      .finally(() => {
        clearReturnQuery()
      })
  }, [searchParams, router, currentTeam?.c_id, checkTeamSubscription, checkPaymentStatus])

  useEffect(() => {
    // Собираем все payment ID из всех подписок в teamSubscriptions
    const rawIds = teamSubscriptions.flatMap(subscription => {
      const pId = subscription?.p_id
      if (Array.isArray(pId)) return pId
      if (pId != null) return [pId]
      return []
    })

    const ids = rawIds.map(id => String(id)).filter(Boolean)

    if (ids.length === 0) {
      setPayments([])
      return
    }

    let isActive = true
    setPaymentsLoading(true)

    Promise.allSettled(ids.map(id => ApiService.getPayments(id)))
      .then(results => {
        if (!isActive) return
        const items = results.flatMap(result => {
          if (result.status !== 'fulfilled') return []
          return result.value?.data?.data?.payment || []
        })
        
        const unique = new Map<string, TPayment>()
        items.forEach(item => {
          if (item?.p_id != null) unique.set(String(item.p_id), item)
        })
        const toTimestamp = (payment: any) => {
          const raw = payment?.timestamp_created ?? payment?.timestamp_edited ?? 0
          const numeric = Number(raw)
          if (!Number.isFinite(numeric)) return 0
          return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric
        }
        const sorted = Array.from(unique.values()).sort((a, b) => toTimestamp(b) - toTimestamp(a))
        setPayments(sorted)
      })
      .finally(() => {
        if (isActive) setPaymentsLoading(false)
      })

    return () => {
      isActive = false
    }
  }, [teamSubscriptions])

  // Очищаем sessionStorage после открытия модального окна
  useEffect(() => {
    if (showChange) {
      sessionStorage.removeItem('selectedTariff')
      // Также очищаем параметр changePlan из URL
      const params = new URLSearchParams(searchParams.toString())
      if (params.has('changePlan')) {
        params.delete('changePlan')
        const query = params.toString()
        router.replace(`/profile?${query}`, { scroll: false })
      }
    }
  }, [showChange])

  return (
    <div className={styles.container}>
      {paymentCheckState !== 'idle' && (
        <div
          className={`${styles.paymentStatusBanner} ${
            paymentCheckState === 'success'
              ? styles.paymentStatusSuccess
              : paymentCheckState === 'checking'
                ? styles.paymentStatusChecking
                : styles.paymentStatusError
          }`}
        >
          {paymentCheckState === 'checking' && tr('subscription.paymentCheckInProgress')}
          {paymentCheckState === 'success' && tr('subscription.paymentSucceeded')}
          {paymentCheckState === 'failed' && tr('subscription.paymentFailed')}
        </div>
      )}

      {/* Информация о команде и роли */}
      {currentTeam && (
        <div className={styles.teamInfo}>
          <div className={styles.teamInfoHeader}>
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
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span className={styles.teamName}>{currentTeam.c_name}</span>
            {isTeamAdmin && <span className={styles.adminBadge}>{t('profileSubscription.adminRole')}</span>}
          </div>
          {!isTeamAdmin && <p className={styles.teamInfoNote}>{t('profileSubscription.onlyAdminCanManage')}</p>}
        </div>
      )}

      <div className={styles.cardsWrapper}>
        <Subscription
          subscription={subscription[0]}
          setShowRenew={setShowRenew}
          setShowChange={setShowChange}
          isAdmin={isTeamAdmin}
          trialDaysLeft={trialDaysLeft}
          isTrial={isTrial}
        />        

        {/* <div className={styles.usageCard}>
                  <div className={styles.usageCardHeader}>
                      <div className={styles.usageCardTitle}>{t('profileSubscription.usage.title')}</div>
                  </div>
                  <div className={styles.usageCardBody}>
                      {[
                          { key: 'users', value: '15 / ∞', barClass: '' },
                          { key: 'storage', value: '2.1 ГБ / ∞', barClass: styles.storage },
                          { key: 'api', value: '1,247 / ∞', barClass: styles.api },
                      ].map(({ key, value, barClass }) => (
                          <div className={styles.usageRow} key={key}>
                              <div className={styles.usageRowHeader}>
                                  <span>{t(`profileSubscription.usage.${key}`)}</span>
                                  <span>{value}</span>
                              </div>
                              <div className={styles.progressBar}>
                                  <div className={`${styles.progressValue} ${barClass}`} />
                              </div>
                          </div>
                      ))}
                      <div className={styles.usageActions}>
                          <button className={styles.usageButton}>{t('profileSubscription.usage.details')}</button>
                      </div>
                  </div>
              </div> */}
      </div>

      <PaymentsList
        payments={payments}
        subscriptions={teamSubscriptions}
        isLoading={subscriptionLoading || paymentsLoading}
      />

      {showRenew && <RenewSubscriptionModal subscription={subscription[0]} onClose={() => setShowRenew(false)} />}

      {showChange && (
        <div className={styles.pricingOverlay} onClick={() => setShowChange(false)}>
          <div className={styles.pricingContent} onClick={e => e.stopPropagation()}>
            <button className={styles.pricingClose} onClick={() => setShowChange(false)}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
            <Pricing
              onSelectPlan={planId => {
                // Сохраняем выбранный тариф и открываем ChangePlanModal для оплаты
                sessionStorage.setItem('selectedTariff', planId)
                setShowChange(false)
                setShowChangePlanModal(true)
                setSelectedTariffForChange(planId)
              }}
            />
          </div>
        </div>
      )}

      {/* ChangePlanModal открывается после выбора тарифа в Pricing */}
      {showChangePlanModal && (
        <ChangePlanModal
          preSelectedTariff={selectedTariffForChange || undefined}
          payments={payments}
          onClose={() => {
            setShowChangePlanModal(false)
            setSelectedTariffForChange(null)
          }}
        />
      )}
    </div>
  )
}

interface SubscriptionProps {
  subscription: TSubscription | null
  setShowRenew: React.Dispatch<React.SetStateAction<boolean>>
  setShowChange: React.Dispatch<React.SetStateAction<boolean>>
  isAdmin: boolean
  trialDaysLeft: number
  isTrial: boolean
}
const Subscription = ({ subscription, setShowRenew, setShowChange, isAdmin, trialDaysLeft, isTrial }: SubscriptionProps) => {
  const subscription_statuses = useStaticStore(state => state.subscription_statuses)
  const tariffs = useStaticStore(state => state.tariffs)
  const tariff_duration_classes = useStaticStore(state => state.tariff_duration_classes)
  const subscriptionLoaded = useTeamStore(state => state.subscriptionLoaded)

  const t = useTranslations() as any

  if (!subscriptionLoaded) {
    return (
      <div className={styles.subscriptionCard}>
        <div className={styles.cardHeader}>
          <div className={styles.cardTitle}>{t('profileSubscription.currentSubscription')}</div>
        </div>
        <div className={styles.cardBody}>
          <div className={styles.loadingRow}>
            <span className={styles.spinner} aria-hidden="true" />
          </div>
        </div>
      </div>
    )
  }

  // Если подписки нет, показываем интерфейс для создания подписки
  if (!subscription) {
    return (
      <div className={styles.subscriptionCard}>
        <div className={styles.cardHeader}>
          <div className={styles.cardTitle}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" />
              <path d="M5 21h14" />
            </svg>
            <span>{t('profileSubscription.noSubscription')}</span>
          </div>
        </div>
        <div className={styles.cardBody}>
          <div className={styles.subscriptionInfo}>
            <div>
              {isTrial && trialDaysLeft > 0 ? (
                <>
                  <p className={styles.trialInfo}>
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
                      className={styles.trialIcon}
                    >
                      <path d="M12 2v4" />
                      <path d="m16.2 7.8 2.9-2.9" />
                      <path d="M18 12h4" />
                      <path d="m16.2 16.2 2.9 2.9" />
                      <path d="M12 18v4" />
                      <path d="m4.9 19.1 2.9-2.9" />
                      <path d="M2 12h4" />
                      <path d="m4.9 4.9 2.9 2.9" />
                    </svg>
                    <span>
                      {t('profileSubscription.trialActive', {
                        days: String(trialDaysLeft),
                        day: trialDaysLeft === 1 ? 'день' : trialDaysLeft >= 2 && trialDaysLeft <= 4 ? 'дня' : 'дней'
                      })}
                    </span>
                  </p>
                  <p className={styles.trialSubtext}>{t('profileSubscription.trialSubtext')}</p>
                </>
              ) : (
                <p className={styles.noSubscriptionText}>
                  {isAdmin
                    ? t('profileSubscription.noSubscriptionAdminText')
                    : t('profileSubscription.noSubscriptionManagerText')}
                </p>
              )}
            </div>
          </div>
          <div className={styles.actions}>
            {isAdmin && (
              <button onClick={() => setShowChange(true)} className={styles.primaryButton}>
                {isTrial && trialDaysLeft > 0
                  ? t('profileSubscription.activateSubscription')
                  : t('profileSubscription.createSubscription')}
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  const tariff = tariffs[subscription?.tariff || '0']

  if (!tariff) {
    console.log('[Subscription Component] ТАРИФ НЕ НАЙДЕН! Возвращаем пустую карточку')
    return <div className={styles.subscriptionCard}></div>
  }

  return (
    <div className={styles.subscriptionCard}>
      <div className={styles.cardHeader}>
        <div className={styles.cardTitle}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" />
            <path d="M5 21h14" />
          </svg>
          <span>{t('profileSubscription.currentSubscription')}</span>
        </div>
      </div>
      <div className={styles.cardBody}>
        <div className={styles.subscriptionInfo}>
          <div>
            <div className={styles.badges}>
              <span className={styles.badge} data-color="purple">
                {tariff['ru']}
              </span>
              <span
                className={styles.badge}
                data-color={subscription?.paid ? 'green' : subscription ? 'yellow' : 'red'}
              >
                {getSubscriptionStatus(subscription, subscription_statuses)}
              </span>
            </div>
            <p className={styles.price}>
              {Math.round(+tariff.price)} {tariff.currency}
            </p>
            <p className={styles.perYear}>{tariff_duration_classes[tariff.duration_class]['ru']}</p>
          </div>
          {subscription && (
            <div className={styles.subscriptionDates}>
              <p className={styles.label}>{t('profileSubscription.validUntil')}</p>
              <p className={styles.value}>
                {subscription.end_date !== '0' ? formatSubscriptionDate(subscription.end_date) : ''}
              </p>
              {/* <p className={styles.label}>{t('profileSubscription.daysLeft', { days: -217 })}</p> */}
            </div>
          )}
        </div>

        {/* <div className={styles.featuresBlock}>
              <h4 className={styles.featuresTitle}>{t('profileSubscription.includedFeatures')}</h4>
              <div className={styles.featuresGrid}>
                  {t.raw('features', { returnObjects: true }).map((feature: string, index: number) => (
                      <div key={index} className={styles.featureItem}>
                          <svg
                              xmlns="http://www.w3.org/2000/svg"
                              width="24" height="24"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                          >
                              <path d="M20 6 9 17l-5-5" />
                          </svg>
                          <span>{feature}</span>
                      </div>
                  ))}
              </div>
          </div> */}

        <div className={styles.actions}>
          {subscription && isAdmin && (
            <button onClick={() => setShowRenew(true)} className={styles.primaryButton}>
              {t('profileSubscription.renew')}
            </button>
          )}
          {isAdmin && (
            <button onClick={() => setShowChange(true)} className={styles.secondaryButton}>
              {t('profileSubscription.changePlan')}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

interface PaymentsListProps {
  payments: TPayment[]
  subscriptions?: TSubscription[]
  isLoading?: boolean
}
const PaymentsList = ({ payments, subscriptions, isLoading = false }: PaymentsListProps) => {
  const tariffs = useStaticStore(state => state.tariffs)
  const subscription_statuses = useStaticStore(state => state.subscription_statuses)

  const t = useTranslations()

  if (isLoading) {
    return (
      <div className={styles.cardFull}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardTitle}>{t('profileSubscription.paymentHistory.title')}</div>
          </div>
          <div className={styles.cardBody}>
            <p>Загрузка...</p>
          </div>
        </div>
      </div>
    )
  }
  
  // Сначала собираем все платежи с данными
  const paymentsWithData = payments.map(payment => {
    const tariffId = subscriptions?.find(sub => sub.subs_id === payment.subs_id)?.tariff
    const tariff = tariffs[tariffId || '0']
    const isSucceeded = (payment as any)?.json?.status_str === 'Оплачен' || String(payment?.payment_status) === '6'
    return {
      payment,
      plan: tariff?.ru || 'Платеж',
      period: formatSubscriptionDate((payment as any)?.timestamp_created) || 'Не указано',
      amount: payment?.sum ? `${Math.round(+payment.sum)} ${payment.currency || 'RUB'}` : 'Не указано',
      status: isSucceeded ? 'Succeeded' : 'Pending',
    }
  })

  // Фильтруем: показываем Pending только если до него не было Succeeded для той же подписки
  const paymentsArr = paymentsWithData.filter((item, index) => {
    if (item.status === 'Succeeded') return true
    
    // Для Pending проверяем, был ли до него Succeeded с тем же subs_id
    const hasEarlierSucceeded = paymentsWithData.some((earlierItem, earlierIndex) => {
      return earlierIndex < index && 
             earlierItem.status === 'Succeeded'
    })
    
    return !hasEarlierSucceeded
  }).map(item => ({
    plan: item.plan,
    period: item.period,
    amount: item.amount,
    status: item.status,
  }))

  return (
    <div className={styles.cardFull}>
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <div className={styles.cardTitle}>{t('profileSubscription.paymentHistory.title')}</div>
        </div>
        <div className={styles.cardBody}>
          <div className={styles.paymentList}>
            {paymentsArr.map((payment, idx) => (
              <div key={idx} className={styles.paymentItem}>
                <div>
                  <p className={styles.paymentPlan}>{payment.plan}</p>
                  <p className={styles.paymentPeriod}>{payment.period}</p>
                </div>
                <div className={styles.paymentRight}>
                  <p className={styles.paymentAmount}>{payment.amount}</p>
                  <div className={styles.paymentStatus} data-status={payment.status}>{payment.status}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

const getSubscriptionStatus = (sub: TSubscription | null, subscription_statuses: TSubscriptionStatuses): string => {
  if (sub?.paid === false) return 'Не оплачено'

  if (sub?.subs_status) return subscription_statuses[sub?.subs_status || '1']?.['ru']

  return 'Закончена'
}
