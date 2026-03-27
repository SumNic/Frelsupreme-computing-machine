'use client'

import { useTranslations } from 'next-intl'

export default function SocialProof() {
  const t = useTranslations('landing')

  return (
    <section className="py-12 md:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto">
          <div className="bg-muted/50 border border-border rounded-xl p-8">
            <p className="text-foreground text-center text-lg leading-relaxed mb-6">
              {t('socialProof.quote')}
            </p>
            <p className="text-center text-sm text-muted-foreground">
              {t('socialProof.author')}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
