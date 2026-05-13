import { NextRequest, NextResponse } from 'next/server'
import { DOMAIN } from '@/shared/constants'

export async function PUT(request: NextRequest, { params }: {params: Promise<{id: string}>}) {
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

    const { id } = await params;

    const bodyData = await request.json().catch(() => ({}))
    const bodyStr = JSON.stringify(bodyData)

    const response = await fetch(`${DOMAIN}/1/manager/users/${id}`, {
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

export async function DELETE(request: NextRequest, { params }: {params: Promise<{id: string}>}) {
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

    const { id } = await params;

    const bodyData = await request.json().catch(() => ({}))
    const bodyStr = JSON.stringify(bodyData)

    const response = await fetch(`${DOMAIN}/1/manager/users/${id}`, {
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
