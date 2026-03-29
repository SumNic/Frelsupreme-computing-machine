'use client'

import styles from './InfoModal.module.css'
import { useTranslations } from 'next-intl'

interface InfoModalProps {
  onClose: () => void
}

export default function AboutModal({ onClose }: InfoModalProps) {
  const t = useTranslations('landing.about')

  const values = [
    { key: 'transparency', text: t('values.items.transparency') },
    { key: 'privacy', text: t('values.items.privacy') },
    { key: 'simplicity', text: t('values.items.simplicity') },
    { key: 'data', text: t('values.items.data') },
  ]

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
            <h4>{t('mission.title')}</h4>
            <p>{t('mission.text')}</p>
          </section>

          <section>
            <h4>{t('approach.title')}</h4>
            <p>{t('approach.text')}</p>
          </section>

          <section>
            <h4>{t('values.title')}</h4>
            <ul className={styles.valuesList}>
              {values.map((item) => (
                <li key={item.key} className={styles.valueItem}>
                  <span className={styles.checkmark}>✓</span>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <p className={styles.description}>{t('description.text')}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
