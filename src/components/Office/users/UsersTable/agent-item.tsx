'use client';

import { useState } from 'react';
import { Agent, TARGET_AGENT_VERSION } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AlertTriangle, Check, Copy, Edit2, Trash2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { AgentVersionBadge } from './agent-version-badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface AgentItemProps {
  agent: Agent;
  onUnlink: (agentId: string) => void;
  onUpdateName: (agentId: string, newName: string) => void;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('ru-RU', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getInstallationStateLabel(state: string): string {
  switch (state) {
    case 'not_installed':
      return 'Не установлен';
    case 'installed':
      return 'Установлен';
    default:
      return state;
  }
}

export function AgentItem({
  agent,
  onUnlink,
  onUpdateName,
}: AgentItemProps) {
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState(agent.custom_name || '');
  const [showUnlinkDialog, setShowUnlinkDialog] = useState(false);

  const displayName = agent.custom_name || agent.hostname;

  const handleSaveName = () => {
    if (editedName.trim()) {
      onUpdateName(agent.agent_id, editedName.trim());
      setIsEditing(false);
      toast({
        title: 'Название устройства обновлено',
        description: editedName.trim(),
      });
    }
  };

  const handleCancel = () => {
    setEditedName(agent.custom_name || '');
    setIsEditing(false);
  };

  const handleUnlink = () => {
    onUnlink(agent.agent_id);
    setShowUnlinkDialog(false);
    toast({
      title: 'Устройство отвязано',
      description: displayName,
    });
  };

  const handleCopyAgentId = () => {
    navigator.clipboard.writeText(agent.agent_id);
    toast({
      title: 'ID скопирован',
      description: 'ID агента скопирован в буфер обмена',
    });
  };

  return (
    <>
      <div className="p-3 bg-muted rounded-lg border border-border space-y-3">
        {/* Online Badge */}
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              agent.is_online ? 'bg-green-500' : 'bg-red-500'
            } animate-pulse`}
          />
          <span className="text-sm font-medium">
            {agent.is_online ? 'Online' : 'Offline'}
          </span>
        </div>

        {/* Device Name Section */}
        <div className="space-y-2">
          {isEditing ? (
            <div className="space-y-2">
              <Input
                value={editedName}
                onChange={(e) => setEditedName(e.target.value)}
                placeholder="Введите название устройства"
                className="text-sm"
                autoFocus
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1"
                  onClick={handleSaveName}
                  disabled={!editedName.trim()}
                >
                  Сохранить
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={handleCancel}
                >
                  Отмена
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground break-all">
                  {displayName}
                </p>
                {agent.custom_name && (
                  <p className="text-xs text-muted-foreground break-all">
                    {agent.hostname}
                  </p>
                )}
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="h-8 w-8 p-0 flex-shrink-0"
                onClick={() => setIsEditing(true)}
                title="Редактировать"
              >
                <Edit2 className="w-4 h-4" />
              </Button>
            </div>
          )}
        </div>

        {/* Agent ID */}
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">
            ID агента
          </p>
          <div className="flex items-center gap-2">
            <p className="text-xs font-mono text-foreground flex-1 break-all">
              {agent.agent_id.substring(0, 12)}...
            </p>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleCopyAgentId}
              className="h-6 w-6 p-0 flex-shrink-0"
            >
              <Copy className="w-3 h-3" />
            </Button>
          </div>
        </div>

        {/* Installation State */}
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">
            Состояние установки
          </p>
          <p className="text-sm text-foreground">
            {getInstallationStateLabel(agent.installation_state)}
          </p>
        </div>

        {/* Version */}
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">
            Версия агента
          </p>
          <div className="space-y-1">
            {agent.agent_version ? (
              <>
                <AgentVersionBadge version={agent.agent_version} showUpdateStatus={true} />
                {(() => {
                  const [major, minor, patch] = agent.agent_version.split('.').map(Number);
                  const [targetMajor, targetMinor, targetPatch] = TARGET_AGENT_VERSION.split('.').map(Number);
                  const isOutdated =
                    major < targetMajor ||
                    (major === targetMajor && minor < targetMinor) ||
                    (major === targetMajor && minor === targetMinor && patch < targetPatch);

                  return isOutdated ? (
                    <p className="text-xs text-yellow-700 mt-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" />
                      Требуется: {TARGET_AGENT_VERSION}
                    </p>
                  ) : (
                    <p className="text-xs text-green-700 mt-1 flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      Актуальна
                    </p>
                  );
                })()}
              </>
            ) : (
              <p className="text-xs text-gray-500">Версия не доступна</p>
            )}
          </div>
        </div>

        {/* Dates */}
        <div className="text-xs space-y-1 text-muted-foreground">
          <p>
            <span className="font-medium">Первая регистрация:</span> <br />
            {formatDate(agent.first_seen_at)}
          </p>
          <p>
            <span className="font-medium">Последний онлайн:</span> <br />
            {formatDate(agent.last_seen_at)}
          </p>
        </div>

        {/* Unlink Button */}
        <Button
          size="sm"
          variant="ghost"
          className="w-full text-red-600 hover:text-red-700 hover:bg-red-50 justify-start gap-2"
          onClick={() => setShowUnlinkDialog(true)}
        >
          <Trash2 className="w-4 h-4" />
          Отвязать устройство
        </Button>
      </div>

      {/* Unlink Confirmation Dialog */}
      <AlertDialog open={showUnlinkDialog} onOpenChange={setShowUnlinkDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Отвязать устройство?</AlertDialogTitle>
            <AlertDialogDescription>
              Это устройство больше не будет связано с сотрудником.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction onClick={handleUnlink} className="bg-red-600 hover:bg-red-700">
              Отвязать
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
