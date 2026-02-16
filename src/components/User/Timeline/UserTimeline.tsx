'use client';

import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import styles from './UserTimeline.module.css';
import DurationPicker from './DurationPicker';
import AppFilter from './AppFilter';
import TimelineCanvas from './TimelineCanvas';
import { TActivitySummary, TWorkerStats } from '@/shared/types/office.types';

type TimelineSession = {
    app: string;
    start: Date;
    end: Date;
    type: 'productive' | 'neutral' | 'distracting';
};

type TimelineBlock = {
    device: string;
    sessions: TimelineSession[];
};

interface Props {
    user: TWorkerStats;
}

export default function UserTimeline({ user }: Props) {
    const t = useTranslations('userTimeline');

    const [selectedDuration, setSelectedDuration] = useState('1h');
    const [selectedAppTypes, setSelectedAppTypes] = useState(['productive', 'neutral', 'distracting']);

    const DURATION_OPTIONS = [
        { value: '15m', label: '15м' },
        { value: '30m', label: '30м' },
        { value: '1h', label: '1ч' },
        { value: '2h', label: '2ч' },
        { value: '3h', label: '3ч' },
        { value: '4h', label: '4ч' },
        { value: '6h', label: '6ч' },
        { value: '12h', label: '12ч' },
        { value: '24h', label: '24ч' },
        { value: '48h', label: '48ч' },
    ];

    const APP_TYPE_OPTIONS = [
        { value: 'productive', label: t('productive') },
        { value: 'neutral', label: t('neutral') },
        { value: 'distracting', label: t('distracting') },
    ];

    const normalizeSessions = (items: TActivitySummary[], fallbackType: TimelineSession['type']) => {
        return items
            .map((item) => {
                const start = new Date(item.start);
                const end = new Date(item.end);
                if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
                const [safeStart, safeEnd] = start <= end ? [start, end] : [end, start];
                return {
                    app: item.name,
                    start: safeStart,
                    end: safeEnd,
                    type: item.productivity || fallbackType || 'neutral',
                };
            })
            .filter(Boolean) as TimelineSession[];
    };

    const allApps = normalizeSessions(user?.appsActivity || [], 'neutral')
        .filter((item) => selectedAppTypes.includes(item.type));
    const allSites = normalizeSessions(user?.sitesActivity || [], 'neutral')
        .filter((item) => selectedAppTypes.includes(item.type));
    const durationToMinutes = (value: string) => {
        if (!value) return 60;
        const match = String(value).match(/^(\d+)(m|h)$/);
        if (!match) return 60;
        const num = Number(match[1]);
        const unit = match[2];
        return unit === 'h' ? num * 60 : num;
    };

    const windowMinutes = durationToMinutes(selectedDuration);
    const allSessions = [...allApps, ...allSites];
    const latestEnd = allSessions.reduce<Date | null>((acc, s) => {
        if (!s.end || Number.isNaN(s.end.getTime())) return acc;
        if (!acc || s.end > acc) return s.end;
        return acc;
    }, null);
    const windowTo = latestEnd || new Date();
    const windowFrom = new Date(windowTo.getTime() - windowMinutes * 60 * 1000);
    const stepMinutes = windowMinutes <= 60 ? 15 : windowMinutes <= 180 ? 30 : windowMinutes <= 720 ? 60 : 120;

    const filterSessionsByWindow = (sessions: TimelineSession[]) => {
        return sessions.filter((s) => {
            const start = s.start.getTime();
            const end = s.end.getTime();
            return end >= windowFrom.getTime() && start <= windowTo.getTime();
        });
    };

    const deviceActivityData = useMemo<TimelineBlock[]>(() => {
        const appSessions = filterSessionsByWindow(allApps);
        const siteSessions = filterSessionsByWindow(allSites);

        return [
            { device: t('appLabel') || 'App', sessions: appSessions },
            { device: t('siteLabel') || 'Site', sessions: siteSessions },
        ].filter((block) => block.sessions.length > 0);
    }, [allApps, allSites, windowFrom, windowTo, t]);


    return (
        <section className={styles.container}>
            <h2 className={styles.title}>{t('title')}</h2>

            <div className={styles.controls}>
                <DurationPicker
                    value={selectedDuration}
                    onChange={setSelectedDuration}
                    options={DURATION_OPTIONS}
                    label={t('selectDuration')}
                />
                <AppFilter
                    selected={selectedAppTypes}
                    onChange={setSelectedAppTypes}
                    options={APP_TYPE_OPTIONS}
                    label={t('filterApps')}
                />
            </div>

            <div className={styles.timeline}>
                {deviceActivityData.length === 0 ? (
                    <div className={styles.emptyState}>{t('noData')}</div>
                ) : (
                    <TimelineCanvas
                        data={deviceActivityData}
                        from={windowFrom}
                        to={windowTo}
                        stepMinutes={stepMinutes}
                    />
                )}
            </div>
        </section>
    );
}
