import { TSubscription } from '../types/team.types'
import { TPayment } from '../types/api.types'
import { TTariffChangeCalculation, TTariffChangeType } from '../types/static.types'
import { YEARLY_DISCOUNT } from '../constants'

/**
 * Конфигурация тарифов
 * Месячные: 1-3, Годовые: 4-6
 */
const TARIFF_CONFIG = {
  '1': { level: 1, period: 'monthly' as const, baseTariffId: '1' },
  '2': { level: 2, period: 'monthly' as const, baseTariffId: '2' },
  '3': { level: 3, period: 'monthly' as const, baseTariffId: '3' },
  '4': { level: 1, period: 'yearly' as const, baseTariffId: '4' },
  '5': { level: 2, period: 'yearly' as const, baseTariffId: '5' },
  '6': { level: 3, period: 'yearly' as const, baseTariffId: '6' },
} as const

type TariffId = keyof typeof TARIFF_CONFIG
type TariffPeriod = 'monthly' | 'yearly'

/** Минимальный период (в днях), после которого начинается перерасчёт при смене тарифа */
const MIN_BILLING_DAYS = 0

/**
 * Получить конфигурацию тарифа
 */
export function getTariffConfig(tariffId: string): { level: number; period: TariffPeriod; baseTariffId: string } | null {
  const config = TARIFF_CONFIG[tariffId as TariffId]
  return config || null
}

/**
 * Проверить, является ли тариф годовым
 */
export function isYearlyTariff(tariffId: string): boolean {
  const config = getTariffConfig(tariffId)
  return config?.period === 'yearly'
}

/**
 * Проверить, является ли тариф месячным
 */
export function isMonthlyTariff(tariffId: string): boolean {
  const config = getTariffConfig(tariffId)
  return config?.period === 'monthly'
}

/**
 * Получить уровень тарифа (1=Старт, 2=Команда, 3=Бизнес)
 */
export function getTariffLevel(tariffId: string): number {
  const config = getTariffConfig(tariffId)
  return config?.level || 0
}

/**
 * Определить тип смены тарифа (повышение или понижение)
 * 
 * Правила:
 * - Повышение: переход с меньшего ID на больший в рамках одного периода
 *            ИЛИ с месячного на годовой того же уровня
 * - Понижение: переход с большего ID на меньший в рамках одного периода
 *             ИЛИ с годового на месячный того же уровня
 */
export function determineChangeType(currentTariffId: string, newTariffId: string): TTariffChangeType {
  const currentConfig = getTariffConfig(currentTariffId)
  const newConfig = getTariffConfig(newTariffId)

  if (!currentConfig || !newConfig) {
    return 'downgrade' // По умолчанию считаем понижением
  }

  // Переход в рамках одного периода (месяц->месяц или год->год)
  if (currentConfig.period === newConfig.period) {
    return newConfig.level > currentConfig.level ? 'upgrade' : 'downgrade'
  }

  // Переход между периодами
  // Месячный -> Годовой того же уровня = повышение
  if (currentConfig.period === 'monthly' && newConfig.period === 'yearly') {
    return 'upgrade'
  }

  // Годовой -> Месячный того же уровня = понижение
  return 'downgrade'
}

/**
 * Проверить, требуется ли мгновенная смена тарифа
 * 
 * Правила:
 * - Повышение = мгновенная смена
 * - Понижение = отложенная смена
 */
export function isImmediateChange(currentTariffId: string, newTariffId: string): boolean {
  const changeType = determineChangeType(currentTariffId, newTariffId)
  return changeType === 'upgrade'
}

/**
 * Парсинг даты из строки (timestamp в секундах или миллисекундах)
 */
function parseTimestamp(rawValue: string | null | undefined): number | null {
  if (!rawValue) return null
  const numeric = Number(rawValue)
  if (!Number.isFinite(numeric)) return null
  return numeric < 1_000_000_000_000 ? numeric * 1000 : numeric
}

/**
 * Получить количество дней до окончания подписки
 */
function getDaysRemaining(endDate: string | null): number {
  const endDateMs = parseTimestamp(endDate)
  if (!endDateMs) return 0

  const now = Date.now()
  const diffMs = endDateMs - now
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
  
  return Math.max(0, diffDays)
}

