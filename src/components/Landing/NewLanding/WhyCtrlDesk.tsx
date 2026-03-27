'use client'

import { useTranslations } from 'next-intl'

export default function WhyCtrlDesk() {
  const t = useTranslations('landing')

  return (
    <section className="py-12 md:py-24 bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-8 text-center">
          {t('whyCtrldesk.title')}
        </h2>
        <div className="space-y-6 text-foreground">
          <p>{t('whyCtrldesk.p1')}</p>
          <p>{t('whyCtrldesk.p2')}</p>
          <p>{t('whyCtrldesk.p3')}</p>
        </div>
      </div>
    </section>
  )
}
