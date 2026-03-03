'use client'

import styles from './SubscriptionModal.module.css'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useTeamStore } from '@/shared/store/team.store'
import { useStaticStore } from '@/shared/store/static.store'
import { showAlert } from '@/shared/utils'

interface ChangePlanModalProps {
  onClose: () => void
}
export default function ChangePlanModal({ onClose }: ChangePlanModalProps) {
  const tariffs = useStaticStore(state => state.tariffs)
  const tariff_duration_classes = useStaticStore(state => state.tariff_duration_classes)
  const payment_services = useStaticStore(state => state.payment_services)
  const currentSubscription = useTeamStore(state => state.teamSubscription)

  const t = useTranslations()

  // Получаем ключи тарифов и используем первый как начальное значение
  const tariffKeys = Object.keys(tariffs)
  const [selectedPlan, setSelectedPlan] = useState<string>('')
  const effectiveSelectedPlan = selectedPlan || tariffKeys[0] || ''
  const [paymentMethod, setPaymentMethod] = useState(1)
  // const [showAddCard, setShowAddCard] = useState(false);

  const parseTimestampMs = (value?: string | number | null) => {
    if (value === null || value === undefined) return null
    const numeric = Number(value)
    if (!Number.isFinite(numeric)) return null
    return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric
  }

  const getDurationSec = (durationClass?: string) => {
    const entry = durationClass ? tariff_duration_classes?.[String(durationClass)] : undefined
    const value = entry?.duration_sec
    const durationSec = value != null ? Number(value) : NaN
    if (!Number.isFinite(durationSec) || durationSec <= 0) return 0

    const hourSeconds = 60 * 60
    const daySeconds = 24 * hourSeconds
    const monthSeconds = 30 * daySeconds

    // Месячные: считаем по сетке 30 дней
    if (durationSec >= monthSeconds && durationSec % monthSeconds === 0) {
      const months = Math.round(durationSec / monthSeconds)
      return months * monthSeconds
    }

    // Дневные/часовые
    if (durationSec % daySeconds === 0) {
      const days = Math.round(durationSec / daySeconds)
      return days * daySeconds
    }
    if (durationSec % hourSeconds === 0) {
      const hours = Math.round(durationSec / hourSeconds)
      return hours * hourSeconds
    }

    return durationSec
  }

  const currentDurationSec = getDurationSec(
    currentSubscription?.tariff ? tariffs?.[currentSubscription.tariff]?.duration_class : undefined
  )

  const payHandler = () => {
    if (!effectiveSelectedPlan || !tariffs[effectiveSelectedPlan]) {
      console.error('Тариф не выбран или не найден:', effectiveSelectedPlan)
      return
    }

    const selectedTariff = tariffs[effectiveSelectedPlan]

    useTeamStore
      .getState()
      .createSubscription(
        {
          tariff: effectiveSelectedPlan, // Используем ключ тарифа, а не индекс
        },
        {
          sum: selectedTariff.price,
          currency: selectedTariff.currency,
          payment_service: '' + paymentMethod,
        }
      )
      .then(link => {
        if (link) {
          window.location.assign(link)
        }
        onClose()
      })
      .catch(err => {
        console.error('Ошибка при создании подписки:', err)
        onClose()
        showAlert(
          {
            text: ['Не удалось создать подписку. Повторите попытку позже.'],
          },
          3000
        )
      })
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h3>{t('profileSubscription.changeplanmodal.title')}</h3>

        <select value={effectiveSelectedPlan} onChange={e => setSelectedPlan(e.target.value)} className={styles.select}>
          {Object.entries(tariffs).map(([tariffKey, tariff]) => {
            const tariffDurationSec = getDurationSec(tariff?.duration_class)
            const isDisabled = tariffDurationSec <= currentDurationSec
            return (
              <option key={tariffKey} value={tariffKey} disabled={isDisabled}>
                {tariff.ru} — {Math.round(+tariff.price)} {tariff.currency}
              </option>
            )
          })}
        </select>

        <h4>{t('profileSubscription.changeplanmodal.paymentMethods')}</h4>
        {/* {linkedCards.map((card) => (
          <div
            key={card.id}
            className={`${styles.method} ${paymentMethod === card.id ? styles.active : ''}`}
            onClick={() => setPaymentMethod(card.id)}
          >
            {card.bank} — {card.masked}
          </div>
        ))} */}
        {Object.values(payment_services).map((el, i) => (
          <div
            key={i}
            className={`${styles.method} ${paymentMethod === i + 1 ? styles.active : ''}`}
            onClick={() => setPaymentMethod(i + 1)}
          >
            {el['ru']}
          </div>
        ))}

        <div className={styles.actions}>
          {/* <button className={styles.secondary} onClick={() => setShowAddCard(true)}>
            {t('profileSubscription.changeplanmodal.addCard')}
          </button> */}
          <button className={styles.primary} onClick={payHandler}>
            {t('profileSubscription.changeplanmodal.pay')}
          </button>
        </div>
      </div>
      {/* {showAddCard && <AddCardModal onClose={() => setShowAddCard(false)} />} */}
    </div>
  )
}
