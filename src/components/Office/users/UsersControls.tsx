'use client';

import { useTranslations } from 'next-intl';
import TableControls from '@/components/common/TableControls';
import { useState } from 'react';
import CategoryLabel from '../../common/CategoryLabel';

type StatusValue = 'online' | 'idle' | 'offline'

import type { TFilters } from './users.types'

type UsersControlsProps = {
  onSearch?: (value: string) => void
  onFilterChange?: (value: TFilters) => void
  onExport?: () => void
}

export default function UsersControls({ onSearch, onFilterChange, onExport }: UsersControlsProps) {
  const t = useTranslations("UsersTable");

  const [searchValue, setSearchValue] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusValue | ''>('');
  const [timeFrom, setTimeFrom] = useState('');
  const [timeTo, setTimeTo] = useState('');

  const handleSearchChange = (value: string) => {
    setSearchValue(value);
    onSearch?.(value);
  };

  const applyFilters = () => {
    onFilterChange?.({
      status: statusFilter,
      timeFrom: timeFrom !== '' ? timeFrom : null,
      timeTo: timeTo !== '' ? timeTo : null,
    });
  };

  const resetFilters = () => {
    setStatusFilter('');
    setTimeFrom('');
    setTimeTo('');
    onFilterChange?.({ status: '', timeFrom: null, timeTo: null });
  };

  return (
    <TableControls<StatusValue>
      search={{
        value: searchValue,
        onChange: handleSearchChange,
        placeholder: t('tableSearchUsers'),
      }}
      showFilters={true}
      showExport={true}
      onExport={onExport}
      filters={[
        {
          key: 'status',
          label: t('status'),
          type: 'select',
          value: statusFilter,
          onChange: setStatusFilter,
          options: [
            { label: t('online'), value: 'online' },
            { label: t('idle'), value: 'idle' },
            { label: t('offline'), value: 'offline' },
          ],
        },
        {
          key: 'timeFrom',
          label: t('activeTimeFrom'),
          type: 'datetime-local',
          value: timeFrom,
          onChange: setTimeFrom,
        },
        {
          key: 'timeTo',
          label: t('activeTimeTo'),
          type: 'datetime-local',
          value: timeTo,
          onChange: setTimeTo,
        },
      ]}
      onApplyFilters={applyFilters}
      onResetFilters={resetFilters}
    />
  );
}
