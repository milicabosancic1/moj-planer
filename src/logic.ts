import type {
  Bill, Category, Chore, Day, Dish, Entry, Flow, Goal, Item, Menu, Note, Routine, Session, Settings, Slot, Shop, Step, Task, Transfer, Trip, WalletId, Week, Weight, Wish, Workout, Year,
} from './types'
import { addDays, weekday } from './dates'

export const uid = () =>
  crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

export const step = (title: string): Step => ({ id: uid(), title, done: false })

/** '14:30 zubar' → vreme 14:30, naslov 'zubar'. */
export const parseQuick = (raw: string): { title: string; time: string | null } => {
  const text = raw.trim()
  const m = /^([01]?\d|2[0-3])[:.]([0-5]\d)\s+(.+)$/.exec(text)
  return m ? { time: `${m[1].padStart(2, '0')}:${m[2]}`, title: m[3] } : { time: null, title: text }
}

/** '1.250,50' i '1250.5' → broj; null ako nije iznos. */
export const parseAmount = (raw: string): number | null => {
  let s = raw.replace(/\s/g, '')
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  return /^\d+(\.\d+)?$/.test(s) ? Math.round(Number(s) * 100) / 100 : null
}
/** '450 pekara' ili 'pekara 450' → trošak. */
export const parseExpense = (raw: string): { title: string; amount: number } | null => {
  const words = raw.trim().split(/\s+/)
  for (const i of [0, words.length - 1]) {
    const amount = parseAmount(words[i])
    if (amount) return { amount, title: words.filter((_, k) => k !== i).join(' ') || 'Trošak' }
  }
  return null
}

const base = (title: string, created: string) => ({ id: uid(), title, created })
/** Prazna stavka svake vrste, spremna za formu. */
export const make = {
  task: (title: string, today: string, p: Partial<Task> = {}): Task => ({
    ...base(title, today), kind: 'task', note: '', date: null, time: null, done: false, goalId: null, stepId: null, ...p,
  }),
  routine: (title: string, today: string): Routine => ({ ...base(title, today), kind: 'routine', days: [0, 1, 2, 3, 4, 5, 6], time: null }),
  flow: (title: string, today: string, steps: string[] = [], time: string | null = null): Flow => ({
    ...base(title, today), kind: 'flow', days: [0, 1, 2, 3, 4, 5, 6], time, steps: steps.map(step),
  }),
  goal: (kind: 'goal' | 'project', today: string): Goal => ({
    ...base('', today), kind, why: '', due: null, steps: [], done: false, waiting: false,
  }),
  note: (title: string, today: string): Note => ({ ...base(title, today), kind: 'note', body: '', pinned: false }),
  wish: (title: string, today: string): Wish => ({ ...base(title, today), kind: 'wish', done: null }),
  entry: (title: string, today: string, p: Partial<Entry> = {}): Entry => ({
    ...base(title, today), kind: 'entry', flow: 'out', amount: 0, date: today, category: null, wallet: 'card', ...p,
  }),
  transfer: (today: string, date = today): Transfer => ({ ...base('Prebacivanje', today), kind: 'transfer', date, from: 'card', to: 'cash', out: 0, in: 0 }),
  category: (title: string, today: string): Category => ({ ...base(title, today), kind: 'category', limit: null }),
  bill: (title: string, today: string): Bill => ({ ...base(title, today), kind: 'bill', amount: 0, day: 15, paid: {}, paidFrom: {}, wallet: 'card', category: null }),
  trip: (title: string, today: string): Trip => ({ ...base(title, today), kind: 'trip', from: null, to: null, note: '', steps: [] }),
  chore: (title: string, today: string, every = 7): Chore => ({ ...base(title, today), kind: 'chore', every, last: null }),
  workout: (title: string, today: string): Workout => ({ ...base(title, today), kind: 'workout', days: [], time: null, steps: [] }),
  session: (title: string, today: string, date = today): Session => ({
    ...base(title, today), kind: 'session', workout: null, date, minutes: null, note: '', done: true, ticks: {}, results: {},
  }),
  dish: (title: string, today: string): Dish => ({ ...base(title, today), kind: 'dish', ingredients: '' }),
  shop: (title: string, today: string): Shop => ({ ...base(title, today), kind: 'shop', done: false }),
}

