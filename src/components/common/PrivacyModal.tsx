'use client'

import styles from './InfoModal.module.css'
import { useTranslations } from 'next-intl'

interface InfoModalProps {
  onClose: () => void
}

export default function PrivacyModal({ onClose }: InfoModalProps) {
  const t = useTranslations('landing.privacy')

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <div className={styles.header}>
          <h3>{t('title')}</h3>
          <button className={styles.closeBtn} onClick={onClose}>
            ×
          </button>
        </div>
        <div className={styles.content}>
          <section>
            <h4>{t('sections.general.title')}</h4>
            <p>{t('sections.general.text')}</p>
          </section>

          <section>
            <h4>{t('sections.dataCollection.title')}</h4>
            <p>{t('sections.dataCollection.text')}</p>
          </section>

          <section>
            <h4>{t('sections.dataUsage.title')}</h4>
            <p>{t('sections.dataUsage.text')}</p>
          </section>

          <section>
            <h4>{t('sections.dataProtection.title')}</h4>
            <p>{t('sections.dataProtection.text')}</p>
          </section>

          <section>
            <h4>{t('sections.dataSharing.title')}</h4>
            <p>{t('sections.dataSharing.text')}</p>
          </section>

          <section>
            <h4>{t('sections.userRights.title')}</h4>
            <p>{t('sections.userRights.text')}</p>
          </section>

          <section>
            <h4>{t('sections.cookies.title')}</h4>
            <p>{t('sections.cookies.text')}</p>
          </section>

          <section>
            <h4>{t('sections.changes.title')}</h4>
            <p>{t('sections.changes.text')}</p>
          </section>

          <section>
            <h4>{t('sections.contact.title')}</h4>
            <p>{t('sections.contact.text')}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
