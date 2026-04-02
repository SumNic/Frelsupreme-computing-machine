import { NextRequest, NextResponse } from 'next/server'

const IBRONEVIK_AW_ROOT = process.env.NEXT_PUBLIC_IBRONEVIK_API_URL
const TRIP_API_URL = `${IBRONEVIK_AW_ROOT?.replace(/\/$/, '')}/api/v1/trip`

// Токен и хэш для системных запросов (получение всех ролей)
const SYSTEM_TOKEN = process.env.SYSTEM_TOKEN
const SYSTEM_U_HASH = process.env.SYSTEM_U_HASH

export type TRole = {
  id: string
  name: string
  description?: string
  data?: unknown[]
}

/**
 * Прокси для управления ролями через рейсы (trip)
 * POST /api/role - создание роли (рейса с данными)
 * GET /api/role?t_id=xxx - получение роли
 * GET /api/role?list - получение всех ролей
 * PUT /api/role - обновление роли
 * DELETE /api/role?t_id=xxx - удаление роли (отмена рейса)
 */

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const { token, u_hash, u_id, data } = body

    if (!token || !u_hash) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Missing token or u_hash',
        },
        { status: 400 }
      )
    }

    // Формируем данные для создания рейса
    const tripData = {
      t_start_datetime: 'now', // обязательное поле
      ...(data || {}),
    }

    const formParams: Record<string, string> = {
      token,
      u_hash,
      data: JSON.stringify(tripData),
    }
    if (u_id) formParams.u_id = String(u_id)

    const response = await fetch(TRIP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: new URLSearchParams(formParams).toString(),
    })

    const text = await response.text()
    let responseData
    try {
      responseData = text ? JSON.parse(text) : {}
    } catch (e) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Invalid response from backend',
        },
        { status: response.status }
      )
    }

    if (!response.ok) {
      return NextResponse.json(responseData, { status: response.status })
    }

    return NextResponse.json(responseData)
  } catch (error) {
    console.error('[role POST handler] Error:', error)
    return NextResponse.json(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Internal error',
      },
      { status: 500 }
    )
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const t_id = searchParams.get('t_id')
    const list = searchParams.get('list')

    // GET /api/role/list - получение всех ролей через /trip/now
    if (list !== null) {
      if (!SYSTEM_TOKEN || !SYSTEM_U_HASH) {
        return NextResponse.json(
          {
            status: 'error',
            message: 'SYSTEM_TOKEN or SYSTEM_U_HASH is not configured',
          },
          { status: 500 }
        )
      }

      const TRIP_NOW_URL = `${IBRONEVIK_AW_ROOT?.replace(/\/$/, '')}/api/v1/trip/now`

      const formParams: Record<string, string> = {
        token: SYSTEM_TOKEN,
        u_hash: SYSTEM_U_HASH,
      }

      const response = await fetch(TRIP_NOW_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: new URLSearchParams(formParams).toString(),
      })

      const text = await response.text()

      let responseData
      try {
        responseData = text ? JSON.parse(text) : {}
      } catch (e) {
        return NextResponse.json(
          {
            status: 'error',
            message: 'Invalid response from backend',
          },
          { status: response.status }
        )
      }

      if (!response.ok) {
        return NextResponse.json(responseData, { status: response.status })
      }

      // Фильтруем только рейсы с данными ролей
      const trips = responseData?.data?.trip || {}
      const roles: TRole[] = []

      Object.keys(trips).forEach(tripId => {
        const trip = trips[tripId]
        const tOptions = trip?.t_options as Record<string, unknown> | undefined
        const roleData = tOptions?.role_data as { name?: string; description?: string; data?: unknown[] } | undefined
        if (roleData?.name) {
          roles.push({
            id: tripId,
            name: roleData.name,
            description: roleData.description,
            data: roleData.data,
          })
        }
      })

      return NextResponse.json({
        status: 'success',
        data: {
          roles,
        },
      })
    }

    // GET /api/role?t_id=xxx - получение конкретной роли
    if (!t_id) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Missing t_id parameter',
        },
        { status: 400 }
      )
    }

    const token = searchParams.get('token') || ''
    const u_hash = searchParams.get('u_hash') || ''

    const TRIP_API_URL = `${IBRONEVIK_AW_ROOT?.replace(/\/$/, '')}/api/v1/trip/${t_id}`

    const formParams: Record<string, string> = {}
    if (token) formParams.token = token
    if (u_hash) formParams.u_hash = u_hash

    const response = await fetch(TRIP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: Object.keys(formParams).length > 0 ? new URLSearchParams(formParams).toString() : undefined,
    })

    const text = await response.text()
    let responseData
    try {
      responseData = text ? JSON.parse(text) : {}
    } catch (e) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Invalid response from backend',
        },
        { status: response.status }
      )
    }

    if (!response.ok) {
      return NextResponse.json(responseData, { status: response.status })
    }

    return NextResponse.json(responseData)
  } catch (error) {
    console.error('[role GET handler] Error:', error)
    return NextResponse.json(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Internal error',
      },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const t_id = searchParams.get('t_id')

    if (!t_id) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Missing t_id parameter',
        },
        { status: 400 }
      )
    }

    const body = await request.json().catch(() => ({}))
    const { token, u_hash, data } = body

    if (!token || !u_hash) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Missing token or u_hash',
        },
        { status: 400 }
      )
    }

    const IBRONEVIK_AW_ROOT = process.env.NEXT_PUBLIC_IBRONEVIK_API_URL
    const TRIP_API_URL = `${IBRONEVIK_AW_ROOT?.replace(/\/$/, '')}/api/v1/trip/${t_id}`

    const formParams: Record<string, string> = {
      token,
      u_hash,
      data: JSON.stringify(data),
    }

    const response = await fetch(TRIP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: new URLSearchParams(formParams).toString(),
    })

    const text = await response.text()
    let responseData
    try {
      responseData = text ? JSON.parse(text) : {}
    } catch (e) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Invalid response from backend',
        },
        { status: response.status }
      )
    }

    if (!response.ok) {
      return NextResponse.json(responseData, { status: response.status })
    }

    return NextResponse.json(responseData)
  } catch (error) {
    console.error('[role PUT handler] Error:', error)
    return NextResponse.json(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Internal error',
      },
      { status: 500 }
    )
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const t_id = searchParams.get('t_id')

    if (!t_id) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Missing t_id parameter',
        },
        { status: 400 }
      )
    }

    const token = searchParams.get('token') || ''
    const u_hash = searchParams.get('u_hash') || ''

    if (!token || !u_hash) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Missing token or u_hash',
        },
        { status: 400 }
      )
    }

    // Отмена рейса через set_cancel_state
    const IBRONEVIK_AW_ROOT = process.env.NEXT_PUBLIC_IBRONEVIK_API_URL
    const CANCEL_API_URL = `${IBRONEVIK_AW_ROOT?.replace(/\/$/, '')}/api/v1/booking/set_cancel_state`

    // Сначала нужно найти поездку, связанную с этим рейсом
    // Для простоты просто удаляем t_options через редактирование
    const TRIP_API_URL = `${IBRONEVIK_AW_ROOT?.replace(/\/$/, '')}/api/v1/trip/${t_id}`

    const formParams: Record<string, string> = {
      token,
      u_hash,
      data: JSON.stringify({
        t_options: [['-', ['role_data']]], // Удаляем данные роли
      }),
    }

    const response = await fetch(TRIP_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: new URLSearchParams(formParams).toString(),
    })

    const text = await response.text()
    let responseData
    try {
      responseData = text ? JSON.parse(text) : {}
    } catch (e) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Invalid response from backend',
        },
        { status: response.status }
      )
    }

    if (!response.ok) {
      return NextResponse.json(responseData, { status: response.status })
    }

    return NextResponse.json(responseData)
  } catch (error) {
    console.error('[role DELETE handler] Error:', error)
    return NextResponse.json(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Internal error',
      },
      { status: 500 }
    )
  }
}
