'use client'

import styles from './SubscriptionModal.module.css'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import AddCardModal from './AddCardModal'
import { useStaticStore } from '@/shared/store/static.store'
import { TSubscription } from '@/shared/types/team.types'
import { useTeamStore } from '@/shared/store/team.store'
import { showAlert } from '@/shared/utils'

interface RenewSubscriptionModalProps {
  subscription: TSubscription
  onClose: () => void
}
export default function RenewSubscriptionModal({ subscription, onClose }: RenewSubscriptionModalProps) {
  const tariffs = useStaticStore(state => state.tariffs)
  const payment_services = useStaticStore(state => state.payment_services)

  const [paymentMethod, setPaymentMethod] = useState(1)
  const [showAddCard, setShowAddCard] = useState(false)

  const t = useTranslations('profileSubscription.renewsubscriptionmodal')

  const tariff = tariffs[subscription?.tariff || '0']

  const payHandler = async () => {
    try {
      const link = await useTeamStore.getState().createPayment({
        sum: tariffs[subscription?.tariff]?.price,
        currency: tariffs[subscription?.tariff]?.currency,
        payment_service: '' + paymentMethod,
        subs_id: subscription.subs_id,
        tariff: subscription.tariff,
      })

      if (link) {
        window.location.assign(link)
      }
      onClose()
    } catch (err) {
      showAlert(
        {
          text: ['При оплате произошла ошибка. Повторите попытку позже.'],
        },
        3000
      )
    }
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h3>{t('title')}</h3>

        <p className={styles.price}>
          {Math.round(+tariff?.price)} {tariff?.currency}
        </p>

        <h4>{t('paymentMethods')}</h4>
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
          {/* <button className={styles.secondary} onClick={() => setShowAddCard(true)}>{t('addCard')}</button> */}
          <button onClick={payHandler} className={styles.primary}>
            {t('pay')}
          </button>
        </div>
      </div>
      {showAddCard && <AddCardModal onClose={() => setShowAddCard(false)} />}
    </div>
  )
}
