'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useStaticStore } from '@/shared/store/static.store'
import { YEARLY_DISCOUNT } from '@/shared/constants'
import { useUserStore } from '@/shared/store/user.store'
import { useRouter } from 'next/navigation'

interface PricingProps {
  onSelectPlan?: (planId: string) => void
}

export default function Pricing({ onSelectPlan }: PricingProps) {
  const t = useTranslations('landing')
  const tariffs = useStaticStore(state => state.tariffs)
  const tariffDurationClasses = useStaticStore(state => state.tariff_duration_classes)
  const user = useUserStore(state => state.user)
  const router = useRouter()

  const [isYearly, setIsYearly] = useState(false)
  const [currentPlanIndex, setCurrentPlanIndex] = useState(0)
  const [touchStart, setTouchStart] = useState<number | null>(null)
  const [touchEnd, setTouchEnd] = useState<number | null>(null)

  const minSwipeDistance = 50

  const onPlanTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null)
    setTouchStart(e.targetTouches[0].clientX)
  }

  const onPlanTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX)
  }

  const onPlanTouchEnd = () => {
    if (!touchStart || !touchEnd) return

    const distance = touchStart - touchEnd
    const isLeftSwipe = distance > minSwipeDistance
    const isRightSwipe = distance < -minSwipeDistance

    if (isLeftSwipe) {
      goToNextPlan()
    } else if (isRightSwipe) {
      goToPreviousPlan()
    }
  }

  const goToPreviousPlan = () => {
    setCurrentPlanIndex((prevIndex) =>
      prevIndex === 0 ? allPlans.length - 1 : prevIndex - 1
    )
  }

  const goToNextPlan = () => {
    setCurrentPlanIndex((prevIndex) =>
      prevIndex === allPlans.length - 1 ? 0 : prevIndex + 1
    )
  }

  // Получаем тарифы: id 1-3 для месячных, 4-6 для годовых
  const getTariffsForPeriod = () => {
    const tariffIds = isYearly ? ['4', '5', '6'] : ['1', '2', '3']
    return tariffIds
      .filter(id => tariffs[id])
      .map(id => ({
        id,
        ...tariffs[id],
        durationClass: tariffDurationClasses[tariffs[id].duration_class],
      }))
  }

  const plans = getTariffsForPeriod()

  // Enterprise план показываем только после загрузки обычных тарифов
  const enterprisePlan = plans.length > 0 ? {
    id: 'enterprise',
    isEnterprise: true,
  } : null

  // Объединяем все планы для карусели
  const allPlans = [...plans, ...(enterprisePlan ? [enterprisePlan] : [])]

  // Определяем названия и описания для тарифов на основе ID
  const getPlanConfig = (id: string) => {
    const configs: Record<string, {
      nameKey: string
      subtitleKey: string
      limitKey: string
      planNoteKey?: string
      descriptionKey?: string
      price?: string
      period?: string
      buttonTextKey?: string
      featuresKeys: string[]
      highlighted?: boolean
    }> = {
      '1': {
        nameKey: 'pricing.start.name',
        subtitleKey: 'pricing.start.subtitle',
        limitKey: 'pricing.start.limit',
        planNoteKey: 'pricing.start.note',
        featuresKeys: ['pricing.start.features.analytics', 'pricing.start.features.reports', 'pricing.start.features.history'],
        highlighted: false,
      },
      '2': {
        nameKey: 'pricing.team.name',
        subtitleKey: 'pricing.team.subtitle',
        limitKey: 'pricing.team.limit',
        planNoteKey: 'pricing.team.note',
        featuresKeys: [
          'pricing.team.features.allStart',
          'pricing.team.features.csv',
          'pricing.team.features.support',
        ],
        highlighted: true,
      },
      '3': {
        nameKey: 'pricing.business.name',
        subtitleKey: 'pricing.business.subtitle',
        limitKey: 'pricing.business.limit',
        featuresKeys: [
          'pricing.business.features.allTeam',
          'pricing.business.features.api',
          'pricing.business.features.custom',
          'pricing.business.features.manager',
        ],
        highlighted: false,
      },
      '4': {
        nameKey: 'pricing.start.name',
        subtitleKey: 'pricing.start.subtitle',
        limitKey: 'pricing.start.limit',
        planNoteKey: 'pricing.start.note',
        featuresKeys: ['pricing.start.features.analytics', 'pricing.start.features.reports', 'pricing.start.features.history'],
        highlighted: false,
      },
      '5': {
        nameKey: 'pricing.team.name',
        subtitleKey: 'pricing.team.subtitle',
        limitKey: 'pricing.team.limit',
        planNoteKey: 'pricing.team.note',
        featuresKeys: [
          'pricing.team.features.allStart',
          'pricing.team.features.csv',
          'pricing.team.features.support',
        ],
        highlighted: true,
      },
      '6': {
        nameKey: 'pricing.business.name',
        subtitleKey: 'pricing.business.subtitle',
        limitKey: 'pricing.business.limit',
        featuresKeys: [
          'pricing.business.features.allTeam',
          'pricing.business.features.api',
          'pricing.business.features.custom',
          'pricing.business.features.manager',
        ],
        highlighted: false,
      },
      'enterprise': {
        nameKey: 'pricing.enterprise.name',
        subtitleKey: 'pricing.enterprise.subtitle',
        descriptionKey: 'pricing.enterprise.description',
        price: t('pricing.enterprise.price'),
        period: '',
        limitKey: '',
        buttonTextKey: 'pricing.enterprise.button',
        featuresKeys: [
          'pricing.enterprise.features.onprem',
          'pricing.enterprise.features.setup',
          'pricing.enterprise.features.nda',
          'pricing.enterprise.features.custom',
          'pricing.enterprise.features.support',
          'pricing.enterprise.features.sla',
        ],
        highlighted: false,
      },
    }
    return configs[id] || configs['1']
  }

  // Функция для расчёта периода отображения
  const formatPeriod = (durationSec: string) => {
    const seconds = Number(durationSec)
    if (!seconds || seconds < 3600) return ''

    const hours = Math.round(seconds / 3600)
    const days = Math.round(seconds / 86400)

    // Если меньше дня, но кратно часу — показываем часы
    if (seconds < 86400) {
      // Для русского языка: 1 час, 2-4 часа, 5+ часов
      const hourKey = hours === 1 ? 'hour' : 'hours'
      return `/${hours} ${t(`pricing.period.${hourKey}`)}`
    }

    // Если кратно 30 дням, переводим в месяцы
    if (days % 30 === 0) {
      const months = days / 30
      if (months === 12) {
        return `/${t('pricing.period.year')}`
      }
      // Для русского языка: 1 месяц, 2-4 месяца, 5+ месяцев
      const monthKey = months === 1 ? 'month' : 'months'
      return `/${months} ${t(`pricing.period.${monthKey}`)}`
    }

    return `/${days} ${t('pricing.period.days')}`
  }

  // Форматирование цены с пробелами между разрядами
  const formatPrice = (price: number) => {
    return price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
  }

  // Обработчик выбора тарифа
  const handleSelectPlan = (planId: string) => {
    // Если передан внешний обработчик (например, из профиля), используем его
    if (onSelectPlan) {
      onSelectPlan(planId)
      return
    }

    // Сохраняем выбранный тариф в sessionStorage
    sessionStorage.setItem('selectedTariff', planId)

    if (!user || !user.u_id) {
      // Пользователь не авторизован - редирект на регистрацию
      router.push('/registration')
    } else {
      // Пользователь авторизован - редирект на профиль с открытым модальным окном
      router.push('/profile?tab=subscription&changePlan=true')
    }
  }

  return (
    <section id="pricing" className="py-12 md:py-24 bg-muted/40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4 text-center">
          {t('pricing.title')}
        </h2>
        <p className="text-center text-sm text-muted-foreground mb-8">
          {t('pricing.subtitle')}
        </p>
        <div className="flex items-center justify-center gap-4 mb-12">
          <span className={`text-sm font-medium ${!isYearly ? 'text-foreground' : 'text-muted-foreground'}`}>
            {t('pricing.monthly')}
          </span>
          <button
            className="relative inline-flex h-8 w-14 items-center rounded-full bg-primary/30 cursor-pointer transition-colors hover:bg-primary/40"
            onClick={() => setIsYearly(!isYearly)}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-primary transition-transform ${
                isYearly ? 'translate-x-7' : 'translate-x-1'
              }`}
            ></span>
          </button>
          <span className={`text-sm font-medium ${isYearly ? 'text-foreground' : 'text-muted-foreground'}`}>
            {t('pricing.yearly')}
          </span>
        </div>

        {/* Desktop: grid layout */}
        <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {allPlans.map((plan) => {
            const config = getPlanConfig(plan.id)
            const isEnterprise = plan.id === 'enterprise'
            const isYearlyTariff = isYearly && !isEnterprise

            // Вычисляем цену с учётом скидки для годовых тарифов
            const basePrice = Number((plan as any).price)
            const finalPrice = isYearlyTariff ? basePrice * (1 - YEARLY_DISCOUNT) : basePrice
            const price = isEnterprise ? config.price : `${formatPrice(Math.round(finalPrice))} ${(plan as any).currency}`
            const period = isEnterprise ? config.period : formatPeriod((plan as any).durationClass?.duration_sec)

            return (
              <div
                key={plan.id}
                className={`rounded-xl border p-6 transition-all ${
                  config.highlighted
                    ? 'bg-white border-primary shadow-lg lg:scale-105 lg:z-10'
                    : 'bg-white border-border hover:border-primary/50'
                }`}
              >
                {config.highlighted && (
                  <div className="mb-4 inline-block bg-primary text-white text-xs font-semibold px-3 py-1 rounded-full">
                    {t('pricing.recommended')}
                  </div>
                )}
                <h3 className="text-xl font-semibold text-foreground mb-1">{t(config.nameKey)}</h3>
                <p className="text-sm text-muted-foreground mb-4">{t(config.subtitleKey)}</p>
                {config.descriptionKey && (
                  <p className="text-xs text-muted-foreground mb-4">{t(config.descriptionKey)}</p>
                )}
                <div className="mb-2">
                  <div className="flex flex-wrap items-baseline gap-x-1 gap-y-1">
                    <span className="text-2xl sm:text-3xl font-bold text-foreground">{price}</span>
                    {!isEnterprise && (
                      <>
                        <span className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap">{period}</span>
                        {isYearlyTariff && (
                          <span className="text-xs sm:text-sm text-green-600 font-medium whitespace-nowrap">
                            -{Math.round(YEARLY_DISCOUNT * 100)}%
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  {config.limitKey && (
                    <p className="text-xs text-muted-foreground mt-1">{t(config.limitKey)}</p>
                  )}
                </div>
                <a
                  onClick={() => handleSelectPlan(plan.id)}
                  className={`w-full mb-6 inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg transition cursor-pointer ${
                    config.highlighted
                      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                      : 'border border-border text-foreground hover:bg-muted'
                  }`}
                >
                  {config.buttonTextKey ? t(config.buttonTextKey) : t('pricing.select')}
                </a>
                {config.planNoteKey && (
                  <p className="text-xs text-muted-foreground mb-4 text-center">{t(config.planNoteKey)}</p>
                )}
                {isEnterprise && (
                  <p className="text-xs text-muted-foreground mb-4 text-center">
                    {t('pricing.enterprise.note')}
                  </p>
                )}
                <div className="space-y-3">
                  {config.featuresKeys.map((featureKey, fIndex) => (
                    <div key={fIndex} className="flex items-center gap-2">
                      <svg
                        className="w-4 h-4 text-primary shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      <span className="text-sm text-foreground">{t(featureKey)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>

        {/* Mobile: carousel layout */}
        <div className="md:hidden relative">
          <div
            className="overflow-hidden"
            onTouchStart={onPlanTouchStart}
            onTouchMove={onPlanTouchMove}
            onTouchEnd={onPlanTouchEnd}
          >
            <div
              className="flex transition-transform duration-300 ease-in-out"
              style={{ transform: `translateX(-${currentPlanIndex * 100}%)` }}
            >
              {allPlans.map((plan) => {
                const config = getPlanConfig(plan.id)
                const isEnterprise = plan.id === 'enterprise'
                const isYearlyTariff = isYearly && !isEnterprise

                const basePrice = Number((plan as any).price)
                const finalPrice = isYearlyTariff ? basePrice * (1 - YEARLY_DISCOUNT) : basePrice
                const price = isEnterprise ? config.price : `${formatPrice(Math.round(finalPrice))} ${(plan as any).currency}`
                const period = isEnterprise ? config.period : formatPeriod((plan as any).durationClass?.duration_sec)

                return (
                  <div key={plan.id} className="w-full shrink-0 px-2">
                    <div
                      className={`rounded-xl border p-6 transition-all ${
                        config.highlighted
                          ? 'bg-white border-primary shadow-lg'
                          : 'bg-white border-border hover:border-primary/50'
                      }`}
                    >
                      {config.highlighted && (
                        <div className="mb-4 inline-block bg-primary text-white text-xs font-semibold px-3 py-1 rounded-full">
                          {t('pricing.recommended')}
                        </div>
                      )}
                      <h3 className="text-xl font-semibold text-foreground mb-1">{t(config.nameKey)}</h3>
                      <p className="text-sm text-muted-foreground mb-4">{t(config.subtitleKey)}</p>
                      {config.descriptionKey && (
                        <p className="text-xs text-muted-foreground mb-4">{t(config.descriptionKey)}</p>
                      )}
                      <div className="mb-2">
                        <div className="flex flex-wrap items-baseline gap-x-1 gap-y-1">
                          <span className="text-2xl sm:text-3xl font-bold text-foreground">{price}</span>
                          {!isEnterprise && (
                            <>
                              <span className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap">{period}</span>
                              {isYearlyTariff && (
                                <span className="text-xs sm:text-sm text-green-600 font-medium whitespace-nowrap">
                                  -{Math.round(YEARLY_DISCOUNT * 100)}%
                                </span>
                              )}
                            </>
                          )}
                        </div>
                        {config.limitKey && (
                          <p className="text-xs text-muted-foreground mt-1">{t(config.limitKey)}</p>
                        )}
                      </div>
                      <a
                        onClick={() => handleSelectPlan(plan.id)}
                        className={`w-full mb-6 inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg transition cursor-pointer ${
                          config.highlighted
                            ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                            : 'border border-border text-foreground hover:bg-muted'
                        }`}
                      >
                        {config.buttonTextKey ? t(config.buttonTextKey) : t('pricing.select')}
                      </a>
                      {config.planNoteKey && (
                        <p className="text-xs text-muted-foreground mb-4 text-center">{t(config.planNoteKey)}</p>
                      )}
                      {isEnterprise && (
                        <p className="text-xs text-muted-foreground mb-4 text-center">
                          {t('pricing.enterprise.note')}
                        </p>
                      )}
                      <div className="space-y-3">
                        {config.featuresKeys.map((featureKey, fIndex) => (
                          <div key={fIndex} className="flex items-center gap-2">
                            <svg
                              className="w-4 h-4 text-primary shrink-0"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M5 13l4 4L19 7"
                              />
                            </svg>
                            <span className="text-sm text-foreground">{t(featureKey)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Navigation arrows */}
          <button
            onClick={goToPreviousPlan}
            className="absolute left-2 top-1/3 -translate-y-1/2 bg-white/80 hover:bg-white border border-border rounded-full p-2 shadow-md transition-colors z-10"
            aria-label="Previous plan"
          >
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
              className="lucide lucide-chevron-left"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            onClick={goToNextPlan}
            className="absolute right-2 top-1/3 -translate-y-1/2 bg-white/80 hover:bg-white border border-border rounded-full p-2 shadow-md transition-colors z-10"
            aria-label="Next plan"
          >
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
              className="lucide lucide-chevron-right"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>

          {/* Dots indicator */}
          <div className="flex justify-center gap-2 mt-4">
            {allPlans.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentPlanIndex(index)}
                className={`w-2 h-2 rounded-full transition-colors ${
                  index === currentPlanIndex ? 'bg-primary' : 'bg-muted-foreground/30'
                }`}
                aria-label={`Go to plan ${index + 1}`}
              />
            ))}
          </div>
        </div>
        <p className="text-center text-sm text-muted-foreground mt-12">
          {t('pricing.trial')}
        </p>
      </div>
    </section>
  )
}
