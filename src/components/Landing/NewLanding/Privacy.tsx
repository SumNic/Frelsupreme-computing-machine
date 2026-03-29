'use client'

import { useTranslations } from 'next-intl'

export default function Privacy() {
  const t = useTranslations('landing')

  const privacyPoints = [
    'privacySection.noScreenshots',
    'privacySection.noFiles',
    'privacySection.onlyActivity',
    'privacySection.ownership',
    'privacySection.https',
    'privacySection.roles',
  ]

  return (
    <section className="py-12 md:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-8 md:p-12">
          <div className="flex gap-4 items-start mb-6">
            <svg
              className="w-8 h-8 text-primary shrink-0 mt-1"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
              />
            </svg>
            <h2 className="text-3xl md:text-4xl font-bold text-foreground">
              {t('privacySection.title')}
            </h2>
          </div>
          <div className="grid md:grid-cols-2 gap-6">
            {privacyPoints.map((pointKey, index) => (
              <div key={index} className="flex gap-3">
                <div className="w-2 h-2 rounded-full bg-primary mt-2 shrink-0"></div>
                <p className="text-foreground">{t(pointKey)}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-center text-sm text-muted-foreground mt-8 pt-8 border-t border-blue-200">
          {t('privacySection.conclusion')}
        </p>
      </div>
    </section>
  )
}
