import { redirect } from 'next/navigation'
import { routing } from '@/lib/i18n/routing'

// Link do e-mail de nova senha (EMAIL_RESET_PASSWORD_URL/<token>) não tem idioma
export default async function ResetPasswordTokenRedirect({
  params
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  redirect(
    `/${routing.defaultLocale}/reset-password/${encodeURIComponent(token)}`
  )
}
