import { NextRequest, NextResponse } from 'next/server'
import { DOMAIN, Endpoints } from '@/shared/constants'

export async function POST(request: NextRequest) {
  try {
    if (!DOMAIN) {
      return NextResponse.json(
        {
          error: 'Internal Server Error',
          message: 'NEXT_PUBLIC_GFPS_API_URL is not configured',
        },
        { status: 500 }
      )
    }

    const API_URL = DOMAIN + Endpoints.buckets
    const bodyData = await request.json().catch(() => ({}))

    // Преобразуем объект в x-www-form-urlencoded
    const formBody = new URLSearchParams()

    if (typeof bodyData === 'object' && bodyData !== null) {
      for (const [key, value] of Object.entries(bodyData)) {
        if (value === undefined || value === null) continue

        // если объект — сериализуем в JSON
        if (typeof value === 'object') {
          formBody.append(key, JSON.stringify(value))
        } else {
          formBody.append(key, String(value))
        }
      }
    }

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formBody.toString(),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Error fetching from backend: ${response.statusText}`, errorText)
      return NextResponse.json(
        {
          error: 'Failed to fetch from backend',
          message: errorText || response.statusText,
        },
        { status: response.status }
      )
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    console.error('Internal Server Error:', error)
    const errorMessage = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      {
        error: 'Internal Server Error',
        message: errorMessage,
      },
      { status: 500 }
    )
  }
}