export interface Data {
  tasks: Task[]
  routines: Routine[]
  flows: Flow[]
  goals: Goal[]
  projects: Goal[]
  notes: Note[]
  wishes: Wish[]
  entries: Entry[]
  transfers: Transfer[]
  categories: Category[]
  bills: Bill[]
  trips: Trip[]
  chores: Chore[]
  shops: Shop[]
  workouts: Workout[]
  /** Najnoviji prvi. */
  sessions: Session[]
  dishes: Dish[]
  menus: Map<string, Menu>
  /** Po datumu, najstarije prvo. */
  weights: Weight[]
  days: Map<string, Day>
  weeks: Map<string, Week>
  years: Map<number, Year>
  settings: Settings
}
const DEFAULTS: Settings = {
  id: 'settings', kind: 'settings', name: '', rate: 117, start: { cash: 0, card: 0, stash: 0 }, targetKg: null,
}
export const split = (items: Item[]): Data => {
  const of = <T extends Item>(kind: T['kind']) => items.filter((i): i is T => i.kind === kind)
  type B = { created: string; id: string }
  const old = (a: B, b: B) => a.created.localeCompare(b.created) || a.id.localeCompare(b.id)
  const by = <T extends B>(key: (x: T) => string) => (a: T, b: T) => key(a).localeCompare(key(b)) || old(a, b)
  const time = (x: Routine | Flow) => x.time ?? '99'
  const due = (x: Goal) => x.due ?? '9999'
  return {
    tasks: of<Task>('task').sort(old),
    routines: of<Routine>('routine').sort(by<Routine>(time)),
    flows: of<Flow>('flow').sort(by<Flow>(time)),
    goals: of<Goal>('goal').sort(by(due)),
    projects: of<Goal>('project').sort(by(due)),
    notes: of<Note>('note').sort((a, b) => Number(b.pinned) - Number(a.pinned) || old(b, a)),
    wishes: of<Wish>('wish').sort(old),
    entries: of<Entry>('entry').sort((a, b) => b.date.localeCompare(a.date) || old(b, a)),
    transfers: of<Transfer>('transfer').sort((a, b) => b.date.localeCompare(a.date) || old(b, a)),
    categories: of<Category>('category').sort(by(c => c.title)),
    bills: of<Bill>('bill').sort((a, b) => a.day - b.day || old(a, b)),
    trips: of<Trip>('trip').sort(by(t => t.from ?? '9999')),
    chores: of<Chore>('chore').sort(by(c => choreDue(c) ?? '')),
    shops: of<Shop>('shop').sort(old),
    workouts: of<Workout>('workout').sort(old),
    sessions: of<Session>('session').sort((a, b) => b.date.localeCompare(a.date) || old(b, a)),
    dishes: of<Dish>('dish').sort(by(x => x.title.toLowerCase())),
    menus: new Map(of<Menu>('menu').map(x => [x.date, x])),
    weights: of<Weight>('weight').sort((a, b) => a.date.localeCompare(b.date)),
    days: new Map(of<Day>('day').map(d => [d.date, d])),
    weeks: new Map(of<Week>('week').map(w => [w.date, w])),
    years: new Map(of<Year>('year').map(y => [y.year, y])),
    settings: { ...DEFAULTS, ...of<Settings>('settings')[0] },
  }
}

const onDay = (r: Routine | Flow | Workout, date: string) => r.created <= date && r.days.includes(weekday(date))
export const routineOn = onDay
export const routineDone = (d: Data, r: Routine, date: string) => !!d.days.get(date)?.done[r.id]
export const flowKey = (f: Flow, s: Step) => `${f.id}:${s.id}`
export const flowStepDone = (d: Data, f: Flow, s: Step, date: string) => !!d.days.get(date)?.done[flowKey(f, s)]
export const flowDone = (d: Data, f: Flow, date: string) =>
  f.steps.length > 0 && f.steps.every(s => flowStepDone(d, f, s, date))

/** Zapis treninga za dan; ako ga još nema, prazan. */
export const sessionFor = (d: Data, w: Workout, date: string): Session => {
  const id = `trening-${w.id}-${date}`
  return d.sessions.find(s => s.id === id)
    ?? { ...make.session(w.title, date), id, workout: w.id, done: false }
}
/** Poslednji upisan rezultat za vežbu pre datog dana. */
export const lastResult = (d: Data, stepId: string, before: string) =>
  d.sessions.find(s => s.date < before && s.results[stepId])?.results[stepId]

export const SLOTS: { id: Slot; label: string }[] = [
  { id: 'dorucak', label: 'Doručak' },
  { id: 'rucak', label: 'Ručak' },
  { id: 'uzina', label: 'Užina' },
  { id: 'vecera', label: 'Večera' },
]
export const menuFor = (d: Data, date: string): Menu =>
  d.menus.get(date) ?? { id: `menu-${date}`, kind: 'menu', date, meals: {} }

export type Row = { time: string | null; done: boolean } & (
  | { type: 'task'; item: Task }
  | { type: 'routine'; item: Routine }
  | { type: 'flow'; item: Flow }
  | { type: 'workout'; item: Workout }
)

export const rowsFor = (d: Data, date: string): Row[] => [
  ...d.flows.filter(f => f.steps.length && onDay(f, date)).map((item): Row => ({
    type: 'flow', time: item.time, done: flowDone(d, item, date), item,
  })),
  ...d.routines.filter(r => onDay(r, date)).map((item): Row => ({
    type: 'routine', time: item.time, done: routineDone(d, item, date), item,
  })),
  ...d.workouts.filter(w => onDay(w, date)).map((item): Row => ({
    type: 'workout', time: item.time, done: sessionFor(d, item, date).done, item,
  })),
  ...d.tasks.filter(t => t.date === date).map((item): Row => ({
    type: 'task', time: item.time, done: item.done, item,
  })),
].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))

