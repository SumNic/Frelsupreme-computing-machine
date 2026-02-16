'use client'

import Link from 'next/link'

export default function NotFound() {
  return (
    <div
      style={{
        padding: '2rem',
        textAlign: 'center',
        minHeight: '50vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '1rem',
      }}
    >
      <h1 style={{ fontSize: '1.5rem', fontWeight: 600 }}>404 — страница не найдена</h1>
      <p>Такого адреса нет или он был удалён.</p>
      <Link href="/" style={{ color: 'var(--color-primary, #2563eb)', textDecoration: 'underline' }}>
        На главную
      </Link>
    </div>
  )
}
