'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export default function Hero() {
  const t = useTranslations('landing')

  return (
    <section className="bg-linear-to-b from-white to-muted py-12 md:py-24">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-2 gap-8 md:gap-12 items-center">
          <div className="space-y-6">
            <h1 className="text-4xl md:text-5xl font-bold text-foreground leading-tight">
              {t('hero.title')}
            </h1>
            <p className="text-lg text-muted-foreground">
              {t('hero.subtitle')}
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <Button asChild size="lg" className="rounded-full">
                <Link href="/registration">
                  {t('hero.cta.primary')}
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="rounded-full">
                <Link href="#demo">
                  {t('hero.cta.secondary')}
                </Link>
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t('hero.note')}
            </p>
          </div>
          <div className="bg-white border border-border rounded-xl p-6 shadow-sm">
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <div className="text-sm font-semibold text-foreground">{t('hero.demo.team')}</div>
                <div className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded">{t('hero.demo.realtime')}</div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">{t('hero.demo.person1.name')}</span>
                  <span className="font-medium text-foreground">38{t('hero.demo.hours')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full w-4/5 bg-primary rounded-full"></div>
                  </div>
                  <span className="text-xs text-muted-foreground">{t('hero.demo.person1.project')}</span>
                </div>

                <div className="flex items-center justify-between text-sm pt-2">
                  <span className="text-muted-foreground">{t('hero.demo.person2.name')}</span>
                  <span className="font-medium text-foreground">35{t('hero.demo.hours')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full w-3/4 bg-primary rounded-full"></div>
                  </div>
                  <span className="text-xs text-muted-foreground">{t('hero.demo.person2.project')}</span>
                </div>

                <div className="flex items-center justify-between text-sm pt-2">
                  <span className="text-muted-foreground">{t('hero.demo.person3.name')}</span>
                  <span className="font-medium text-foreground">40{t('hero.demo.hours')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full w-full bg-primary rounded-full"></div>
                  </div>
                  <span className="text-xs text-muted-foreground">{t('hero.demo.person3.project')}</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
                <div className="text-center">
                  <div className="text-xl font-bold text-foreground">113{t('hero.demo.hours')}</div>
                  <div className="text-xs text-muted-foreground">{t('hero.demo.stats.total')}</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-foreground">3</div>
                  <div className="text-xs text-muted-foreground">{t('hero.demo.stats.projects')}</div>
                </div>
                <div className="text-center">
                  <div className="text-xl font-bold text-foreground">97%</div>
                  <div className="text-xs text-muted-foreground">{t('hero.demo.stats.billable')}</div>
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-4 text-center">
              {t('hero.demo.note')}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
