'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'

export default function Footer() {
  const t = useTranslations('landing')

  return (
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
                <Link href="#features" className="hover:text-white transition">
                  {t('Footer.product.features')}
                </Link>
              </li>
              <li>
                <Link href="#pricing" className="hover:text-white transition">
                  {t('Footer.product.pricing')}
                </Link>
              </li>
              <li>
                <Link href="#demo" className="hover:text-white transition">
                  {t('Footer.product.demo')}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-4">{t('Footer.company.title')}</h4>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li>
                <Link href="#about" className="hover:text-white transition">
                  {t('Footer.company.about')}
                </Link>
              </li>
              <li>
                <Link href="#blog" className="hover:text-white transition">
                  {t('Footer.company.blog')}
                </Link>
              </li>
              <li>
                <Link href="#contacts" className="hover:text-white transition">
                  {t('Footer.company.contacts')}
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-4">{t('Footer.contacts.title')}</h4>
            <ul className="space-y-2 text-gray-400 text-sm">
              <li>
                <a
                  href={`mailto:${t('Footer.contacts.email')}`}
                  className="hover:text-white transition"
                >
                  {t('Footer.contacts.email')}
                </a>
              </li>
              <li>
                <Link href="#terms" className="hover:text-white transition">
                  {t('Footer.contacts.terms')}
                </Link>
              </li>
              <li>
                <Link href="#privacy" className="hover:text-white transition">
                  {t('Footer.contacts.privacy')}
                </Link>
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
          <div className="flex flex-col md:flex-row justify-center items-center gap-6 w-full pt-4">
            <p className="text-gray-400 text-xs">
              &copy; {new Date().getFullYear()} CtrlDesk. {t('Footer.rights')}
            </p>
            <div className="flex gap-6">
              <a href="#twitter" className="text-gray-400 hover:text-white transition">
                {t('Footer.social.twitter')}
              </a>
              <a href="#linkedin" className="text-gray-400 hover:text-white transition">
                {t('Footer.social.linkedin')}
              </a>
              <a href="#github" className="text-gray-400 hover:text-white transition">
                {t('Footer.social.github')}
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
