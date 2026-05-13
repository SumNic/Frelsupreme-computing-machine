'use client';

import { Button } from '@/components/ui/button';
import { Copy, Mail, RotateCcw, X } from 'lucide-react';
import { EMPLOYEE_ACTION_LABELS } from '@/lib/employee-actions';

interface BottomActionBarProps {
  selectedCount: number;
  onSendInvitations: () => void;
  onResendInvites: () => void;
  onCopyCodes: () => void;
  onReissueToken: () => void;
  onClearSelection: () => void;
  canSendInvitations: () => boolean;
  canResendInvitations: () => boolean;
  canCopyCodes: () => boolean;
  canReissueToken: () => boolean;
  isSendingBulk: boolean;
}

export function BottomActionBar({
  selectedCount,
  onSendInvitations,
  onResendInvites,
  onCopyCodes,
  onReissueToken,
  onClearSelection,
  canSendInvitations,
  canResendInvitations,
  canCopyCodes,
  canReissueToken,
  isSendingBulk,
}: BottomActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-border p-4 shadow-lg z-40">
      <div className="max-w-7xl mx-auto space-y-3">
        {/* Selected count */}
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">Выбрано: {selectedCount}</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={onClearSelection}
            className="h-8 w-8 p-0"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Action buttons - stacked on mobile */}
        <div className="flex flex-col gap-2">
          <Button
            size="sm"
            onClick={onSendInvitations}
            disabled={isSendingBulk || !canSendInvitations()}
            className="h-9 gap-2"
          >
            <Mail className="w-4 h-4" />
            {isSendingBulk ? 'Отправляю...' : EMPLOYEE_ACTION_LABELS.SEND_INVITATIONS}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={onResendInvites}
            disabled={!canResendInvitations()}
            className="h-9 gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            {EMPLOYEE_ACTION_LABELS.RESEND_INVITATIONS}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={onCopyCodes}
            disabled={!canCopyCodes()}
            className="h-9 gap-2"
          >
            <Copy className="w-4 h-4" />
            {EMPLOYEE_ACTION_LABELS.COPY_CODES}
          </Button>
          {/* <Button
            size="sm"
            variant="outline"
            onClick={onReissueToken}
            disabled={!canReissueToken()}
            className="h-9 gap-2"
          >
            Переиздать токен
          </Button> */}
        </div>
      </div>
    </div>
  );
}
