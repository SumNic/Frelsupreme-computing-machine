import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  let u_email = ''
  const contentType = req.headers.get('content-type') || ''

  try {
    if (contentType.includes('application/json')) {
      const body = await req.json()
      u_email = String(body?.u_email || '')
    } else {
      const formData = await req.formData()
      u_email = String(formData.get('u_email') || '')
    }
  } catch {
    // ignore parse errors and fall through to validation
  }

  if (!u_email) {
    return NextResponse.json(
      { code: '400', status: 'error', message: 'u_email is required' },
      { status: 400 }
    )
  }

  const body = new URLSearchParams({ u_email })

  const res = await fetch('https://ibronevik.ru/taxi/api/v1/remind/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body
  })

  const data = await res.json().catch(() => ({}))
  return NextResponse.json(data, { status: res.status })
}
