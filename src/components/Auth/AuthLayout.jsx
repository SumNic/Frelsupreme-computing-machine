import styles from './AuthLayout.module.css'
import Link from 'next/link'
import Image from 'next/image'
import { inter, poppins } from '@/app/fonts'

export default function AuthLayout({ logo, title, subtitle, children }) {
  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <Link href="/" className={styles.authLogo}>
            <picture>
              <Image
                src="/ctrldesk-logo-mobile.jpg"
                alt="CtrlDesk — управление продуктивностью"
                width={152}
                height={80}
                priority
                className={styles.logoImage}
              />
            </picture>
            <div className={styles.logoTextWrapper}>
              <h1 className={`${poppins.className} ${styles.logoText}`}>
                <span className={styles.ctrl}>Ctrl</span>
                <span className={styles.desk}>Desk</span>
              </h1>
              <div className={styles.subtitleColumn}>
                <p className={`${inter.className} ${styles.logoSubtitle}`}>УПРАВЛЕНИЕ</p>
                <p className={`${inter.className} ${styles.logoSubtitle}`}>ПРОДУКТИВНОСТЬЮ</p>
              </div>
            </div>
          </Link>
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.subtitle}>{subtitle}</p>
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    </div>
  )
}
