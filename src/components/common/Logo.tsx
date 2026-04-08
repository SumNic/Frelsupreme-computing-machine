'use client'

import Link from 'next/link'
import Image from 'next/image'
import { inter, poppins } from '@/app/fonts'
import styles from './UnifiedHeader.module.css'

type LogoProps = {
  href?: string
  className?: string
}

export function Logo({ href = '/', className }: LogoProps) {
  return (
    <Link href={href} className={className ?? 'flex items-center'}>
      <picture>
        <Image
          src="/ctrldesk-logo-mobile.jpg"
          alt="CtrlDesk — программа мониторинга рабочего времени"
          width={152}
          height={80}
          priority
          className="h-12 w-auto sm:h-14"
        />
      </picture>
      <div className={styles.logoTextWrapper}>
        <h1 className={`${poppins.className} ${styles.logo}`}>
          <span className={styles.ctrl}>Ctrl</span>
          <span className={styles.desk}>Desk</span>
        </h1>

        <p className={`${inter.className} ${styles.subtitle}`}>УЧЕТ РАБОЧЕГО ВРЕМЕНИ</p>
      </div>
    </Link>
  )
}
