/**
 * Minimal in-memory conversation state so the WhatsApp bot can ask
 * follow-up questions (e.g. maintenance category → description).
 *
 * Limits: state is per-process and lost on restart. When the app runs on
 * more than one instance (or once we need durable flows), swap this module
 * for Redis — the exported API is deliberately tiny.
 */

export type ConversationState =
  | 'maintenance_category'
  | 'maintenance_description'
  | 'payment_proof'

export interface Conversation {
  state: ConversationState
  data: Record<string, string>
  updatedAt: number
}

/** A flow is abandoned after this long without a reply. */
const TTL_MS = 30 * 60 * 1000
const MAX_ENTRIES = 10_000

const store = new Map<string, Conversation>()

export function getConversation(phone: string): Conversation | null {
  const conversation = store.get(phone)
  if (!conversation) return null

  if (Date.now() - conversation.updatedAt > TTL_MS) {
    store.delete(phone)
    return null
  }

  return conversation
}

export function setConversation(
  phone: string,
  state: ConversationState,
  data: Record<string, string> = {}
) {
  if (store.size >= MAX_ENTRIES) evictOldest()

  store.set(phone, { state, data, updatedAt: Date.now() })
}

export function clearConversation(phone: string) {
  store.delete(phone)
}

function evictOldest() {
  let oldestKey: string | null = null
  let oldestAt = Infinity

  for (const [key, value] of store) {
    if (value.updatedAt < oldestAt) {
      oldestAt = value.updatedAt
      oldestKey = key
    }
  }

  if (oldestKey) store.delete(oldestKey)
}

// Periodically drop expired flows so the map cannot grow forever.
const cleanup = setInterval(() => {
  const now = Date.now()
  for (const [key, value] of store) {
    if (now - value.updatedAt > TTL_MS) store.delete(key)
  }
}, TTL_MS)

// Do not keep the Node process alive just for cleanup.
cleanup.unref()
