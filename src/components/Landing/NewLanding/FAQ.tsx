'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

export default function FAQ() {
  const t = useTranslations('landing')
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  const faqs = [
    {
      questionKey: 'faq.q1.question',
      answerKey: 'faq.q1.answer',
    },
    {
      questionKey: 'faq.q2.question',
      answerKey: 'faq.q2.answer',
    },
    {
      questionKey: 'faq.q3.question',
      answerKey: 'faq.q3.answer',
    },
    {
      questionKey: 'faq.q4.question',
      answerKey: 'faq.q4.answer',
    },
    {
      questionKey: 'faq.q5.question',
      answerKey: 'faq.q5.answer',
    },
    {
      questionKey: 'faq.q6.question',
      answerKey: 'faq.q6.answer',
    },
    {
      questionKey: 'faq.q7.question',
      answerKey: 'faq.q7.answer',
    },
    {
      questionKey: 'faq.q8.question',
      answerKey: 'faq.q8.answer',
    },
    {
      questionKey: 'faq.q9.question',
      answerKey: 'faq.q9.answer',
    },
  ]

  return (
    <section className="py-12 md:py-24 bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-12 text-center">
          {t('faq.title')}
        </h2>
        <div className="space-y-2">
          {faqs.map((faq, index) => (
            <div
              key={index}
              className="border border-border rounded-lg overflow-hidden"
            >
              <button
                className="w-full flex items-center justify-between p-4 text-left font-medium text-foreground hover:bg-muted transition"
                onClick={() => setOpenIndex(openIndex === index ? null : index)}
              >
                {t(faq.questionKey)}
                <svg
                  className={`w-5 h-5 text-muted-foreground transition-transform ${
                    openIndex === index ? 'rotate-180' : ''
                  }`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 9l-7 7-7-7"
                  />
                </svg>
              </button>
              {openIndex === index && (
                <div className="px-4 pb-4 text-muted-foreground text-sm">
                  {t(faq.answerKey)}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
