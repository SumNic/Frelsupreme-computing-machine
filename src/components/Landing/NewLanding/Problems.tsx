'use client'

import { useTranslations } from 'next-intl'

export default function Problems() {
  const t = useTranslations('landing')

  const problems = [
    'problems.noData',
    'problems.manualCheck',
    'problems.noTracking',
    'problems.noControl',
    'problems.freelanceControl',
  ]

  return (
    <section className="py-12 md:py-24 bg-muted/40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-12 text-center">
          {t('problems.title')}
        </h2>
        <div className="space-y-4 max-w-2xl mx-auto">
          {problems.map((problemKey, index) => (
            <div
              key={index}
              className="flex items-center gap-4 p-4 bg-white rounded-lg border border-border"
            >
              <svg
                className="w-6 h-6 text-primary flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span className="text-foreground">{t(problemKey)}</span>
            </div>
          ))}
        </div>
        <p className="text-center text-foreground mt-12 pt-8 border-t border-border max-w-2xl mx-auto">
          {t('problems.conclusion')}
        </p>
      </div>
    </section>
  )
}
