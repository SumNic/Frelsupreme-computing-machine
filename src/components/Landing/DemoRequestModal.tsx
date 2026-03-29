'use client'

import styles from './DemoRequestModal.module.css'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { showAlert } from '@/shared/utils'
import ApiService from '@/shared/api/ibronevik.service'
import { DEMO_REQUEST_MAIL_ID } from '@/shared/constants'

interface DemoRequestModalProps {
  onClose: () => void
}

export default function DemoRequestModal({ onClose }: DemoRequestModalProps) {
  const t = useTranslations('landing.demoModal')

  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async () => {
    if (!name.trim() || !phone.trim()) {
      showAlert(
        {
          text: [t('errors.required')],
        },
        3000
      )
      return
    }

    setIsSubmitting(true)

    try {
      const subject = t('email.subject')
      const body = t('email.body', { name, phone })

      const response = await ApiService.sendDemoEmail(DEMO_REQUEST_MAIL_ID, subject, body)

      if (response.data?.status === 'success') {
        showAlert(
          {
            text: [t('success')],
          },
          5000
        )
        onClose()
      } else {
        throw new Error('Ошибка отправки заявки')
      }
    } catch (error: any) {
      console.error('[DemoRequestModal] Ошибка отправки заявки:', error)
      showAlert(
        {
          text: [t('errors.submit')],
        },
        5000
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()}>
        <h3>{t('title')}</h3>

        <div className={styles.form}>
          <div className={styles.field}>
            <label htmlFor="demo-name">{t('fields.name')}</label>
            <input
              id="demo-name"
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder={t('fields.namePlaceholder')}
              disabled={isSubmitting}
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="demo-phone">{t('fields.phone')}</label>
            <input
              id="demo-phone"
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder={t('fields.phonePlaceholder')}
              disabled={isSubmitting}
            />
          </div>
        </div>

        <div className={styles.actions}>
          <button
            className={styles.primary}
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? t('submitting') : t('submit')}
          </button>
        </div>
      </div>
    </div>
  )
}
