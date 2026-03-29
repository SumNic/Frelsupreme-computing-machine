export type TSubscriptionStatuses = Record<
  string,
  {
    [lang: string]: string
  }
>

export type TTariffDurationClasses = Record<
  string,
  {
    [lang: string]: string | undefined
    duration_sec?: string
  }
>

/** Типы операций смены тарифа */
export type TTariffChangeType = 'upgrade' | 'downgrade'

/** Результат расчёта смены тарифа */
export interface TTariffChangeCalculation {
  /** Тип операции: повышение или понижение */
  changeType: TTariffChangeType
  /** Требуется ли мгновенная смена (true) или отложенная (false) */
  isImmediate: boolean
  /** Сумма к доплате (0 если не требуется) */
  amountToPay: number
  /** Валюта платежа */
  currency: string
  /** Новая дата окончания подписки (timestamp в секундах) */
  newEndDate: number
  /** Дней осталось от текущего тарифа */
  daysRemaining: number
  /** Стоимость неиспользованных дней текущего тарифа */
  creditAmount: number
  /** Сообщение для пользователя */
  message: string
}