/** Uzastopno ispunjeni planirani dani. Današnji dan ne prekida niz dok traje. */
export const streak = (d: Data, r: Routine, today: string) => {
  if (!r.days.length) return 0
  let n = 0
  for (let day = today; day >= r.created; day = addDays(day, -1)) {
    if (!r.days.includes(weekday(day))) continue
    if (routineDone(d, r, day)) n++
    else if (day !== today) break
  }
  return n
}

export const choreDue = (c: Chore) => (c.last ? addDays(c.last, c.every) : null)
export const choresFor = (d: Data, today: string) => d.chores.filter(c => (choreDue(c) ?? today) <= today)

export type Currency = 'RSD' | 'EUR'
export const WALLETS: { id: WalletId; label: string; currency: Currency }[] = [
  { id: 'cash', label: 'Keš', currency: 'RSD' },
  { id: 'card', label: 'Kartica', currency: 'RSD' },
  { id: 'stash', label: 'Štek', currency: 'EUR' },
]
export const wallet = (id: WalletId = 'card') => WALLETS.find(w => w.id === id)!
export const currencyOf = (id?: WalletId) => wallet(id).currency

/** Stalni id-jevi: ako se predlozi dodaju sa dva uređaja, ne dupliraju se. */
export const COMMON_CATEGORIES = (created: string): Category[] =>
  [['hrana', 'Hrana'], ['kuca', 'Kuća'], ['higijena', 'Higijena'], ['obuca', 'Obuća'], ['garderoba', 'Garderoba'],
    ['druzenja', 'Druženja'], ['prevoz', 'Prevoz'], ['zdravlje', 'Zdravlje'], ['pokloni', 'Pokloni']]
    .map(([id, title]) => ({ id: `kat-${id}`, kind: 'category', title, limit: null, created }))

const sum = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) * 100) / 100
const inRsd = (d: Data, amount: number, w?: WalletId) => (currencyOf(w) === 'EUR' ? amount * d.settings.rate : amount)

/** Koliko novca trenutno ima na jednom mestu, u njegovoj valuti. */
export const balance = (d: Data, id: WalletId) => sum([
  d.settings.start[id] || 0,
  ...d.entries.filter(e => (e.wallet ?? 'card') === id).map(e => (e.flow === 'in' ? e.amount : -e.amount)),
  ...d.transfers.flatMap(t => [t.from === id ? -t.out : 0, t.to === id ? t.in : 0]),
  ...d.bills.flatMap(b => Object.entries(b.paid).filter(([m]) => (b.paidFrom?.[m] ?? 'card') === id).map(([, n]) => -n)),
])

/** Troškovi u dinarima (evri po kursu iz podešavanja), za period od–do. */
export const spentBetween = (d: Data, from: string, to: string) =>
  sum(d.entries.filter(e => e.flow === 'out' && e.date >= from && e.date < to).map(e => inRsd(d, e.amount, e.wallet)))

/** Sve o jednom mesecu ('YYYY-MM'), u dinarima. Plaćeni računi ulaze u potrošeno. */
export const money = (d: Data, month: string) => {
  const list = d.entries.filter(e => e.date.startsWith(month))
  const out = [
    ...list.filter(e => e.flow === 'out').map(e => ({ category: e.category, n: inRsd(d, e.amount, e.wallet) })),
    ...d.bills.filter(b => b.paid[month]).map(b => ({ category: b.category ?? null, n: inRsd(d, b.paid[month], b.paidFrom?.[month]) })),
  ]
  const income = sum(list.filter(e => e.flow === 'in').map(e => inRsd(d, e.amount, e.wallet)))
  // Računi koji se plaćaju iz šteka ne umanjuju dinare.
  const toPay = sum(d.bills.filter(b => !b.paid[month] && b.wallet !== 'stash').map(b => b.amount))
  const inCategory = (id: string | null) =>
    sum(out.filter(x => (id ? x.category === id : !d.categories.some(c => c.id === x.category))).map(x => x.n))
  const euros = list.some(e => e.wallet === 'stash') || d.bills.some(b => b.paid[month] && b.paidFrom?.[month] === 'stash')
  return { list, income, spent: sum(out.map(x => x.n)), toPay, inCategory, euros }
}
/** Dinari koji ostaju kad se plate računi iz ovog meseca. Štek se ne dira. */
export const free = (d: Data, today: string) =>
  sum([balance(d, 'cash'), balance(d, 'card'), -money(d, today.slice(0, 7)).toPay])

export const formatMoney = (n: number, currency: Currency = 'RSD') =>
  `${new Intl.NumberFormat('sr-Latn-RS', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n)} ${currency === 'EUR' ? '€' : 'RSD'}`
