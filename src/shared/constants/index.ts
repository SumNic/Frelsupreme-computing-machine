/**
 * Централизованные константы проекта
 */

/* ────────────────────────────────────────────────────────────────────────── */
/* Подписки и тарифы                                                          */
/* ────────────────────────────────────────────────────────────────────────── */

/** Скидка на годовые тарифы (15%) */
export const YEARLY_DISCOUNT = 0.15

/** Количество дней бесплатного триала */
export const FREE_TRIAL_DAYS = 14

/** Количество дней бесплатного триала */
export const SUMM_FOR_CHANGE_TARIF = 1

/** ID почты для отправки заявок на демонстрацию */
export const DEMO_REQUEST_MAIL_ID = '6'

/* ────────────────────────────────────────────────────────────────────────── */
/* Офис и мониторинг                                                          */
/* ────────────────────────────────────────────────────────────────────────── */

/** Начало рабочего дня (час) */
export const WORKDAY_START_HOUR = 0

/** Конец рабочего дня (час) */
export const WORKDAY_END_HOUR = 24

/** Интервал опроса для overview (мс) */
export const OVERVIEW_POLL_INTERVAL_MS = 1500000 //TODO chenge to 15000

/* ────────────────────────────────────────────────────────────────────────── */
/* API и домен                                                                */
/* ────────────────────────────────────────────────────────────────────────── */

/** Базовый URL API */
export const DOMAIN = process.env.NEXT_PUBLIC_GFPS_API_URL

export const Endpoints = {
  workers: '/1/manager/workers',
  buckets: '/1/manager/buckets',
  events: '/1/manager/buckets/events',
  invitations: '/1/manager/invitations'
}
