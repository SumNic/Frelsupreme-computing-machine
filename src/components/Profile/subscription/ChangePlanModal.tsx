'use client';

import styles from './SubscriptionModal.module.css';
import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useUserStore } from '@/shared/store/user.store'
import { useStaticStore } from '@/shared/store/static.store'
import { useRouter } from 'next/navigation'

interface ChangePlanModalProps {
  onClose: () => void
}
export default function ChangePlanModal({ onClose }: ChangePlanModalProps) {

  const tariffs = useStaticStore(state => state.tariffs)
  const payment_services = useStaticStore(state => state.payment_services)

  const t = useTranslations('profileSubscription.changeplanmodal');

  const router = useRouter();

  // Получаем ключи тарифов и используем первый как начальное значение
  const tariffKeys = Object.keys(tariffs)
  const [selectedPlan, setSelectedPlan] = useState<string>(tariffKeys[0] || '');
  const [paymentMethod, setPaymentMethod] = useState(1);
  // const [showAddCard, setShowAddCard] = useState(false);

  // Обновляем selectedPlan, если тарифы загрузились
  useEffect(() => {
    if (tariffKeys.length > 0 && !selectedPlan) {
      setSelectedPlan(tariffKeys[0])
    }
  }, [tariffKeys, selectedPlan])

  const payHandler = () => {
    if (!selectedPlan || !tariffs[selectedPlan]) {
      console.error('Тариф не выбран или не найден:', selectedPlan)
      return
    }

    const selectedTariff = tariffs[selectedPlan]
    
    useUserStore.getState().createSubscription({
      tariff: selectedPlan // Используем ключ тарифа, а не индекс
    }, {
      sum: selectedTariff.price,
      currency: selectedTariff.currency,
      payment_service: ''+paymentMethod
    })
      .then(link => {
        console.log(link);
        if ( link ) router.push(link)
        onClose()
      })
      .catch(err => {
        console.error('Ошибка при создании подписки:', err)
      })
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <h3>{t('title')}</h3>

        <select
          value={selectedPlan}
          onChange={(e) => setSelectedPlan(e.target.value)}
          className={styles.select}
        >
          {Object.entries(tariffs).map(([tariffKey, tariff]) => (
            <option key={tariffKey} value={tariffKey}>
              {tariff.ru} — {tariff.price} {tariff.currency}
            </option>
          ))}
        </select>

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
            className={`${styles.method} ${paymentMethod === i+1 ? styles.active : ''}`}
            onClick={() => setPaymentMethod(i+1)}
          >
            {el['ru']}
          </div>
        ))}

        <div className={styles.actions}>
          {/* <button className={styles.secondary} onClick={() => setShowAddCard(true)}>
            {t('addCard')}
          </button> */}
          <button
            className={styles.primary}
            onClick={payHandler}
          >
            {t('pay')}
          </button>
        </div>
      </div>
      {/* {showAddCard && <AddCardModal onClose={() => setShowAddCard(false)} />} */}
    </div>
  );
}
