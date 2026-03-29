'use client'

import { useTranslations } from 'next-intl'
import { useState } from 'react'
import TermsModal from './TermsModal'
import PrivacyModal from './PrivacyModal'
import AboutModal from './AboutModal'

interface FooterProps {
  onDemoRequest?: () => void
}

export default function Footer({ onDemoRequest }: FooterProps) {
  const t = useTranslations('landing')
  const [isTermsOpen, setIsTermsOpen] = useState(false)
  const [isPrivacyOpen, setIsPrivacyOpen] = useState(false)
  const [isAboutOpen, setIsAboutOpen] = useState(false)

  const scrollToPricing = () => {
    const pricingSection = document.getElementById('pricing')
    if (pricingSection) {
      pricingSection.scrollIntoView({ behavior: 'smooth' })
    }
  }

  return (
    <>
      <footer className="bg-foreground text-white py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="text-xl font-bold mb-4">{t('Footer.brand.title')}</div>
              <p className="text-gray-400 text-sm">
                {t('Footer.brand.description')}
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-4">{t('Footer.product.title')}</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li>
                  <button
                    onClick={scrollToPricing}
                    className="hover:text-white transition bg-none border-none text-gray-400 text-sm cursor-pointer p-0"
                  >
                    {t('Footer.product.pricing')}
                  </button>
                </li>
                <li>
                  <button
                    onClick={onDemoRequest}
                    className="hover:text-white transition bg-none border-none text-gray-400 text-sm cursor-pointer p-0"
                  >
                    {t('Footer.product.demo')}
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">{t('Footer.company.title')}</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li className="text-left">
                  <button
                    onClick={() => setIsAboutOpen(true)}
                    className="hover:text-white transition bg-none border-none text-gray-400 text-sm cursor-pointer p-0 text-left"
                  >
                    {t('Footer.company.about')}
                  </button>
                </li>
                <li className="text-left">
                  <button
                    onClick={() => setIsTermsOpen(true)}
                    className="hover:text-white transition bg-none border-none text-gray-400 text-sm cursor-pointer p-0 text-left"
                  >
                    {t('Footer.company.terms')}
                  </button>
                </li>
                <li className="text-left">
                  <button
                    onClick={() => setIsPrivacyOpen(true)}
                    className="hover:text-white transition bg-none border-none text-gray-400 text-sm cursor-pointer p-0 text-left"
                  >
                    {t('Footer.company.privacy')}
                  </button>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-4">{t('Footer.contacts.title')}</h4>
              <ul className="space-y-2 text-gray-400 text-sm">
                <li>
                  <a
                    href="tel:88005058308"
                    className="hover:text-white transition"
                  >
                    8-800-505-83-08
                  </a>
                </li>
                <li>
                  <a
                    href="mailto:info@ctrldesk.ru"
                    className="hover:text-white transition"
                  >
                    info@ctrldesk.ru
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-gray-700 pt-8 flex flex-col items-center gap-4">
            <p className="text-gray-400 text-sm text-center">
              {t('Footer.copyright')}
            </p>
            <div className="text-gray-400 text-xs space-y-2 text-center">
              <p>
                {t('Footer.legal.inn')} | {t('Footer.legal.ogrn')}
              </p>
              <p>{t('Footer.legal.contract')}</p>
            </div>
            <p className="text-gray-400 text-xs pt-4">
              &copy; {new Date().getFullYear()} CtrlDesk. {t('Footer.rights')}
            </p>
          </div>
        </div>
      </footer>
      {isAboutOpen && <AboutModal onClose={() => setIsAboutOpen(false)} />}
      {isTermsOpen && <TermsModal onClose={() => setIsTermsOpen(false)} />}
      {isPrivacyOpen && <PrivacyModal onClose={() => setIsPrivacyOpen(false)} />}
    </>
  )
}
