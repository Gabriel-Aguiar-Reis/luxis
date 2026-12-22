import { NextRequest, NextResponse } from 'next/server'
import { backendUrl, clientIpHeaders } from '@/lib/backend-server'

export async function POST(request: NextRequest) {
  try {
    const { token, password } = await request.json()

    if (!token || !password) {
      return NextResponse.json(
        { message: 'Token e senha são obrigatórios' },
        { status: 400 }
      )
    }

    const response = await fetch(`${backendUrl()}/auth/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...clientIpHeaders(request)
      },
      body: JSON.stringify({ token, newPassword: password })
    })

    if (!response.ok) {
      return NextResponse.json(
        { message: 'Erro ao processar solicitação' },
        { status: response.status }
      )
    }

    return NextResponse.json(
      { message: 'Senha redefinida com sucesso' },
      { status: 200 }
    )
  } catch (error) {
    console.error('Erro ao processar redefinição de senha:', error)
    return NextResponse.json(
      { message: 'Erro ao processar solicitação' },
      { status: 500 }
    )
  }
}
