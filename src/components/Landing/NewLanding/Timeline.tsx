'use client'

import { useTranslations } from 'next-intl'

export default function Timeline() {
  const t = useTranslations('landing')

  const steps = [
    {
      number: '1',
      titleKey: 'timeline.step1.title',
      descKey: 'timeline.step1.desc',
    },
    {
      number: '2',
      titleKey: 'timeline.step2.title',
      descKey: 'timeline.step2.desc',
    },
    {
      number: '3',
      titleKey: 'timeline.step3.title',
      descKey: 'timeline.step3.desc',
    },
  ]

  return (
    <section className="py-12 md:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-12 text-center">
          {t('timeline.title')}
        </h2>
        <div className="space-y-8 max-w-2xl mx-auto">
          {steps.map((step, index) => (
            <div key={index} className="flex gap-6">
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center font-bold text-lg">
                  {step.number}
                </div>
                {index < steps.length - 1 && (
                  <div className="w-1 h-16 bg-border mt-2"></div>
                )}
              </div>
              <div className="pt-2 pb-8">
                <h3 className="font-semibold text-lg text-foreground mb-1">{t(step.titleKey)}</h3>
                <p className="text-muted-foreground">{t(step.descKey)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
