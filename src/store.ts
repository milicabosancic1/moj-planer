import type { Item } from './types'

/** Isto sučelje za čuvanje na uređaju i u Firebase-u. */
export interface Store {
  subscribe(next: (items: Item[]) => void, fail: (message: string) => void): () => void
  put(item: Item): Promise<void>
  remove(id: string): Promise<void>
}

const KEY = 'moj-planer'

export const readLocal = (): Item[] => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}
export const clearLocal = () => localStorage.removeItem(KEY)

export const localStore = (): Store => {
  const listeners = new Set<(items: Item[]) => void>()
  const save = (items: Item[]) => {
    localStorage.setItem(KEY, JSON.stringify(items))
    listeners.forEach(l => l(items))
  }
  return {
    subscribe(next) {
      const onStorage = (e: StorageEvent) => e.key === KEY && next(readLocal())
      listeners.add(next)
      addEventListener('storage', onStorage)
      next(readLocal())
      return () => {
        listeners.delete(next)
        removeEventListener('storage', onStorage)
      }
    },
    async put(item) {
      save([...readLocal().filter(i => i.id !== item.id), item])
    },
    async remove(id) {
      save(readLocal().filter(i => i.id !== id))
    },
  }
}

const PLAIN = ['task', 'routine', 'flow', 'goal', 'project', 'note', 'wish', 'entry', 'transfer', 'category', 'bill', 'trip', 'chore', 'shop', 'workout', 'session', 'dish', 'repeat', 'saving', 'course', 'exam']
/** Provera pre učitavanja rezervne kopije. */
export const isItem = (x: unknown): x is Item => {
  const i = x as Item
  if (!i || typeof i.id !== 'string' || !/^[\w-]{1,100}$/.test(i.id)) return false
  const map = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v)
  if (i.kind === 'settings') return i.id === 'settings'
  if (i.kind === 'day' || i.kind === 'week') return typeof i.date === 'string' && map(i.done)
  if (i.kind === 'menu') return typeof i.date === 'string' && map(i.meals)
  if (i.kind === 'steps') return typeof i.date === 'string' && typeof i.count === 'number'
  if (i.kind === 'weight') return typeof i.date === 'string' && typeof i.kg === 'number'
  if (i.kind === 'year') return typeof i.year === 'number' && map(i.months)
  if (!PLAIN.includes(i.kind) || typeof i.title !== 'string' || typeof i.created !== 'string') return false
  if ('steps' in i || ['goal', 'project', 'flow', 'trip', 'workout', 'exam'].includes(i.kind)) {
    if (!Array.isArray((i as { steps?: unknown }).steps)) return false
  }
  if (i.kind === 'session') return typeof i.date === 'string' && map(i.ticks) && map(i.results)
  if (i.kind === 'dish') return typeof i.ingredients === 'string'
  if (i.kind === 'routine' || i.kind === 'flow' || i.kind === 'workout') return Array.isArray(i.days)
  if (i.kind === 'repeat') return Array.isArray(i.days) && typeof i.from === 'string' && ['day', 'week', 'month', 'year'].includes(i.freq)
  if (i.kind === 'saving') return typeof i.target === 'number'
  if (i.kind === 'entry') return typeof i.amount === 'number' && typeof i.date === 'string'
  if (i.kind === 'transfer') return typeof i.out === 'number' && typeof i.in === 'number' && typeof i.date === 'string'
  if (i.kind === 'bill') return typeof i.amount === 'number' && map(i.paid)
  if (i.kind === 'chore') return typeof i.every === 'number'
  return true
}
