'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useTeamStore } from '@/shared/store/team.store'
import styles from './TeamSetup.module.css'

interface JoinTeamFormProps {
  onBack: () => void
  onSuccess: () => void
}

/** Парсит "c_id:код" или "c_id-код" → { c_id, code } или null */
function parseCarCodeInput(input: string): { c_id: string; code: string } | null {
  const s = input.trim()
  const sep = s.includes(':') ? ':' : s.match(/^\d+-/) ? '-' : null
  if (!sep) return null
  const i = s.indexOf(sep)
  const cId = s.slice(0, i).trim()
  const code = s.slice(i + 1).trim()
  if (/^\d+$/.test(cId) && code) return { c_id: cId, code }
  return null
}

export default function JoinTeamForm({ onBack, onSuccess }: JoinTeamFormProps) {
  const t = useTranslations('teamSetup')
  const [code, setCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const joinTeam = useTeamStore(state => state.joinTeam)
  const joinByCarCode = useTeamStore(state => state.joinByCarCode)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const value = code.trim()
    console.log('[JoinTeamForm] Submit, введённый код (value):', value)

    if (!value) {
      setError(t('errors.inviteCodeRequired'))
      return
    }

    setIsLoading(true)
    setError(null)

    const parsed = parseCarCodeInput(value)
    const useCarCode = !!parsed
    console.log(
      '[JoinTeamForm] Распознано: useCarCode=',
      useCarCode,
      'parsed=',
      parsed ? { c_id: parsed.c_id, code: parsed.code } : 'null',
      '→ вызов:',
      useCarCode ? 'joinByCarCode' : 'joinTeam(invite_code)'
    )

    try {
      const success = useCarCode
        ? await joinByCarCode({ c_id: parsed!.c_id, code: parsed!.code })
        : await joinTeam({ invite_code: value })

      console.log('[JoinTeamForm] Результат: success=', success)

      if (success) {
        onSuccess()
      } else {
        setError(parsed ? 'Не удалось присоединиться. Проверьте код.' : t('errors.joinFailed'))
      }
    } catch (err) {
      const errorMsg = err as { message?: string; code?: string; auth_error?: string }
      console.warn(
        '[JoinTeamForm] Ошибка:',
        errorMsg?.message,
        'code=',
        errorMsg?.code,
        'auth_error=',
        errorMsg?.auth_error,
        'полный err=',
        err
      )
      setError(errorMsg?.message || t('errors.invalidCode'))
    } finally {
      setIsLoading(false)
    }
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
          <label htmlFor="inviteCode">{t('inviteCodeLabel')}</label>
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
                <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            <input
              type="text"
              id="inviteCode"
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              placeholder="Введите код приглашения"
              disabled={isLoading}
              style={{ textTransform: 'uppercase', letterSpacing: '0.1em' }}
              autoFocus
            />
          </div>
          <p className={styles.hint}>Вставьте код, который вам прислали (или формат ID:код, например 149:INVABC)</p>
        </div>

        <button type="submit" className={styles.submitButton} disabled={isLoading}>
          {isLoading ? (
            t('joining')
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
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                <polyline points="10 17 15 12 10 7" />
                <line x1="15" x2="3" y1="12" y2="12" />
              </svg>
              {t('joinTeam')}
            </>
          )}
        </button>
      </form>
    </div>
  )
}