/**
 * Получить длительность тарифа в днях
 */
function getTariffDurationDays(durationClass: string | undefined, durationClasses: Record<string, { duration_sec?: string }>): number {
  if (!durationClass || !durationClasses[durationClass]) return 30

  const durationSec = Number(durationClasses[durationClass].duration_sec)
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 30

  const daySeconds = 24 * 60 * 60
  return Math.round(durationSec / daySeconds)
}

/**
 * Рассчитать стоимость смены тарифа
 *
 * @param currentSubscription - Текущая подписка
 * @param newTariffId - ID нового тарифа
 * @param tariffs - Объект с тарифами из store
 * @param durationClasses - Объект с длительностями тарифов
 * @param payments - Массив платежей для расчёта суммы оплаченных подписок
 * @returns Результат расчёта
 */
export function calculateTariffChange(
  currentSubscription: TSubscription | null,
  newTariffId: string,
  tariffs: Record<string, { price: string; currency: string; duration_class: string }>,
  durationClasses: Record<string, { duration_sec?: string }>,
  payments?: TPayment[]
): TTariffChangeCalculation | null {
  if (!currentSubscription || !currentSubscription.end_date) {
    return null
  }

  const currentTariffId = currentSubscription.tariff
  const currentConfig = getTariffConfig(currentTariffId)
  const newConfig = getTariffConfig(newTariffId)

  if (!currentConfig || !newConfig) {
    return null
  }

  const currentTariff = tariffs[currentTariffId]
  const newTariff = tariffs[newTariffId]

  if (!currentTariff || !newTariff) {
    return null
  }

  // Определяем тип смены
  const changeType = determineChangeType(currentTariffId, newTariffId)
  const isImmediate = changeType === 'upgrade'

  // Рассчитываем оставшиеся дни
  const daysRemaining = getDaysRemaining(currentSubscription.end_date)
  const currentDurationDays = getTariffDurationDays(currentTariff.duration_class, durationClasses)

  // Рассчитываем сумму всех оплаченных платежей за текущую подписку
  // Это нужно для случая, когда пользователь продлевал подписку несколько раз
  let totalPaidForSubscription = 0
  const currency = newTariff.currency || 'RUB'

  if (payments && payments.length > 0 && currentSubscription?.subs_id) {
    // Суммируем все успешные платежи для текущей подписки (по subs_id)
    totalPaidForSubscription = payments
      .filter(payment => {
        // Считаем только оплаченные платежи (статус "6" = оплачен)
        const isSucceeded = String(payment?.payment_status) === '6'
        // Фильтруем по subs_id текущей подписки
        const isSameSubscription = String(payment?.subs_id) === String(currentSubscription.subs_id)
        return isSucceeded && payment.sum && isSameSubscription
      })
      .reduce((sum, payment) => sum + Number(payment.sum || 0), 0)
  }

  // Если платежей нет или их сумма равна 0, используем цену текущего тарифа
  if (totalPaidForSubscription <= 0) {
    totalPaidForSubscription = Number(currentTariff.price)
  }

  // Рассчитываем стоимость неиспользованных дней (credit)
  // Если есть платежи, credit = сумма всех платежей за подписку
  // Иначе считаем пропорционально оставшимся дням
  let creditAmount = 0

  if (payments && payments.length > 0 && totalPaidForSubscription > 0) {
    // Используем сумму всех платежей за подписку как credit
    // Это учитывает все продления подписки
    creditAmount = totalPaidForSubscription
  } else {
    // Старая логика: пропорционально оставшимся дням
    const daysUsed = Math.max(MIN_BILLING_DAYS, currentDurationDays - daysRemaining)
    const billableDaysRemaining = Math.max(0, currentDurationDays - daysUsed)
    const currentPrice = Number(currentTariff.price)
    creditAmount = billableDaysRemaining > 0 && currentDurationDays > 0
      ? (currentPrice / currentDurationDays) * billableDaysRemaining
      : 0
  }

  // Рассчитываем стоимость нового тарифа
  let newPrice = Number(newTariff.price)

  // Применяем скидку для годовых тарифов
  if (isYearlyTariff(newTariffId)) {
    newPrice = newPrice * (1 - YEARLY_DISCOUNT)
  }

  // Рассчитываем сумму к доплате и новую дату окончания
  // newEndDate хранится в СЕКУНДАХ (как end_date в БД)
  let amountToPay = 0
  let newEndDate = Math.floor((parseTimestamp(currentSubscription.end_date) || Date.now()) / 1000)

  if (isImmediate) {
    // Повышение: мгновенная смена с перерасчётом
    if (changeType === 'upgrade') {
      // Переход в рамках того же периода (месяц->месяц или год->год)
      if (currentConfig.period === newConfig.period) {
        amountToPay = Math.max(0, newPrice - creditAmount)
        
        // Если creditAmount >= newPrice, доплата равна 0
        // В этом случае нужно сместить дату окончания на период, 
        // который покрывается разницей (creditAmount - newPrice)
        if (creditAmount >= newPrice) {
          // Рассчитываем, на сколько дней хватит переплаты
          const overpayment = creditAmount - newPrice
          const newDurationDays = getTariffDurationDays(newTariff.duration_class, durationClasses)
          const pricePerDay = newPrice / newDurationDays
          const extraDays = pricePerDay > 0 ? Math.floor(overpayment / pricePerDay) : 0
          
          // Новая дата = текущая дата + период нового тарифа + дополнительные дни
          const now = Date.now()
          const totalDays = newDurationDays + extraDays
          newEndDate = Math.floor((now + totalDays * 24 * 60 * 60 * 1000) / 1000)
        } else {
          // Доплата требуется, дата = текущая дата + период нового тарифа
          const newDurationDays = getTariffDurationDays(newTariff.duration_class, durationClasses)
          const now = Date.now()
          newEndDate = Math.floor((now + newDurationDays * 24 * 60 * 60 * 1000) / 1000)
        }
      }
      // Переход с месячного на годовой (месяц->год)
      else if (currentConfig.period === 'monthly' && newConfig.period === 'yearly') {
        amountToPay = Math.max(0, newPrice - creditAmount)
        
        // Если creditAmount >= newPrice, смещаем дату на год + дополнительные дни
        if (creditAmount >= newPrice) {
          const overpayment = creditAmount - newPrice
          const pricePerDay = newPrice / 365
          const extraDays = pricePerDay > 0 ? Math.floor(overpayment / pricePerDay) : 0
          
          const now = Date.now()
          const totalDays = 365 + extraDays
          newEndDate = Math.floor((now + totalDays * 24 * 60 * 60 * 1000) / 1000)
        } else {
          // Новая дата = текущая дата + 365 дней
          const now = Date.now()
          newEndDate = Math.floor((now + 365 * 24 * 60 * 60 * 1000) / 1000)
        }
      }
    }
  }
  // Понижение: отложенная смена, доплата не требуется
  // Дата окончания не меняется

  // Формируем сообщение для пользователя
  let message = ''
  if (isImmediate) {
    if (amountToPay > 0) {
      message = `Мгновенная смена тарифа. К доплате: ${Math.round(amountToPay)} ${currency}`
    } else if (creditAmount >= newPrice) {
      message = `Мгновенная смена тарифа. Переплата будет зачислена в счёт следующего периода.`
    } else {
      message = 'Мгновенная смена тарифа. Для подтверждения перехода необходимо оплатить 1 руб.'
    }
  } else {
    message = `Смена тарифа произойдёт после окончания текущего периода (${daysRemaining} дн.)`
  }

  return {
    changeType,
    isImmediate,
    amountToPay: Math.round(amountToPay),
    currency,
    newEndDate,
    daysRemaining,
    creditAmount: Math.round(creditAmount),
    message,
  }
}

/**
 * Проверить, доступна ли смена тарифа
 */
export function canChangeTariff(
  currentSubscription: TSubscription | null,
  newTariffId: string
): { allowed: boolean; reason?: string } {
  if (!currentSubscription) {
    return { allowed: false, reason: 'Нет активной подписки' }
  }

  if (!currentSubscription.paid) {
    return { allowed: false, reason: 'Подписка не оплачена' }
  }

  if (currentSubscription.tariff === newTariffId) {
    return { allowed: false, reason: 'Выбран тот же тариф' }
  }

  return { allowed: true }
}
