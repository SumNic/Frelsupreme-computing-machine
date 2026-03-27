'use client'

import { useTranslations } from 'next-intl'

export default function Testimonials() {
  const t = useTranslations('landing')

  const testimonials = [
    {
      nameKey: 'testimonials.ivan.name',
      positionKey: 'testimonials.ivan.position',
      companyKey: 'testimonials.ivan.company',
      textKey: 'testimonials.ivan.text',
    },
    {
      nameKey: 'testimonials.maria.name',
      positionKey: 'testimonials.maria.position',
      companyKey: 'testimonials.maria.company',
      textKey: 'testimonials.maria.text',
    },
    {
      nameKey: 'testimonials.sergey.name',
      positionKey: 'testimonials.sergey.position',
      companyKey: 'testimonials.sergey.company',
      textKey: 'testimonials.sergey.text',
    },
  ]

  return (
    <section className="py-12 md:py-24 bg-muted/40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-12 text-center">
          {t('testimonials.title')}
        </h2>
        <div className="grid md:grid-cols-3 gap-8">
          {testimonials.map((testimonial, index) => (
            <div
              key={index}
              className="bg-white border border-border rounded-lg p-6"
            >
              <div className="flex gap-4 mb-4">
                <div className="w-12 h-12 bg-muted rounded-full flex-shrink-0"></div>
                <div>
                  <p className="font-semibold text-foreground">{t(testimonial.nameKey)}</p>
                  <p className="text-xs text-muted-foreground">{t(testimonial.positionKey)}</p>
                  <p className="text-xs text-muted-foreground">{t(testimonial.companyKey)}</p>
                </div>
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                {t(testimonial.textKey)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
