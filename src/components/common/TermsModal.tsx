'use client'

import styles from './InfoModal.module.css'
import { useTranslations } from 'next-intl'

interface InfoModalProps {
  onClose: () => void
}

export default function TermsModal({ onClose }: InfoModalProps) {
  const t = useTranslations('landing.terms')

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
            <h4>{t('sections.services.title')}</h4>
            <p>{t('sections.services.text')}</p>
          </section>

          <section>
            <h4>{t('sections.account.title')}</h4>
            <p>{t('sections.account.text')}</p>
          </section>

          <section>
            <h4>{t('sections.payment.title')}</h4>
            <p>{t('sections.payment.text')}</p>
          </section>

          <section>
            <h4>{t('sections.privacy.title')}</h4>
            <p>{t('sections.privacy.text')}</p>
          </section>

          <section>
            <h4>{t('sections.termination.title')}</h4>
            <p>{t('sections.termination.text')}</p>
          </section>

          <section>
            <h4>{t('sections.liability.title')}</h4>
            <p>{t('sections.liability.text')}</p>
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
