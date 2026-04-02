'use client';

// Cache bust: v2
import { Employee, TARGET_AGENT_VERSION } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { AlertCircle, CheckCircle2, Clock, RefreshCw } from 'lucide-react';

interface MobileMetricsProps {
  employees: Employee[];
  selectedMetric: string;
  onMetricClick: (metric: string) => void;
}

export function MobileMetrics({
  employees,
  selectedMetric,
  onMetricClick,
}: MobileMetricsProps) {
  const [targetMajor, targetMinor, targetPatch] = TARGET_AGENT_VERSION.split('.').map(Number);

  const stats = {
    not_installed: employees.filter(
      (emp) => emp.status === 'not_invited' || emp.status === 'invited'
    ).length,
    offline: employees.filter((emp) => {
      if (!emp.agents || emp.agents.length === 0) return false;
      const lastAgent = emp.agents[emp.agents.length - 1];
      if (!lastAgent.last_seen_at) return false;
      const now = new Date();
      const diffMins = Math.floor(
        (now.getTime() - lastAgent.last_seen_at.getTime()) / 60000
      );
      return diffMins >= 5 && diffMins < 60;
    }).length,
    active: employees.filter((emp) => {
      if (!emp.agents || emp.agents.length === 0) return false;
      const lastAgent = emp.agents[emp.agents.length - 1];
      if (!lastAgent.last_seen_at) return false;
      const now = new Date();
      const diffMins = Math.floor(
        (now.getTime() - lastAgent.last_seen_at.getTime()) / 60000
      );
      return diffMins < 5;
    }).length,
    needsUpdate: employees.filter((emp) => {
      if (!emp.agents || emp.agents.length === 0) return false;
      return emp.agents.some((agent) => {
        if (!agent.agent_version) return false;
        const [major, minor, patch] = agent.agent_version.split('.').map(Number);
        return (
          major < targetMajor ||
          (major === targetMajor && minor < targetMinor) ||
          (major === targetMajor && minor === targetMinor && patch < targetPatch)
        );
      });
    }).length,
  };

  const metrics = [
    {
      key: 'not_installed',
      label: 'Не установили',
      value: stats.not_installed,
      icon: AlertCircle,
      color: 'text-amber-600',
      bgColor: 'bg-amber-50',
    },
    {
      key: 'offline',
      label: 'Оффлайн',
      value: stats.offline,
      icon: Clock,
      color: 'text-gray-600',
      bgColor: 'bg-gray-50',
    },
    {
      key: 'active',
      label: 'Активны',
      value: stats.active,
      icon: CheckCircle2,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
    },
    {
      key: 'needs_update',
      label: 'Требуют обновления',
      value: stats.needsUpdate,
      icon: RefreshCw,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        return (
          <Card
            key={metric.key}
            onClick={() => onMetricClick(metric.key)}
            className={`p-3 cursor-pointer transition-all ${
              selectedMetric === metric.key
                ? `${metric.bgColor} border-2 border-current`
                : 'hover:bg-gray-50'
            }`}
          >
            <div className="flex items-center gap-2">
              <Icon className={`w-5 h-5 ${metric.color}`} />
              <div className="flex-1 min-w-0">
                <p className="text-xs text-gray-600 truncate">
                  {metric.label}
                </p>
                <p className="text-lg font-bold text-foreground">
                  {metric.value}
                </p>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
