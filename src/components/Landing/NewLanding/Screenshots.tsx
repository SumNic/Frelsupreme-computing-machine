'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

const screenshots = [
  {
    titleKey: 'screenshots.teamReport.title',
    descKey: 'screenshots.teamReport.desc',
    image: '/images/screenshot1.png',
  },
  {
    titleKey: 'screenshots.activity.title',
    descKey: 'screenshots.activity.desc',
    image: '/images/screenshot2.png',
  },
  {
    titleKey: 'screenshots.appsWebsitesList.title',
    descKey: 'screenshots.appsWebsitesList.desc',
    image: '/images/screenshot3.png',
  },
  {
    titleKey: 'screenshots.activityTimeline.title',
    descKey: 'screenshots.activityTimeline.desc',
    image: '/images/screenshot4.png',
  },
]

export default function Screenshots() {
  const t = useTranslations('landing')
  const [currentIndex, setCurrentIndex] = useState(0)
  const [touchStart, setTouchStart] = useState<number | null>(null)
  const [touchEnd, setTouchEnd] = useState<number | null>(null)

  const minSwipeDistance = 50

  const onTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null)
    setTouchStart(e.targetTouches[0].clientX)
  }

  const onTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX)
  }

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return

    const distance = touchStart - touchEnd
    const isLeftSwipe = distance > minSwipeDistance
    const isRightSwipe = distance < -minSwipeDistance

    if (isLeftSwipe) {
      goToNext()
    } else if (isRightSwipe) {
      goToPrevious()
    }
  }

  const goToPrevious = () => {
    setCurrentIndex((prevIndex) =>
      prevIndex === 0 ? screenshots.length - 1 : prevIndex - 1
    )
  }

  const goToNext = () => {
    setCurrentIndex((prevIndex) =>
      prevIndex === screenshots.length - 1 ? 0 : prevIndex + 1
    )
  }

  return (
    <section className="py-12 md:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-12 text-center">
          {t('screenshots.title')}
        </h2>

        {/* Desktop: grid layout (only on lg screens and up) */}
        <div className="hidden lg:grid lg:grid-cols-2 gap-8">
          {screenshots.map((screenshot, index) => (
            <div key={index} className="space-y-4">
              <div className="bg-muted/60 border border-border rounded-lg overflow-hidden">
                <Image
                  src={screenshot.image}
                  alt={t(screenshot.titleKey)}
                  width={600}
                  height={400}
                  className="w-full h-auto"
                />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground mb-2">{t(screenshot.titleKey)}</h3>
                <p className="text-sm text-muted-foreground">{t(screenshot.descKey)}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Tablet and mobile: carousel layout */}
        <div className="lg:hidden relative">
          <div
            className="overflow-hidden"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
          >
            <div
              className="flex transition-transform duration-300 ease-in-out"
              style={{ transform: `translateX(-${currentIndex * 100}%)` }}
            >
              {screenshots.map((screenshot, index) => (
                <div
                  key={index}
                  className="w-full shrink-0 space-y-4 px-2"
                >
                  <div className="bg-muted/60 border border-border rounded-lg overflow-hidden">
                    <Image
                      src={screenshot.image}
                      alt={t(screenshot.titleKey)}
                      width={600}
                      height={400}
                      className="w-full h-auto"
                    />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">{t(screenshot.titleKey)}</h3>
                    <p className="text-sm text-muted-foreground">{t(screenshot.descKey)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Navigation arrows */}
          <button
            onClick={goToPrevious}
            className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white border border-border rounded-full p-2 shadow-md transition-colors z-10"
            aria-label="Previous screenshot"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="lucide lucide-chevron-left"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            onClick={goToNext}
            className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white border border-border rounded-full p-2 shadow-md transition-colors z-10"
            aria-label="Next screenshot"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="lucide lucide-chevron-right"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>

          {/* Dots indicator */}
          <div className="flex justify-center gap-2 mt-4">
            {screenshots.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`w-2 h-2 rounded-full transition-colors ${
                  index === currentIndex ? 'bg-primary' : 'bg-muted-foreground/30'
                }`}
                aria-label={`Go to screenshot ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
