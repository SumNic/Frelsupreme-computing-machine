'use client'

import { useTranslations } from 'next-intl'

export default function Features() {
  const t = useTranslations('landing')

  const featureGroups = [
    {
      titleKey: 'features.tracking.title',
      featuresKeys: ['features.tracking.hourly', 'features.tracking.reports', 'features.tracking.projects'],
    },
    {
      titleKey: 'features.analytics.title',
      featuresKeys: ['features.analytics.days', 'features.analytics.apps', 'features.analytics.categories'],
    },
    {
      titleKey: 'features.management.title',
      featuresKeys: ['features.management.history', 'features.management.export', 'features.management.api'],
    },
  ]

  return (
    <section className="py-12 md:py-24 bg-muted/40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-12 text-center">
          {t('features.title')}
        </h2>
        <div className="grid md:grid-cols-3 gap-8">
          {featureGroups.map((group, index) => (
            <div key={index} className="space-y-4">
              <h3 className="text-xl font-semibold text-foreground">{t(group.titleKey)}</h3>
              <div className="space-y-3">
                {group.featuresKeys.map((featureKey, fIndex) => (
                  <div
                    key={fIndex}
                    className="p-3 bg-white rounded-lg border border-border"
                  >
                    <p className="text-sm text-foreground">{t(featureKey)}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
