import { NextRequest, NextResponse } from 'next/server'

const IBRONEVIK_AW_ROOT = process.env.NEXT_PUBLIC_IBRONEVIK_API_URL
const AW_TEMPLATE_URL = `${IBRONEVIK_AW_ROOT?.replace(/\/$/, '')}/api/v1/query/template/1/`

function log(prefix: string, ...args: unknown[]) {
  console.log(`[join-by-code ${prefix}]`, ...args)
}

export async function POST(request: NextRequest) {
  log('handler', 'method=POST')

  try {
    const body = await request.json().catch(() => ({}))
    const { c_id, code, token, u_hash, u_id } = body

    log(
      'handler',
      'body keys:',
      Object.keys(body),
      'c_id=',
      c_id,
      'code=',
      code,
      'token length=',
      token?.length,
      'u_hash length=',
      u_hash?.length,
      'u_id=',
      u_id
    )

    if (!c_id || !code || !token || !u_hash) {
      log('handler', '400 Missing c_id, code, token or u_hash')
      return NextResponse.json(
        {
          status: 'error',
          message: 'Missing c_id, code, token or u_hash',
          data: [],
        },
        { status: 400 }
      )
    }

    const cId = String(c_id).trim()
    const codeVal = String(code).trim()
    const dataPayload = { '{$c_id}': cId, '{$code}': codeVal }

    const bodyJson: Record<string, string> = {
      token: String(token),
      u_hash: String(u_hash),
      data: JSON.stringify(dataPayload),
    }
    if (u_id != null && u_id !== '') bodyJson.u_id = String(u_id)

    log(
      'aw',
      'Попытка 1: POST',
      AW_TEMPLATE_URL,
      'Content-Type: application/json',
      'bodyJson (без значений token/u_hash):',
      { ...bodyJson, token: '[REDACTED]', u_hash: '[REDACTED]' }
    )

    let response = await fetch(AW_TEMPLATE_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyJson),
    })

    log('aw', 'Попытка 1 ответ: HTTP', response.status, response.statusText)

    if (response.status === 401 || response.status === 404) {
      const dataStr = JSON.stringify(dataPayload)
      const formParams: Record<string, string> = {
        token: String(token),
        u_hash: String(u_hash),
        data: dataStr,
      }
      if (u_id != null && u_id !== '') formParams.u_id = String(u_id)

      log(
        'aw',
        'Попытка 2: POST',
        AW_TEMPLATE_URL,
        'Content-Type: application/x-www-form-urlencoded (т.к. получили',
        response.status + ')'
      )

      response = await fetch(AW_TEMPLATE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: new URLSearchParams(formParams).toString(),
      })

      log('aw', 'Попытка 2 ответ: HTTP', response.status, response.statusText)
    }

    const text = await response.text()
    log('aw', 'Тело ответа (length=', text?.length, '):', text?.slice(0, 500))

    let data: unknown
    try {
      data = text ? JSON.parse(text) : {}
    } catch (e) {
      log('handler', 'Не удалось распарсить ответ как JSON:', e instanceof Error ? e.message : e)
      return NextResponse.json(
        {
          status: 'error',
          message: response.statusText || 'Invalid response',
          data: [],
        },
        { status: response.status }
      )
    }

    log(
      'handler',
      'Итог: HTTP',
      response.status,
      'data.status=',
      (data as Record<string, unknown>)?.status,
      'data.code=',
      (data as Record<string, unknown>)?.code,
      'data.auth_error=',
      (data as Record<string, unknown>)?.auth_error,
      'data.data=',
      (data as Record<string, unknown>)?.data
    )

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('[join-by-code handler] Ошибка:', error)
    return NextResponse.json(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Internal error',
        data: [],
      },
      { status: 500 }
    )
  }
}
