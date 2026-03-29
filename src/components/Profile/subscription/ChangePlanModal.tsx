'use client'

import styles from './SubscriptionModal.module.css'
import { useState, useEffect, useMemo } from 'react'
import { useTranslations } from 'next-intl'
import { useTeamStore } from '@/shared/store/team.store'
import { useStaticStore } from '@/shared/store/static.store'
import { showAlert } from '@/shared/utils'
import {
  calculateTariffChange,
  canChangeTariff,
  determineChangeType,
  isImmediateChange,
} from '@/shared/utils/tariffChange'
import { SUMM_FOR_CHANGE_TARIF, YEARLY_DISCOUNT } from '@/shared/constants'

import { TPayment } from '@/shared/types/api.types'

interface ChangePlanModalProps {
  onClose: () => void
  preSelectedTariff?: string
  payments?: TPayment[]
}

export default function ChangePlanModal({ onClose, preSelectedTariff, payments }: ChangePlanModalProps) {
  const tariffs = useStaticStore(state => state.tariffs)
  const tariff_duration_classes = useStaticStore(state => state.tariff_duration_classes)
  const payment_services = useStaticStore(state => state.payment_services)
  const currentSubscription = useTeamStore(state => state.teamSubscription)

  const t = useTranslations()

  // Получаем ключи тарифов и используем preSelectedTariff или первый как начальное значение
  const tariffKeys = Object.keys(tariffs)
  const [selectedPlan, setSelectedPlan] = useState<string>(preSelectedTariff || '')
  const effectiveSelectedPlan = selectedPlan || tariffKeys[0] || ''
  const [paymentMethod, setPaymentMethod] = useState(1)
  const [isProcessing, setIsProcessing] = useState(false)

  // Определяем режим: создание подписки или смена тарифа
  const isCreatingNew = !currentSubscription || !currentSubscription.subs_id

  // Рассчитываем смену тарифа только если подписка существует
  const calculation = useMemo(() => {
    if (isCreatingNew) return null
    if (!effectiveSelectedPlan) return null
    if (currentSubscription?.tariff === effectiveSelectedPlan) return null

    const result = calculateTariffChange(
      currentSubscription,
      effectiveSelectedPlan,
      tariffs,
      tariff_duration_classes,
      payments
    )

    return result
  }, [isCreatingNew, currentSubscription, effectiveSelectedPlan, tariffs, tariff_duration_classes, payments])

  // Форматируем дату для отображения
  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp * 1000)
    return date.toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })
  }

  // Применяем скидку к цене тарифа для отображения
  const getDisplayPrice = (tariffId: string): number => {
    const tariff = tariffs[tariffId]
    if (!tariff) return 0

    let price = Number(tariff.price)
    // Применяем скидку для годовых тарифов
    const tariffNumber = Number(tariffId)
    if (tariffNumber >= 4 && tariffNumber <= 6) {
      price = price * (1 - YEARLY_DISCOUNT)
    }
    return Math.round(price)
  }

  // Получаем срок действия тарифа
  const getTariffPeriodText = (tariffId: string): string => {
    const tariffNumber = Number(tariffId)
    if (tariffNumber >= 4 && tariffNumber <= 6) {
      return t('profileSubscription.changeplanmodal.perYear')
    }
    return t('profileSubscription.changeplanmodal.perMonth')
  }

  // Получаем отображаемый тариф (выбранный или из расчёта)
  const displayTariff = tariffs[effectiveSelectedPlan]

  const handleChangePlan = () => {
    if (!effectiveSelectedPlan || !tariffs[effectiveSelectedPlan]) {
      console.error('Тариф не выбран или не найден:', effectiveSelectedPlan)
      return
    }

    // Проверка: если выбран тот же тариф
    if (currentSubscription?.tariff === effectiveSelectedPlan) {
      showAlert(
        {
          text: [t('profileSubscription.changeplanmodal.sameTariffError')],
        },
        3000
      )
      return
    }

    const selectedTariff = tariffs[effectiveSelectedPlan]

    setIsProcessing(true)

    // РЕЖИМ СОЗДАНИЯ НОВОЙ ПОДПИСКИ
    if (isCreatingNew) {
      useTeamStore
        .getState()
        .createSubscription(
          {
            tariff: effectiveSelectedPlan,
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
          showAlert(
            {
              text: ['Не удалось создать подписку. Повторите попытку позже.'],
            },
            3000
          )
        })
        .finally(() => {
          setIsProcessing(false)
        })
      return
    }

    // РЕЖИМ СМЕНЫ ТАРИФА (подписка существует)
    if (!currentSubscription || !currentSubscription.subs_id) {
      showAlert(
        {
          text: ['Не удалось найти текущую подписку. Обновите страницу.'],
        },
        3000
      )
      setIsProcessing(false)
      return
    }

    if (!calculation) {
      showAlert(
        {
          text: ['Ошибка расчёта смены тарифа'],
        },
        3000
      )
      setIsProcessing(false)
      return
    }

    // Для отложенной смены (понижение тарифа) показываем сообщение
    if (!calculation.isImmediate) {
      showAlert(
        {
          text: [
            `Переход на тариф "${displayTariff?.ru}" будет доступен ${formatDate(calculation.newEndDate)}.`,
            'После этой даты вы сможете создать новую подписку с выбранным тарифом.'
          ],
        },
        5000
      )
      onClose()
      return
    }

    useTeamStore
      .getState()
      .changeSubscription({
        newTariff: effectiveSelectedPlan,
        isImmediate: calculation.isImmediate,
        amountToPay: calculation.amountToPay,
        currency: calculation.currency,
      })
      .then(link => {
        if (link) {
          // Есть ссылка на оплату - перенаправляем пользователя
          window.location.assign(link)
        } else {
          // Отложенная смена или не требуется оплата
          showAlert(
            {
              text: [calculation.message],
            },
            3000
          )
          onClose()
        }
      })
      .catch(err => {
        console.error('Ошибка при смене тарифа:', err)
        showAlert(
          {
            text: ['Не удалось сменить тариф. Повторите попытку позже.'],
          },
          3000
        )
      })
      .finally(() => {
        setIsProcessing(false)
      })
  }

  // Определяем текст кнопки
  const getButtonText = () => {
    if (isCreatingNew) {
      return t('profileSubscription.changeplanmodal.pay')
    }
    if (!calculation) return t('profileSubscription.changeplanmodal.pay')
    if (calculation.isImmediate && calculation.amountToPay > 0) {
      return `${t('profileSubscription.changeplanmodal.pay')} ${Math.round(calculation.amountToPay)} ${calculation.currency}`
    }
    if (calculation.isImmediate) {
      return `${t('profileSubscription.changeplanmodal.pay')} ${SUMM_FOR_CHANGE_TARIF} ${calculation.currency}`
    }
    // Для отложенной смены (понижение тарифа)
    return t('profileSubscription.changeplanmodal.learnMore')
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h3>
          {isCreatingNew
            ? t('profileSubscription.changeplanmodal.createSubscription')
            : preSelectedTariff
              ? t('profileSubscription.changeplanmodal.switchTo')
              : t('profileSubscription.changeplanmodal.title')}
        </h3>

        {/* Отображение выбранного тарифа */}
        {displayTariff && (
          <div className={styles.selectedTariff}>
            <span className={styles.selectedTariffName}>{displayTariff.ru}</span>
            <span className={styles.selectedTariffPrice}>
              {getDisplayPrice(effectiveSelectedPlan)} {displayTariff.currency}
            </span>
            <span className={styles.selectedTariffPeriod}>
              {getTariffPeriodText(effectiveSelectedPlan)}
            </span>
          </div>
        )}

        {/* Отображение информации о смене тарифа (только если подписка существует) */}
        {!isCreatingNew && calculation && (
          <div className={styles.calculationInfo}>
            <div className={styles.calculationRow}>
              <span className={styles.calculationLabel}>{t('profileSubscription.changeplanmodal.changeType')}:</span>
              <span
                className={`${styles.calculationValue} ${
                  calculation.changeType === 'upgrade' ? styles.upgrade : styles.downgrade
                }`}
              >
                {calculation.changeType === 'upgrade'
                  ? t('profileSubscription.changeplanmodal.upgrade')
                  : t('profileSubscription.changeplanmodal.downgrade')}
              </span>
            </div>

            <div className={styles.calculationRow}>
              <span className={styles.calculationLabel}>{t('profileSubscription.changeplanmodal.changeMode')}:</span>
              <span className={styles.calculationValue}>
                {calculation.isImmediate
                  ? t('profileSubscription.changeplanmodal.immediate')
                  : t('profileSubscription.changeplanmodal.deferred')}
              </span>
            </div>

            {calculation.daysRemaining > 0 && (
              <div className={styles.calculationRow}>
                <span className={styles.calculationLabel}>
                  {t('profileSubscription.changeplanmodal.daysRemaining')}:
                </span>
                <span className={styles.calculationValue}>{calculation.daysRemaining} {t('profileSubscription.changeplanmodal.days')}</span>
              </div>
            )}

            {calculation.creditAmount > 0 && (
              <div className={styles.calculationRow}>
                <span className={styles.calculationLabel}>
                  {t('profileSubscription.changeplanmodal.creditAmount')}:
                </span>
                <span className={styles.calculationValue}>
                  +{Math.round(calculation.creditAmount)} {calculation.currency}
                </span>
              </div>
            )}

            {calculation.isImmediate && calculation.amountToPay > 0 && (
              <div className={`${styles.calculationRow} ${styles.totalRow}`}>
                <span className={styles.calculationLabel}>{t('profileSubscription.changeplanmodal.toPay')}:</span>
                <span className={styles.calculationValue}>
                  {Math.round(calculation.amountToPay)} {calculation.currency}
                </span>
              </div>
            )}

            {calculation.isImmediate && calculation.amountToPay === 0 && calculation.creditAmount > 0 && (
              <div className={`${styles.calculationRow} ${styles.benefitRow}`}>
                <span className={styles.calculationValue}>
                  {t('profileSubscription.changeplanmodal.creditBenefit')}
                </span>
              </div>
            )}

            {!calculation.isImmediate && (
              <div className={`${styles.calculationRow} ${styles.infoRow}`}>
                <span className={styles.calculationValue}>
                  {t('profileSubscription.changeplanmodal.deferredNote', {
                    date: formatDate(calculation.newEndDate),
                  })}
                </span>
              </div>
            )}
          </div>
        )}

        <h4>{t('profileSubscription.changeplanmodal.paymentMethods')}</h4>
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
          <button
            className={styles.primary}
            onClick={handleChangePlan}
            disabled={isProcessing}
          >
            {isProcessing ? t('profileSubscription.changeplanmodal.processing') : getButtonText()}
          </button>
        </div>
      </div>
    </div>
  )
}
