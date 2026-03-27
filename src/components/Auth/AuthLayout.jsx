import styles from './AuthLayout.module.css'
import Link from 'next/link'
import Image from 'next/image'

export default function AuthLayout({ logo, title, subtitle, children }) {
  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <Link href="/" className={styles.authLogo}>
            <Image
              src="/ctrldesk-logo-desktop.jpg"
              alt="CtrlDesk"
              width={276}
              height={40}
              priority
              className={styles.logoImage}
            />
          </Link>
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.subtitle}>{subtitle}</p>
        </div>
        <div className={styles.content}>{children}</div>
      </div>
    </div>
  )
}
