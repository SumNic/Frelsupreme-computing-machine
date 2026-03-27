'use client'
import { useTranslations } from 'next-intl'
import styles from './Header.module.css'
import Link from 'next/link'
import Image from 'next/image'
import { ReactNode } from 'react'

interface HeaderProps {
  children: ReactNode
  leftContent?: any
  logoLink?: any
  headerActionsClassName?: any
  headerActionsStyle?: any
}
const Header = ({
  children,
  leftContent = null,
  logoLink = null,
  headerActionsClassName = '',
  headerActionsStyle = {},
}: HeaderProps) => {
  const t = useTranslations('landing')

  const logo = (
    <picture>
      <source media="(max-width: 768px)" srcSet="/ctrldesk-logo-mobile.jpg" />
      <Image
        src="/ctrldesk-logo-desktop.jpg"
        alt={t('header.logo')}
        width={276}
        height={40}
        priority
        className={styles.logoImage}
      />
    </picture>
  )

  return (
    <header className={styles.CommonHeader}>
      <div className={`${styles.container} ${styles.headerContent}`}>
        <div className={styles.logoSection}>
          {leftContent && <div className={styles.leftContent}>{leftContent}</div>}

          {logoLink ? (
            <Link href={logoLink} className={styles.logoLink}>
              {logo}
            </Link>
          ) : (
            <div className={styles.logoWrapper}>{logo}</div>
          )}
        </div>

        {/* headerActions: allow external className / style through props */}
        <div className={`${styles.headerActions} ${headerActionsClassName}`} style={headerActionsStyle}>
          {children}
        </div>
      </div>
    </header>
  )
}

export default Header
