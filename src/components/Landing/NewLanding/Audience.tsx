'use client'

import { useTranslations } from 'next-intl'

const audiences = [
  {
    titleKey: 'audience.smb.title',
    descKey: 'audience.smb.desc',
  },
  {
    titleKey: 'audience.outsource.title',
    descKey: 'audience.outsource.desc',
  },
  {
    titleKey: 'audience.digital.title',
    descKey: 'audience.digital.desc',
  },
  {
    titleKey: 'audience.remote.title',
    descKey: 'audience.remote.desc',
  },
]

export default function Audience() {
  const t = useTranslations('landing')

  return (
    <section className="py-12 md:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-12 text-center">
          {t('audience.title')}
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          {audiences.map((item, index) => (
            <div
              key={index}
              className="p-6 rounded-lg border border-border bg-white hover:bg-muted/50 transition-colors"
            >
              <h3 className="font-semibold text-foreground mb-2">{t(item.titleKey)}</h3>
              <p className="text-sm text-muted-foreground">{t(item.descKey)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
