'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useTeamStore } from '@/shared/store/team.store'
import styles from './TeamSetup.module.css'

interface CreateTeamFormProps {
  onBack?: () => void
  onSuccess: () => void
  mode?: 'page' | 'modal'
}

export default function CreateTeamForm({ onBack, onSuccess, mode = 'page' }: CreateTeamFormProps) {
  const t = useTranslations('teamSetup')
  const [teamName, setTeamName] = useState('')
  const [description, setDescription] = useState('')
  const [allowInviteCodes, setAllowInviteCodes] = useState(true)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showSuccess, setShowSuccess] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)

  const createTeam = useTeamStore(state => state.createTeam)
  const inviteCode = useTeamStore(state => state.inviteCode)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!teamName.trim()) {
      setError(t('errors.teamNameRequired'))
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      await createTeam({
        name: teamName.trim(),
        description: description.trim() || undefined,
        allowInviteCodes,
      })
      if (mode === 'modal') {
        onSuccess()
        return
      }
      setShowSuccess(true)
    } catch (err) {
      const errorMsg = err as { message?: string }
      setError(errorMsg?.message || t('errors.createFailed'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopyCode = async () => {
    if (inviteCode) {
      await navigator.clipboard.writeText(inviteCode)
      setCopiedCode(true)
      setTimeout(() => setCopiedCode(false), 2000)
    }
  }

  if (showSuccess && mode === 'page') {
    return (
      <div className={styles.successContainer}>
        <div className={styles.successIcon}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <h3 className={styles.successTitle}>{t('createSuccess.title')}</h3>
        <p className={styles.successMessage}>{t('createSuccess.message')}</p>

        {inviteCode && (
          <div className={styles.inviteCodeContainer}>
            <div className={styles.inviteCodeLabel}>{t('inviteCode')}</div>
            <div className={styles.inviteCode}>
              <span className={styles.inviteCodeValue}>{inviteCode}</span>
              <button type="button" className={styles.copyButton} onClick={handleCopyCode}>
                {copiedCode ? (
                  <>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    {t('copied')}
                  </>
                ) : (
                  <>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                    </svg>
                    {t('copy')}
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        <button type="button" className={styles.continueButton} onClick={onSuccess}>
          {t('continue')}
        </button>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <button type="button" className={styles.backButton} onClick={onBack}>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m12 19-7-7 7-7" />
          <path d="M19 12H5" />
        </svg>
        {t('back')}
      </button>

      <form className={styles.form} onSubmit={handleSubmit}>
        {error && <div className={styles.errorMessage}>{error}</div>}

        <div className={styles.formGroup}>
          <label htmlFor="teamName">{t('teamNameLabel')}</label>
          <div className={styles.inputWrapper}>
            <span className={styles.inputIcon}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </span>
            <input
              type="text"
              id="teamName"
              value={teamName}
              onChange={e => setTeamName(e.target.value)}
              placeholder={t('teamNamePlaceholder')}
              disabled={isLoading}
            />
          </div>
        </div>

        <button type="submit" className={styles.submitButton} disabled={isLoading}>
          {isLoading ? (
            t('creating')
          ) : (
            <>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M5 12h14" />
                <path d="M12 5v14" />
              </svg>
              {t('createTeam')}
            </>
          )}
        </button>
      </form>
    </div>
  )
}
