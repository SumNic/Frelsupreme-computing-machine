'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import CreateTeamForm from './CreateTeamForm'
import JoinTeamForm from './JoinTeamForm'
import styles from './TeamSetup.module.css'

type SetupStep = 'choice' | 'create' | 'join'

interface TeamSetupProps {
  onComplete: () => void
}

export default function TeamSetup({ onComplete }: TeamSetupProps) {
  const t = useTranslations('teamSetup')
  const [step, setStep] = useState<SetupStep>('choice')

  const handleBack = () => {
    setStep('choice')
  }

  if (step === 'create') {
    return <CreateTeamForm onBack={handleBack} onSuccess={onComplete} />
  }

  if (step === 'join') {
    return <JoinTeamForm onBack={handleBack} onSuccess={onComplete} />
  }

  return (
    <div className={styles.choiceContainer}>
      <button type="button" className={styles.choiceButton} onClick={() => setStep('create')}>
        <div className={styles.iconWrapper}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <line x1="19" x2="19" y1="8" y2="14" />
            <line x1="22" x2="16" y1="11" y2="11" />
          </svg>
        </div>
        <div className={styles.choiceContent}>
          <span className={styles.choiceTitle}>{t('createTitle')}</span>
          <span className={styles.choiceDescription}>{t('createDescription')}</span>
        </div>
      </button>

      <button type="button" className={styles.choiceButton} onClick={() => setStep('join')}>
        <div className={styles.iconWrapper}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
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
        </div>
        <div className={styles.choiceContent}>
          <span className={styles.choiceTitle}>{t('joinTitle')}</span>
          <span className={styles.choiceDescription}>{t('joinDescription')}</span>
        </div>
      </button>
    </div>
  )
}
