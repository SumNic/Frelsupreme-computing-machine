'use client'

import { useTranslations } from 'next-intl'

export default function Differentiation() {
  const t = useTranslations('landing')

  const differentiators = [
    {
      titleKey: 'differentiation.noHidden.title',
      descKey: 'differentiation.noHidden.desc',
    },
    {
      titleKey: 'differentiation.fast.title',
      descKey: 'differentiation.fast.desc',
    },
  ]

  return (
    <section className="py-12 md:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-12 text-center">
          {t('differentiation.title')}
        </h2>
        <div className="grid md:grid-cols-2 gap-6 max-w-2xl mx-auto">
          {differentiators.map((item, index) => (
            <div
              key={index}
              className="p-6 rounded-lg border border-border bg-white hover:border-primary/50 transition-colors"
            >
              <h3 className="text-lg font-semibold text-foreground mb-3">{t(item.titleKey)}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{t(item.descKey)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
