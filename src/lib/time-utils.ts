export function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'только что';
  if (diffMins < 60) return `${diffMins} мин назад`;
  if (diffHours < 24) return `${diffHours} ${getHourForm(diffHours)} назад`;
  if (diffDays === 1) return 'вчера';
  if (diffDays < 30) return `${diffDays} дн назад`;
  
  return date.toLocaleDateString('ru-RU');
}

export function formatFullDate(date: Date): string {
  return date.toLocaleString('ru-RU', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getHourForm(hours: number): string {
  const h = hours % 10;
  if (hours >= 11 && hours <= 14) return 'часов';
  if (h === 1) return 'час';
  if (h >= 2 && h <= 4) return 'часа';
  return 'часов';
}

export function getOnlineStatus(lastSeenAt: Date | null): 'online' | 'offline' | 'inactive' {
  if (!lastSeenAt) return 'inactive';

  const now = new Date();
  const diffMins = Math.floor((now.getTime() - lastSeenAt.getTime()) / 60000);

  if (diffMins < 5) return 'online';
  if (diffMins < 60) return 'offline';
  return 'inactive';
}
