'use client'

import { useTranslations } from 'next-intl'

const screenshots = [
  {
    titleKey: 'screenshots.teamReport.title',
    descKey: 'screenshots.teamReport.desc',
  },
  {
    titleKey: 'screenshots.projects.title',
    descKey: 'screenshots.projects.desc',
  },
  {
    titleKey: 'screenshots.activity.title',
    descKey: 'screenshots.activity.desc',
  },
  {
    titleKey: 'screenshots.distribution.title',
    descKey: 'screenshots.distribution.desc',
  },
]

export default function Screenshots() {
  const t = useTranslations('landing')

  return (
    <section className="py-12 md:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-12 text-center">
          {t('screenshots.title')}
        </h2>
        <div className="grid md:grid-cols-2 gap-8">
          {screenshots.map((screenshot, index) => (
            <div key={index} className="space-y-4">
              <div className="bg-muted/60 border border-border rounded-lg h-48 flex items-center justify-center">
                <p className="text-sm text-muted-foreground">{t('screenshots.placeholder')}</p>
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-2">{t(screenshot.titleKey)}</h3>
                <p className="text-sm text-muted-foreground">{t(screenshot.descKey)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
