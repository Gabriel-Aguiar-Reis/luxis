type Messages = Record<string, unknown>

/** Carrega `messages/<locale>.json`. */
export async function loadMessages(locale: string): Promise<Messages> {
  return (await import(`../../messages/${locale}.json`)).default as Messages
}
