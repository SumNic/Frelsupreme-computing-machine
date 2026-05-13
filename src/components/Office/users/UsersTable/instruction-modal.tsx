'use client'

import { useState } from 'react'
import { TWorkerStats } from '@/shared/types/office.types'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/use-toast'
import { Copy, Check } from 'lucide-react'
import { InviteStatusBadge } from './invite-status-badge'
import { MailApiService } from '@/shared/api/mail.service'
import { getWorkerDisplayName, getWorkerInviteStatus, getWorkerInviteToken } from '@/shared/utils/worker-utils'
import Servise from '@/shared/api/ibronevik.service'

interface InstructionModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  employee: TWorkerStats
}

export function InstructionModal({ open, onOpenChange, employee }: InstructionModalProps) {
  const { toast } = useToast()
  const [copiedCode, setCopiedCode] = useState(false)
  const [copiedInstructions, setCopiedInstructions] = useState(false)
  const [isSendingEmail, setIsSendingEmail] = useState(false)

  const isExpired = getWorkerInviteStatus(employee) === 'expired'

  const handleCopyCode = () => {
    navigator.clipboard.writeText(getWorkerInviteToken(employee))
    setCopiedCode(true)
    toast({
      title: 'Код скопирован',
      description: `Код ${getWorkerInviteToken(employee)} скопирован в буфер обмена`,
    })
    setTimeout(() => setCopiedCode(false), 2000)
  }

  const fillTemplate = (template: string, data: Record<string, string>) => {
    return template.replace(/%(\w+)%/g, (_, key) => data[key] ?? '')
  }

  const handleCopyInstructions = async () => {
    try {
      const res = await Servise.getData()
      const template = res.data.data.data.lang_vls['instruction']['1']
      const url = res.data.data.data.site_constants['url_install_1_0']['value']

      const instructions = fillTemplate(template, {
        name: getWorkerDisplayName(employee),
        token: getWorkerInviteToken(employee),
        url,
      })

      navigator.clipboard.writeText(instructions)
      setCopiedInstructions(true)
      toast({
        title: 'Инструкция скопирована',
        description: 'Инструкция скопирована в буфер обмена',
      })
      setTimeout(() => setCopiedInstructions(false), 2000)
    } catch (error) {
      toast({
        title: 'Ошибка',
        description: 'Не удалось скопировать инструкцию',
      })
    }
  }

  const buildInstructionText = async () => {
    try {
      const res = await Servise.getData()
      const template = res.data.data.data.lang_vls['instruction']['1']
      const url = res.data.data.data.site_constants['url_install_1_0']['value']

      const instructions = fillTemplate(template, {
        name: getWorkerDisplayName(employee),
        token: getWorkerInviteToken(employee),
        url,
      })

      return instructions
    } catch (error) {
      toast({
        title: 'Ошибка',
        description: 'Не удалось получить инструкцию',
      })
    }
  }

  const handleSendEmail = async () => {
    if (!employee.worker.email) {
      toast({
        title: 'Email не указан',
        description: 'У сотрудника нет email для отправки инструкции',
      })
      return
    }

    setIsSendingEmail(true)

    try {
      const instruction = await buildInstructionText()
      if (!instruction) {
        return toast({
          title: 'Не удалось отправить email',
          description: 'Попробуйте позже',
        })
      }

      await MailApiService.sendBulkMail([employee.worker.email], 'Инструкция по установке агента', [instruction])
      toast({
        title: 'Email отправлен',
        description: `Инструкция отправлена на ${employee.worker.email}`,
      })
    } catch (error: any) {
      toast({
        title: 'Не удалось отправить email',
        description: error?.message || 'Попробуйте позже',
      })
    } finally {
      setIsSendingEmail(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-150 max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Инструкция по установке</DialogTitle>
          <DialogDescription>Шаги для установки агента на компьютер сотрудника</DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4 overflow-y-auto flex-1">
          {/* Warning if expired */}
          {/* {isExpired && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm font-medium text-red-900">
                Код устарел (действителен 7 дней)
              </p>
              <p className="text-sm text-red-700 mt-1">
                Необходимо переиздать токен для продолжения установки
              </p>
            </div>
          )} */}

          {/* Code Section */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Код приглашения:</label>
            <div className="flex items-center gap-2 p-3 bg-muted rounded-lg border border-border">
              <code className="flex-1 font-mono text-lg text-foreground">{getWorkerInviteToken(employee)}</code>
              <Button size="sm" variant="ghost" onClick={handleCopyCode} disabled={isExpired} className="gap-2">
                {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copiedCode ? 'Скопирован' : 'Скопировать'}
              </Button>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <span className="text-xs text-muted-foreground">Статус:</span>
              <InviteStatusBadge status={getWorkerInviteStatus(employee)} />
            </div>
          </div>

          {/* Installation Steps */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">Шаги установки:</label>
            <div className="space-y-3 p-3 bg-muted rounded-lg border border-border">
              <div className="flex gap-3">
                <span className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  1
                </span>
                <div>
                  <p className="text-sm font-medium">Скачайте инсталлятор</p>
                  <p className="text-xs text-muted-foreground">Скачайте файл installer.exe с портала</p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  2
                </span>
                <div>
                  <p className="text-sm font-medium">Запустите установку</p>
                  <p className="text-xs text-muted-foreground">
                    Кликните правой кнопкой → Запустить от имени администратора
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  3
                </span>
                <div>
                  <p className="text-sm font-medium">Введите код приглашения</p>
                  <p className="text-xs text-muted-foreground">При запросе введите код выше</p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  4
                </span>
                <div>
                  <p className="text-sm font-medium">Завершите установку</p>
                  <p className="text-xs text-muted-foreground">Дождитесь сообщения об успешной установке</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row gap-2 sm:gap-3 justify-end">
          <Button
            variant="outline"
            onClick={() => handleCopyInstructions()}
            disabled={isExpired}
            className="gap-2 whitespace-normal"
          >
            <Copy className="w-4 h-4" />
            {copiedInstructions ? 'Скопирована' : 'Скопировать инструкцию'}
          </Button>
          <Button variant="outline" onClick={handleSendEmail} disabled={isExpired || isSendingEmail}>
            {isSendingEmail ? 'Отправка...' : 'Отправить на email'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
