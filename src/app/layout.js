// src/app/layout.js
import { GeistSans } from 'geist/font/sans'
import { poppins, inter } from './fonts'
import { NextIntlClientProvider } from 'next-intl'
import { headers } from 'next/headers'
import { Alert } from '@/components/common/Alert'
import { AuthWrapper } from '../components/Auth/AuthWrapper'
import { Toaster } from "@/components/ui/toaster";
import { ToastProvider } from "@/components/ui/toast";

import './globals.css'

export const metadata = {
  title: 'CtrlDesk — Мониторинг рабочего времени для команд',
  description: 'Автоматический учет активности за ПК, прозрачные отчеты по проектам и контроль оплачиваемых часов. Запуск за несколько минут.',
}

export default async function RootLayout({ children }) {
  const headersList = await headers()
  const locale = headersList.get('x-next-intl-locale') || 'ru'

  let messages

  try {
    messages = (await import(`@/messages/${locale}.json`)).default
  } catch (error) {
    console.error(`Failed to load messages for locale "${locale}"`, error)
    messages = (await import('@/messages/ru.json')).default
  }

  return (
    <html lang={locale} className={`${GeistSans.variable} ${poppins.variable} ${inter.variable}`}>
      <body className={GeistSans.className}>
        <ToastProvider>
        <AuthWrapper>
          <NextIntlClientProvider locale={locale} messages={messages}>
            {children}
          </NextIntlClientProvider>
          <Alert />
          <Toaster />
        </AuthWrapper>
        </ToastProvider>
      </body>
    </html>
  )
}
