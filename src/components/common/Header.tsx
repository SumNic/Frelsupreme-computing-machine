'use client'
import { useTranslations } from 'next-intl'
import styles from './Header.module.css'
import Link from 'next/link'
import Image from 'next/image'
import { ReactNode } from 'react'
import { Logo } from '@/components/common/Logo'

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
  logoLink = '/',
  headerActionsClassName = '',
  headerActionsStyle = {},
}: HeaderProps) => {

  return (
    <header className={styles.CommonHeader}>
      <div className={`${styles.container} ${styles.headerContent}`}>
        <div className={styles.logoSection}>
          {leftContent && <div className={styles.leftContent}>{leftContent}</div>}

          {/* Logo */}
                    <Logo href={logoLink} className="flex items-center" />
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
