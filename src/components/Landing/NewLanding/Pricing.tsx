'use client'

import { useTranslations } from 'next-intl'

export default function Pricing() {
  const t = useTranslations('landing')

  const plans = [
    {
      nameKey: 'pricing.start.name',
      subtitleKey: 'pricing.start.subtitle',
      price: '2 990 ₽',
      period: t('pricing.period.month'),
      limitKey: 'pricing.start.limit',
      planNoteKey: 'pricing.start.note',
      featuresKeys: ['pricing.start.features.analytics', 'pricing.start.features.reports', 'pricing.start.features.history'],
      highlighted: false,
    },
    {
      nameKey: 'pricing.team.name',
      subtitleKey: 'pricing.team.subtitle',
      price: '4 990 ₽',
      period: t('pricing.period.month'),
      limitKey: 'pricing.team.limit',
      planNoteKey: 'pricing.team.note',
      featuresKeys: [
        'pricing.team.features.allStart',
        'pricing.team.features.projects',
        'pricing.team.features.csv',
        'pricing.team.features.support',
      ],
      highlighted: true,
    },
    {
      nameKey: 'pricing.business.name',
      subtitleKey: 'pricing.business.subtitle',
      price: '9 990 ₽',
      period: t('pricing.period.month'),
      limitKey: 'pricing.business.limit',
      featuresKeys: [
        'pricing.business.features.allTeam',
        'pricing.business.features.api',
        'pricing.business.features.custom',
        'pricing.business.features.manager',
      ],
      highlighted: false,
    },
    {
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
  ]

  return (
    <section className="py-12 md:py-24 bg-muted/40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4 text-center">
          {t('pricing.title')}
        </h2>
        <p className="text-center text-sm text-muted-foreground mb-8">
          {t('pricing.subtitle')}
        </p>
        <div className="flex items-center justify-center gap-4 mb-12">
          <span className="text-sm font-medium text-foreground">{t('pricing.monthly')}</span>
          <button className="relative inline-flex h-8 w-14 items-center rounded-full bg-primary/30">
            <span className="inline-block h-6 w-6 transform rounded-full bg-primary transition"></span>
          </button>
          <span className="text-sm text-muted-foreground">{t('pricing.yearly')}</span>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {plans.map((plan, index) => (
            <div
              key={index}
              className={`rounded-xl border p-6 transition-all ${
                plan.highlighted
                  ? 'bg-white border-primary shadow-lg md:scale-105 md:z-10'
                  : 'bg-white border-border hover:border-primary/50'
              }`}
            >
              {plan.highlighted && (
                <div className="mb-4 inline-block bg-primary text-white text-xs font-semibold px-3 py-1 rounded-full">
                  {t('pricing.recommended')}
                </div>
              )}
              <h3 className="text-xl font-semibold text-foreground mb-1">{t(plan.nameKey)}</h3>
              <p className="text-sm text-muted-foreground mb-4">{t(plan.subtitleKey)}</p>
              {plan.descriptionKey && (
                <p className="text-xs text-muted-foreground mb-4">{t(plan.descriptionKey)}</p>
              )}
              <div className="mb-2">
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-foreground">{plan.price}</span>
                  <span className="text-sm text-muted-foreground">{plan.period}</span>
                </div>
                {plan.limitKey && (
                  <p className="text-xs text-muted-foreground mt-1">{t(plan.limitKey)}</p>
                )}
              </div>
              <a
                href="/registration"
                className={`w-full mb-6 inline-flex items-center justify-center px-4 py-2 text-sm font-medium rounded-lg transition ${
                  plan.highlighted
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                    : 'border border-border text-foreground hover:bg-muted'
                }`}
              >
                {plan.buttonTextKey ? t(plan.buttonTextKey) : t('pricing.select')}
              </a>
              {plan.planNoteKey && (
                <p className="text-xs text-muted-foreground mb-4 text-center">{t(plan.planNoteKey)}</p>
              )}
              {plan.nameKey === 'pricing.enterprise.name' && (
                <p className="text-xs text-muted-foreground mb-4 text-center">
                  {t('pricing.enterprise.note')}
                </p>
              )}
              <div className="space-y-3">
                {plan.featuresKeys.map((featureKey, fIndex) => (
                  <div key={fIndex} className="flex items-center gap-2">
                    <svg
                      className="w-4 h-4 text-primary flex-shrink-0"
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
          ))}
        </div>
        <p className="text-center text-sm text-muted-foreground mt-12">
          {t('pricing.trial')}
        </p>
      </div>
    </section>
  )
}
