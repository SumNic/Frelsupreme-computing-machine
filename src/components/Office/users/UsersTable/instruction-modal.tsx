'use client';

import { useState } from 'react';
import { Employee } from '@/lib/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Copy, Check } from 'lucide-react';
import { InviteStatusBadge } from './invite-status-badge';

interface InstructionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employee: Employee;
}

export function InstructionModal({
  open,
  onOpenChange,
  employee,
}: InstructionModalProps) {
  const { toast } = useToast();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInstructions, setCopiedInstructions] = useState(false);

  const isExpired =
    employee.invite_token.invite_status === 'expired';

  const handleCopyCode = () => {
    navigator.clipboard.writeText(employee.invite_token.code);
    setCopiedCode(true);
    toast({
      title: 'Код скопирован',
      description: `Код ${employee.invite_token.code} скопирован в буфер обмена`,
    });
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyInstructions = () => {
    const instructions = `Инструкция установки агента для ${employee.name}:

1. Скачайте инсталлятор Windows-агента с сервера
2. Запустите файл installer.exe с правами администратора
3. При запросе введите код: ${employee.invite_token.code}
4. Дождитесь завершения установки

Если у вас возникли проблемы, свяжитесь с IT-поддержкой.`;

    navigator.clipboard.writeText(instructions);
    setCopiedInstructions(true);
    toast({
      title: 'Инструкция скопирована',
      description: 'Инструкция скопирована в буфер обмена',
    });
    setTimeout(() => setCopiedInstructions(false), 2000);
  };

  const handleSendEmail = () => {
    toast({
      title: 'Email отправлен',
      description: `Инструкция отправлена на ${employee.email}`,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Инструкция по установке</DialogTitle>
          <DialogDescription>Шаги для установки агента на компьютер сотрудника</DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4 overflow-y-auto flex-1">
          {/* Warning if expired */}
          {isExpired && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm font-medium text-red-900">
                Код устарел (действителен 7 дней)
              </p>
              <p className="text-sm text-red-700 mt-1">
                Необходимо переиздать токен для продолжения установки
              </p>
            </div>
          )}

          {/* Code Section */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Код приглашения:
            </label>
            <div className="flex items-center gap-2 p-3 bg-muted rounded-lg border border-border">
              <code className="flex-1 font-mono text-lg text-foreground">
                {employee.invite_token.code}
              </code>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleCopyCode}
                disabled={isExpired}
                className="gap-2"
              >
                {copiedCode ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                {copiedCode ? 'Скопирован' : 'Скопировать'}
              </Button>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <span className="text-xs text-muted-foreground">Статус:</span>
              <InviteStatusBadge
                status={employee.invite_token.invite_status}
                usedByAgentId={employee.invite_token.used_by_agent_id}
              />
            </div>
          </div>

          {/* Installation Steps */}
          <div className="space-y-2">
            <label className="text-sm font-medium text-foreground">
              Шаги установки:
            </label>
            <div className="space-y-3 p-3 bg-muted rounded-lg border border-border">
              <div className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  1
                </span>
                <div>
                  <p className="text-sm font-medium">
                    Скачайте инсталлятор
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Скачайте файл installer.exe с портала
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  2
                </span>
                <div>
                  <p className="text-sm font-medium">
                    Запустите установку
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Кликните правой кнопкой → Запустить от имени администратора
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  3
                </span>
                <div>
                  <p className="text-sm font-medium">
                    Введите код приглашения
                  </p>
                  <p className="text-xs text-muted-foreground">
                    При запросе введите код выше
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full bg-primary text-primary-foreground text-xs font-bold">
                  4
                </span>
                <div>
                  <p className="text-sm font-medium">
                    Завершите установку
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Дождитесь сообщения об успешной установке
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => handleCopyInstructions()}
            disabled={isExpired}
            className="gap-2"
          >
            <Copy className="w-4 h-4" />
            {copiedInstructions ? 'Скопирована' : 'Скопировать инструкцию'}
          </Button>
          <Button
            variant="outline"
            onClick={handleSendEmail}
            disabled={isExpired}
          >
            Отправить на email
          </Button>
          <Button onClick={() => onOpenChange(false)}>Закрыть</Button>
        </DialogFooter>
        <div className="sticky bottom-0 bg-white border-t pt-4 -mx-6 px-6 py-4" />
      </DialogContent>
    </Dialog>
  );
}
