'use client';

import { useRef, useEffect } from 'react';
import styles from './TimelineCanvas.module.css';

type SessionType = 'productive' | 'neutral' | 'distracting';

type TimelineSession = {
    app: string;
    start: Date;
    end: Date;
    type: SessionType;
};

type TimelineBlock = {
    device: string;
    sessions: TimelineSession[];
};

interface Props {
    data?: TimelineBlock[];
    from: Date;
    to: Date;
    stepMinutes?: number;
}

const COLOR_MAP: Record<SessionType, string> = {
    productive: '#2ecc71',
    neutral: '#bdc3c7',
    distracting: '#e74c3c',
};

function formatTimeLabel(date: Date) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getTimeGrid(from: Date, to: Date, stepMinutes: number) {
    const grid: Date[] = [];
    const current = new Date(from.getTime());
    while (current <= to) {
        grid.push(new Date(current.getTime()));
        current.setMinutes(current.getMinutes() + stepMinutes);
    }
    return grid;
}

export default function TimelineCanvas({ data = [], from, to, stepMinutes = 60 }: Props) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        if (!from || !to || !canvasRef.current) return;

        const canvas = canvasRef.current;

        const labelWidth = 140;       // отступ слева под названия
        const rightPadding = 260;     // запас справа под длинные названия
        const width = 1200 + rightPadding;
        const rowHeight = 34;
        const rowGap = 8;
        const topOffset = 30;
        const totalRows = data.reduce((sum, block) => sum + (block.sessions?.length || 0), 0);
        const totalHeight = Math.max(totalRows, 1) * (rowHeight + rowGap) + topOffset;

        canvas.width = width;
        canvas.height = totalHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, width, totalHeight);

        const totalMs = new Date(to).getTime() - new Date(from).getTime();
        const timelineWidth = width - labelWidth - rightPadding;

        // Сетка времени
        const timeGrid = getTimeGrid(from, to, stepMinutes);
        ctx.strokeStyle = '#ddd';
        ctx.fillStyle = '#666';
        ctx.font = '12px sans-serif';
        ctx.textAlign = 'center';

        timeGrid.forEach((time) => {
            const x = labelWidth + ((time.getTime() - from.getTime()) / totalMs) * timelineWidth;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, totalHeight);
            ctx.stroke();
            ctx.fillText(formatTimeLabel(time), x, 20);
        });

        // Рендер данных устройств
        let rowIndex = 0;
        data.forEach((deviceBlock) => {
            const { device, sessions } = deviceBlock;

            sessions.forEach((item) => {
                const baseY = topOffset + rowIndex * (rowHeight + rowGap);
                rowIndex += 1;

                // Название устройства (на каждой строке)
                ctx.fillStyle = '#000';
                ctx.font = 'bold 12px sans-serif';
                ctx.textAlign = 'left';
                ctx.textBaseline = 'middle';
                ctx.fillText(device, 6, baseY + rowHeight / 2);

                const start = new Date(item.start);
                const end = new Date(item.end);

                const drawStart = start < from ? from : start;
                const drawEnd = end > to ? to : end;

                const xStart = labelWidth + ((drawStart.getTime() - from.getTime()) / totalMs) * timelineWidth;
                const xEnd = labelWidth + ((drawEnd.getTime() - from.getTime()) / totalMs) * timelineWidth;
                const barWidth = Math.max(2, xEnd - xStart);

                ctx.fillStyle = COLOR_MAP[item.type] || '#999';
                ctx.fillRect(xStart, baseY, barWidth, rowHeight);

                // Название приложения
                ctx.fillStyle = '#000';
                ctx.font = '12px sans-serif';
                ctx.textAlign = 'left';
                ctx.fillText(item.app, xStart + 6, baseY + rowHeight / 2 + 4);
            });
        });
    }, [data, from, to, stepMinutes]);


    return (
        <div className={styles.canvasWrapper}>
            <canvas
                ref={canvasRef}

                className={styles.canvas}
            />
        </div>
    );
}
