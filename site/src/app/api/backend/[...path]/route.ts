import { type NextRequest, NextResponse } from 'next/server'

// Lido a cada requisição (não congela no build).
function backendUrl() {
  return (process.env.BACKEND_URL ?? 'http://localhost:3000').replace(
    /\/+$/,
    ''
  )
}

const UPSTREAM_TIMEOUT_MS = 15000

// O site só fala com a API pública: nunca vira proxy do painel.
const ALLOWED_PREFIX = 'public/v1/'

type RouteParams = { params: Promise<{ path: string[] }> }

function notFound() {
  return NextResponse.json({ message: 'Não encontrado.' }, { status: 404 })
}

// Repassa a requisição do navegador ao backend (método, query, corpo,
// content-type e cookie do próprio site) e devolve status, content-type e
// set-cookie. Não lê nem anexa o cookie/token do admin.
async function proxy(request: NextRequest, { params }: RouteParams) {
  const { path } = await params
  const relative = path.map(encodeURIComponent).join('/')

  // O Next já decodifica os segmentos (%2F vira "/" dentro de um só segmento):
  // rejeita qualquer segmento que possa mudar o caminho após a normalização.
  if (
    !`${path.join('/')}/`.startsWith(ALLOWED_PREFIX) ||
    path.some(
      (segment) =>
        segment === '' ||
        segment === '.' ||
        segment === '..' ||
        /[/\\%]/.test(segment)
    )
  ) {
    return notFound()
  }

  // Garantia final: a URL montada continua dentro de /public/v1/.
  const target = new URL(`${backendUrl()}/${relative}${request.nextUrl.search}`)
  if (!target.pathname.startsWith(`/${ALLOWED_PREFIX}`)) {
    return notFound()
  }

  const body = ['GET', 'HEAD'].includes(request.method)
    ? undefined
    : await request.text()
  const headers: Record<string, string> = {}
  const contentType = request.headers.get('content-type')
  const cookie = request.headers.get('cookie')

  if (body && contentType) {
    headers['content-type'] = contentType
  }

  if (cookie) {
    headers.cookie = cookie
  }

  let backendResponse: Response
  try {
    backendResponse = await fetch(target.toString(), {
      method: request.method,
      headers,
      body,
      cache: 'no-store',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
    })
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return NextResponse.json(
      {
        message: timedOut
          ? 'O servidor demorou para responder. Tente de novo.'
          : 'Não foi possível falar com o servidor. Tente de novo.'
      },
      { status: timedOut ? 504 : 502 }
    )
  }

  const responseHeaders = new Headers()
  const responseType = backendResponse.headers.get('content-type')

  if (responseType) {
    responseHeaders.set('content-type', responseType)
  }

  for (const cookieValue of backendResponse.headers.getSetCookie()) {
    responseHeaders.append('set-cookie', cookieValue)
  }

  if (backendResponse.status === 204 || backendResponse.status === 304) {
    return new NextResponse(null, {
      status: backendResponse.status,
      headers: responseHeaders
    })
  }

  return new NextResponse(await backendResponse.arrayBuffer(), {
    status: backendResponse.status,
    headers: responseHeaders
  })
}

export async function GET(request: NextRequest, context: RouteParams) {
  return proxy(request, context)
}

export async function POST(request: NextRequest, context: RouteParams) {
  return proxy(request, context)
}

export async function PUT(request: NextRequest, context: RouteParams) {
  return proxy(request, context)
}

export async function PATCH(request: NextRequest, context: RouteParams) {
  return proxy(request, context)
}

export async function DELETE(request: NextRequest, context: RouteParams) {
  return proxy(request, context)
}
