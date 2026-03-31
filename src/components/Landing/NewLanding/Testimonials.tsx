'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'

export default function Testimonials() {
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
      prevIndex === 0 ? testimonials.length - 1 : prevIndex - 1
    )
  }

  const goToNext = () => {
    setCurrentIndex((prevIndex) =>
      prevIndex === testimonials.length - 1 ? 0 : prevIndex + 1
    )
  }

  const testimonials = [
    {
      nameKey: 'testimonials.user1.name',
      positionKey: 'testimonials.user1.position',
      companyKey: 'testimonials.user1.company',
      textKey: 'testimonials.user1.text',
      photo: '/images/photo1.png',
    },
    {
      nameKey: 'testimonials.user2.name',
      positionKey: 'testimonials.user2.position',
      companyKey: 'testimonials.user2.company',
      textKey: 'testimonials.user2.text',
      photo: '/images/photo2.png',
    },
    {
      nameKey: 'testimonials.user3.name',
      positionKey: 'testimonials.user3.position',
      companyKey: 'testimonials.user3.company',
      textKey: 'testimonials.user3.text',
      photo: '/images/photo3.png',
    },
  ]

  return (
    <section className="py-12 md:py-24 bg-muted/40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-12 text-center">
          {t('testimonials.title')}
        </h2>

        {/* Desktop: grid layout */}
        <div className="hidden md:grid md:grid-cols-3 gap-8">
          {testimonials.map((testimonial, index) => (
            <div
              key={index}
              className="bg-white border border-border rounded-lg p-6"
            >
              <div className="flex gap-4 mb-4">
                <Image
                  src={testimonial.photo}
                  alt={t(testimonial.nameKey)}
                  width={48}
                  height={48}
                  className="w-12 h-12 rounded-full shrink-0 object-cover"
                />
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

        {/* Mobile: carousel layout */}
        <div className="md:hidden relative">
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
              {testimonials.map((testimonial, index) => (
                <div
                  key={index}
                  className="w-full shrink-0 px-2"
                >
                  <div className="bg-white border border-border rounded-lg p-6">
                    <div className="flex gap-4 mb-4">
                      <Image
                        src={testimonial.photo}
                        alt={t(testimonial.nameKey)}
                        width={48}
                        height={48}
                        className="w-12 h-12 rounded-full shrink-0 object-cover"
                      />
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
                </div>
              ))}
            </div>
          </div>

          {/* Navigation arrows */}
          <button
            onClick={goToPrevious}
            className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white border border-border rounded-full p-2 shadow-md transition-colors z-10"
            aria-label="Previous testimonial"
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
            aria-label="Next testimonial"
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
            {testimonials.map((_, index) => (
              <button
                key={index}
                onClick={() => setCurrentIndex(index)}
                className={`w-2 h-2 rounded-full transition-colors ${
                  index === currentIndex ? 'bg-primary' : 'bg-muted-foreground/30'
                }`}
                aria-label={`Go to testimonial ${index + 1}`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
