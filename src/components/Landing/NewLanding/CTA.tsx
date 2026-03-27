'use client'

import { useTranslations } from 'next-intl'

export default function CTA() {
  const t = useTranslations('landing')

  return (
    <section className="py-12 md:py-24 bg-muted/40">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-6">
          {t('cta.title')}
        </h2>
        <a
          href="/registration"
          className="inline-flex items-center justify-center px-8 py-3 text-base font-medium text-primary-foreground bg-primary hover:bg-primary/90 rounded-full transition"
        >
          {t('cta.button')}
        </a>
        <p className="text-sm text-muted-foreground mt-4">
          {t('cta.note')}
        </p>
      </div>
    </section>
  )
}
