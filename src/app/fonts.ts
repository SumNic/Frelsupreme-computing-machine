// app/fonts.ts
import { Poppins, Inter } from 'next/font/google'

export const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-poppins',
})

export const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-inter',
})
