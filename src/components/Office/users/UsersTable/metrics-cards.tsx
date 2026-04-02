'use client';

import { useMemo } from 'react';
import { Employee, TARGET_AGENT_VERSION } from '@/lib/types';
import { Card } from '@/components/ui/card';
import { AlertCircle, Users, CheckCircle2, RefreshCw } from 'lucide-react';

interface MetricsCardsProps {
  employees: Employee[];
  onStatusClick: (status: string) => void;
  selectedStatus: string;
}

export function MetricsCards({ employees, onStatusClick, selectedStatus }: MetricsCardsProps) {
  // Подсчет статусов с useMemo для избежания hydration mismatch
  const { notInstalled, offline, active, needsUpdate } = useMemo(() => {
    const now = new Date();

    const notInst = employees.filter(
      (emp) => emp.status === 'not_invited' || emp.status === 'invited'
    ).length;

    const off = employees.filter((emp) => {
      if (!emp.agents || emp.agents.length === 0) return false;
      const lastAgent = emp.agents[emp.agents.length - 1];
      if (!lastAgent.last_seen_at) return false;

      const diffMins = Math.floor((now.getTime() - new Date(lastAgent.last_seen_at).getTime()) / 60000);
      return diffMins >= 5 && diffMins < 60;
    }).length;

    const act = employees.filter((emp) => {
      if (!emp.agents || emp.agents.length === 0) return false;
      const lastAgent = emp.agents[emp.agents.length - 1];
      if (!lastAgent.last_seen_at) return false;

      const diffMins = Math.floor((now.getTime() - new Date(lastAgent.last_seen_at).getTime()) / 60000);
      return diffMins < 5;
    }).length;

    const upd = employees.filter((emp) => {
      if (!emp.agents || emp.agents.length === 0) return false;
      const [targetMajor, targetMinor, targetPatch] = TARGET_AGENT_VERSION.split('.').map(Number);
      
      return emp.agents.some((agent) => {
        if (!agent.agent_version) return false;
        const [major, minor, patch] = agent.agent_version.split('.').map(Number);
        return (
          major < targetMajor ||
          (major === targetMajor && minor < targetMinor) ||
          (major === targetMajor && minor === targetMinor && patch < targetPatch)
        );
      });
    }).length;

    return { notInstalled: notInst, offline: off, active: act, needsUpdate: upd };
  }, [employees]);

  const metrics = [
    {
      label: 'Не установили',
      value: notInstalled,
      icon: AlertCircle,
      color: 'bg-gray-100 text-gray-700 border-gray-200',
      key: 'not_installed',
    },
    {
      label: 'Оффлайн',
      value: offline,
      icon: AlertCircle,
      color: 'bg-yellow-50 text-yellow-700 border-yellow-200',
      key: 'offline',
    },
    {
      label: 'Активны',
      value: active,
      icon: CheckCircle2,
      color: 'bg-green-50 text-green-700 border-green-200',
      key: 'active',
    },
    {
      label: 'Требуют обновления',
      value: needsUpdate,
      icon: RefreshCw,
      color: 'bg-orange-50 text-orange-700 border-orange-200',
      key: 'needs_update',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {metrics.map((metric) => {
        const Icon = metric.icon;
        const isSelected = selectedStatus === metric.key;
        return (
          <Card
            key={metric.key}
            onClick={() => onStatusClick(metric.key)}
            className={`p-6 cursor-pointer transition-all border-2 ${
              isSelected ? 'ring-2 ring-blue-400' : ''
            } ${metric.color} hover:shadow-md`}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium opacity-75">{metric.label}</p>
                <p className="text-3xl font-bold mt-2" suppressHydrationWarning>
                  {metric.value}
                </p>
              </div>
              <Icon className="w-8 h-8 opacity-40" />
            </div>
          </Card>
        );
      })}
    </div>
  );
}
