import { NextRequest, NextResponse } from 'next/server'
import { armColdStart, isDevToolsEnabled } from '@/lib/dev-latency'

// Só desenvolvimento: faz a próxima chamada ao backend demorar, como o
// servidor gratuito acordando, para testar o aviso "servidor acordando".
export async function POST(request: NextRequest) {
  if (!isDevToolsEnabled()) {
    return NextResponse.json({ message: 'Not found' }, { status: 404 })
  }
  const ms = Math.min(
    Number(request.nextUrl.searchParams.get('ms') ?? 25_000) || 25_000,
    58_000
  )
  armColdStart(ms)
  return NextResponse.json({ armed: true, ms })
}
