import { NextRequest, NextResponse } from 'next/server'
import { DOMAIN } from '@/shared/constants'

export async function POST(request: NextRequest) {
  try {
    const bodyData = await request.json().catch(() => ({}))

    // Бэкенд GFPS ожидает JSON (token/u_hash в теле), иначе возвращает "unauthorized access"
    const bodyStr =
      typeof bodyData === 'object' && bodyData !== null
        ? JSON.stringify(bodyData)
        : typeof bodyData === 'string'
          ? bodyData
          : '{}'

    if (!DOMAIN) {
      return NextResponse.json(
        {
          error: 'Internal Server Error',
          message: 'NEXT_PUBLIC_GFPS_API_URL is not configured',
        },
        { status: 500 }
      )
    }

    const response = await fetch(`${DOMAIN}/0/user`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: bodyStr,
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Error fetching from backend: ${response.status} ${response.statusText}`, errorText)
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

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url)
    const u_id = searchParams.get('u_id')

    const endpoint = u_id ? `${DOMAIN}/0/user/${u_id}` : `${DOMAIN}/0/users`

    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Error fetching from backend: ${response.status} ${response.statusText}`, errorText)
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

export async function PUT(request: NextRequest) {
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

    const bodyData = await request.json().catch(() => ({}))
    const bodyStr = JSON.stringify(bodyData)

    const response = await fetch(`${DOMAIN}/0/user`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: bodyStr,
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Error fetching from backend: ${response.status} ${response.statusText}`, errorText)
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

export async function DELETE(request: NextRequest) {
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

    const bodyData = await request.json().catch(() => ({}))
    const bodyStr = JSON.stringify(bodyData)

    const response = await fetch(`${DOMAIN}/0/user`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      body: bodyStr,
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Error fetching from backend: ${response.status} ${response.statusText}`, errorText)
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
