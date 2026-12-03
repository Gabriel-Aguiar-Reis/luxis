import { loadMessages } from './load-messages'

export async function getMessages(locale: string) {
  try {
    return await loadMessages(locale)
  } catch (_e) {
    throw new Error(`Could not load messages for locale: ${locale}`)
  }
}
