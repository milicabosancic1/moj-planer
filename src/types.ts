/** Datumi su uvek lokalni 'YYYY-MM-DD', vremena 'HH:MM', meseci 'YYYY-MM'. */
interface Base {
  id: string
  title: string
  created: string
}

export interface Task extends Base {
  kind: 'task'
  note: string
  /** null = još nije raspoređeno */
  date: string | null
  time: string | null
  /** Kraj, ako je uneto od–do. Manji od početka znači posle ponoći. */
  end?: string | null
  done: boolean
  /** Cilj ili projekat iz kog je korak zakazan. */
  goalId: string | null
  stepId: string | null
}

/** Obaveza koja se ponavlja. Štiklira se u Day pod svojim id-jem, a preskočen dan pod id + ':x'. */
export interface Repeat extends Base {
  kind: 'repeat'
  note: string
  time: string | null
  end: string | null
  freq: 'day' | 'week' | 'month' | 'year'
  /** Samo za nedeljno: dani i na koliko nedelja. */
  days: number[]
  gap: number
  from: string
  until: string | null
}

/** Cilj štednje, u evrima. Puni se iz šteka, redom po roku. */
export interface Saving extends Base {
  kind: 'saving'
  target: number
  due: string | null
}

export interface Course extends Base {
  kind: 'course'
  note: string
  espb: number | null
  /** 6–10 kad je položen. */
  grade: number | null
}

export type ExamType = 'ispit' | 'kolokvijum' | 'projekat'
/** Ispit, kolokvijum ili projekat; oblasti za učenje su u steps. */
export interface Exam extends Base {
  kind: 'exam'
  type: ExamType
  course: string | null
  date: string | null
  time: string | null
  note: string
  steps: Step[]
  done: boolean
}

/** Koraci iz Health-a; id je 'koraci-YYYY-MM-DD'. */
export interface Steps {
  id: string
  kind: 'steps'
  date: string
  count: number
}

/** Navika: jedna stvar koja se štiklira određenim danima. */
export interface Routine extends Base {
  kind: 'routine'
  /** 0 = ponedeljak … 6 = nedelja */
  days: number[]
  time: string | null
}

export interface Step {
  id: string
  title: string
  done: boolean
}

/** Rutina: niz koraka koji se svaki dan prolazi iz početka. */
export interface Flow extends Base {
  kind: 'flow'
  days: number[]
  time: string | null
  steps: Step[]
}

export interface Goal extends Base {
  kind: 'goal' | 'project'
  why: string
  due: string | null
  steps: Step[]
  done: boolean
  /** Samo za projekte: trenutno na čekanju. */
  waiting?: boolean
}

export interface Note extends Base {
  kind: 'note'
  body: string
  pinned: boolean
}

export interface Wish extends Base {
  kind: 'wish'
  done: string | null
}

/** Keš i kartica su u dinarima, štek je u evrima. */
export type WalletId = 'cash' | 'card' | 'stash'

export interface Entry extends Base {
  kind: 'entry'
  flow: 'in' | 'out'
  amount: number
  date: string
  category: string | null
  /** Nema ga samo u unosima iz starije verzije; računaju se kao kartica. */
  wallet?: WalletId
}

/** Prebacivanje između keša, kartice i šteka; nije ni prihod ni trošak. */
export interface Transfer extends Base {
  kind: 'transfer'
  date: string
  from: WalletId
  to: WalletId
  out: number
  in: number
}

export interface Category extends Base {
  kind: 'category'
  limit: number | null
}

export interface Bill extends Base {
  kind: 'bill'
  amount: number
  /** Dan u mesecu do kog se plaća. */
  day: number
  /** 'YYYY-MM' → plaćeni iznos, 0 = nije plaćeno */
  paid: Record<string, number>
  /** 'YYYY-MM' → odakle je plaćeno */
  paidFrom?: Record<string, WalletId>
  wallet?: WalletId
  category?: string | null
}

export interface Trip extends Base {
  kind: 'trip'
  from: string | null
  to: string | null
  note: string
  steps: Step[]
}

export interface Chore extends Base {
  kind: 'chore'
  every: number
  last: string | null
}

export interface Shop extends Base {
  kind: 'shop'
  done: boolean
}

/** Plan treninga; vežbe su u steps, npr. 'Čučanj 3x12'. */
export interface Workout extends Base {
  kind: 'workout'
  days: number[]
  time: string | null
  steps: Step[]
}

/** Odrađen trening ili slobodna aktivnost. Za plan je id 'trening-' + plan + datum. */
export interface Session extends Base {
  kind: 'session'
  workout: string | null
  date: string
  minutes: number | null
  note: string
  done: boolean
  /** Po vežbi: da li je urađena i šta je postignuto, npr. '20 kg'. */
  ticks: Record<string, boolean>
  results: Record<string, string>
}

export interface Dish extends Base {
  kind: 'dish'
  /** Jedan sastojak po redu. */
  ingredients: string
}

export type Slot = 'dorucak' | 'rucak' | 'uzina' | 'vecera'
/** Jelovnik za jedan dan; id je 'menu-YYYY-MM-DD'. */
export interface Menu {
  id: string
  kind: 'menu'
  date: string
  meals: Partial<Record<Slot, string>>
}

/** Merenje; id je 'kg-YYYY-MM-DD', dakle jedno dnevno. */
export interface Weight {
  id: string
  kind: 'weight'
  date: string
  kg: number
}

/** Štikliranje navika i rutina za jedan dan; id je 'day-YYYY-MM-DD'. */
export interface Day {
  id: string
  kind: 'day'
  date: string
  done: Record<string, boolean>
}

/** Nedeljni reset; id je 'week-' + ponedeljak. */
export interface Week {
  id: string
  kind: 'week'
  date: string
  good: string
  hard: string
  focus: string
  done: Record<string, boolean>
}

export interface Year {
  id: string
  kind: 'year'
  year: number
  word: string
  months: Record<string, string>
}

export interface Settings {
  id: 'settings'
  kind: 'settings'
  name: string
  /** Dinara za jedan evro, za zbirove i limite. */
  rate: number
  /** Početno stanje, da se slaže sa stvarnim novcem. */
  start: Record<WalletId, number>
  targetKg: number | null
}

export type Titled = Task | Routine | Flow | Goal | Note | Wish | Entry | Transfer | Category | Bill | Trip | Chore | Shop | Workout | Session | Dish | Repeat | Saving | Course | Exam
export type Item = Titled | Day | Menu | Weight | Steps | Week | Year | Settings
