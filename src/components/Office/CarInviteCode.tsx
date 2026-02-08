'use client'

import { useState, useEffect, useRef } from 'react'
import { useTeamStore } from '@/shared/store/team.store'
import { useUserStore } from '@/shared/store/user.store'
import styles from './CarInviteCode.module.css'

export default function CarInviteCode() {
  const [isGenerating, setIsGenerating] = useState(false)
  const [copiedCode, setCopiedCode] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const autoCreatedOnce = useRef(false)

  const currentTeam = useTeamStore(state => state.currentTeam)
  const carInviteCode = useTeamStore(state => state.carInviteCode)
  const generateCarInviteCode = useTeamStore(state => state.generateCarInviteCode)
  const getCarInviteCodes = useTeamStore(state => state.getCarInviteCodes)
  const getTeamAdminId = useTeamStore(state => state.getTeamAdminId)
  const user = useUserStore(state => state.user)

  const [existingCodes, setExistingCodes] = useState<Record<string, any>>({})

  // Проверяем, является ли текущий пользователь администратором команды
  const isAdmin = currentTeam && user && getTeamAdminId(currentTeam) === String(user.u_id)

  const loadExistingCodes = async (): Promise<Record<string, any>> => {
    if (!currentTeam) return {}
    try {
      const codes = await getCarInviteCodes(currentTeam.c_id)
      setExistingCodes(codes ?? {})
      return codes ?? {}
    } catch (err) {
      console.error('Ошибка загрузки кодов:', err)
      return {}
    }
  }

  // Загружаем коды при монтировании; если кодов нет — создаём первый автоматически
  useEffect(() => {
    if (!currentTeam || !isAdmin) return

    loadExistingCodes().then((codes) => {
      const keys = Object.keys(codes || {})
      if (keys.length === 0 && !autoCreatedOnce.current) {
        autoCreatedOnce.current = true
        setIsGenerating(true)
        setError(null)
        generateCarInviteCode({ c_id: currentTeam.c_id })
          .then((code) => {
            if (code) return loadExistingCodes()
          })
          .catch((err) => {
            const msg = (err as { message?: string })?.message
            setError(msg || 'Ошибка при создании кода')
          })
          .finally(() => setIsGenerating(false))
      }
    })
  }, [currentTeam?.c_id, isAdmin])

  const handleGenerateCode = async () => {
    if (!currentTeam) return

    setIsGenerating(true)
    setError(null)

    try {
      const code = await generateCarInviteCode({
        c_id: currentTeam.c_id
      })

      if (code) {
        await loadExistingCodes()
      } else {
        setError('Не удалось сгенерировать код')
      }
    } catch (err) {
      const errorMsg = err as { message?: string }
      setError(errorMsg?.message || 'Ошибка при генерации кода')
    } finally {
      setIsGenerating(false)
    }
  }

  const handleCopyCode = async (codeStr: string) => {
    const toCopy = currentTeam ? `${currentTeam.c_id}:${codeStr}` : codeStr
    await navigator.clipboard.writeText(toCopy)
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2000)
  }

  // Если не администратор, не показываем компонент
  if (!isAdmin || !currentTeam) {
    return null
  }

  const codesList = Object.entries(existingCodes)

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.title}>Коды приглашения</h3>
        <button
          type="button"
          className={styles.generateButton}
          onClick={handleGenerateCode}
          disabled={isGenerating}
        >
          {isGenerating ? (
            'Генерация...'
          ) : (
            <>
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14" />
                <path d="M12 5v14" />
              </svg>
              Создать код
            </>
          )}
        </button>
      </div>

      {error && <div className={styles.error}>{error}</div>}

      {codesList.length > 0 ? (
        <div className={styles.codesList}>
          {codesList.map(([code, data]) => {
            const isExpired = data.e_time && data.e_time < Math.floor(Date.now() / 1000)
            const isMaxUsed = data.count?.max && data.count?.cur >= data.count.max

            return (
              <div key={code} className={styles.codeItem}>
                <div className={styles.codeInfo}>
                  <div className={styles.code}>{code}</div>
                  <div className={styles.codeDetails}>
                    {data.e_time && (
                      <span className={isExpired ? styles.expired : ''}>
                        {isExpired ? 'Истек' : `До ${new Date(data.e_time * 1000).toLocaleDateString()}`}
                      </span>
                    )}
                    {data.count?.max && (
                      <span className={isMaxUsed ? styles.maxUsed : ''}>
                        {data.count.cur || 0} / {data.count.max} использований
                      </span>
                    )}
                    {data.u_id && (
                      <span>Для пользователя #{data.u_id}</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.copyButton}
                  onClick={() => handleCopyCode(code)}
                  disabled={isExpired || isMaxUsed}
                >
                  {copiedCode ? (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      Скопировано
                    </>
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                      </svg>
                      Копировать
                    </>
                  )}
                </button>
              </div>
            )
          })}
        </div>
      ) : (
        <div className={styles.emptyState}>
          <p>Нет активных кодов приглашения</p>
          <p className={styles.emptyHint}>Создайте код, чтобы пригласить пользователей в команду</p>
        </div>
      )}
    </div>
  )
}
