import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { DAY_SHORT, dayName, todayIso } from './dates'
import { balance, COMMON_CATEGORIES, currencyOf, make, menuFor, parseAmount, parseExpense, parseQuick, SLOTS, step, wallet, WALLETS } from './logic'
import { usePlanner, type Sheet } from './planner'
import { isItem } from './store'
import { Icon } from './ui'
import type { Bill, Category, Chore, Entry, Flow, Goal, Item, Note, Routine, Session, Slot, Step, Task, Titled, Transfer, Trip, WalletId, Workout } from './types'

export interface Account {
  email: string | null
  login?: () => void
  logout?: () => Promise<void>
}

interface Props { sheet: Sheet; account: Account; items: Item[]; close: () => void }

export function Sheets({ sheet, account, items, close }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const dirty = useRef(false)
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal()
  }, [])
  return (
    // Dodir pored forme je zatvara samo dok ništa nije ukucano.
    <dialog ref={ref} onClose={close} onInput={() => { dirty.current = true }}
      onClick={e => e.target === ref.current && !dirty.current && close()}>
      {sheet.type === 'item' && <ItemForm item={sheet.item} isNew={sheet.isNew} close={close} />}
      {sheet.type === 'meal' && <MealForm date={sheet.date} slot={sheet.slot} close={close} />}
      {sheet.type === 'wallet' && <WalletForm id={sheet.id} close={close} />}
      {sheet.type === 'capture' && <Capture close={close} />}
      {sheet.type === 'settings' && <SettingsSheet account={account} items={items} close={close} />}
    </dialog>
  )
}

const TITLES: Record<Titled['kind'], [string, string, string]> = {
  task: ['Zakaži', 'Obaveza', 'Šta treba uraditi'],
  routine: ['Nova navika', 'Navika', 'Naziv'],
  flow: ['Nova rutina', 'Rutina', 'Naziv'],
  goal: ['Novi cilj', 'Cilj', 'Cilj'],
  project: ['Novi projekat', 'Projekat', 'Naziv'],
  note: ['Nova beleška', 'Beleška', 'Naslov'],
  wish: ['Nova želja', 'Želja', 'Želja'],
  entry: ['Novi unos', 'Unos', 'Opis'],
  transfer: ['Prebaci novac', 'Prebacivanje', ''],
  category: ['Nova kategorija', 'Kategorija', 'Naziv'],
  bill: ['Novi račun', 'Račun', 'Naziv'],
  trip: ['Novo putovanje', 'Putovanje', 'Destinacija'],
  chore: ['Novi posao', 'Kućni posao', 'Naziv'],
  workout: ['Novi plan treninga', 'Plan treninga', 'Naziv'],
  session: ['Nova aktivnost', 'Aktivnost', 'Šta si radila'],
  dish: ['Novo jelo', 'Jelo', 'Naziv'],
  shop: ['Nova stavka', 'Za kupovinu', 'Naziv'],
}

function ItemForm({ item, isNew, close }: { item: Titled; isNew?: boolean; close: () => void }) {
  const p = usePlanner()
  const [x, set] = useState<Titled>(item)
  const [creating, editing, label] = TITLES[x.kind]
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const title = x.title.trim() || item.title || editing
    if ((x.kind === 'entry' && x.flow === 'out' || x.kind === 'bill') && x.category && !p.data.categories.length) {
      COMMON_CATEGORIES(p.today).forEach(p.save)
    }
    if (x.kind === 'transfer') p.save({ ...x, in: currencyOf(x.from) === currencyOf(x.to) ? x.out : x.in })
    else if (x.kind === 'entry' && x.flow === 'in') p.save({ ...x, title, category: null })
    else if (x.kind === 'task') p.save({ ...x, title, time: x.date ? x.time : null })
    else if ('steps' in x) {
      const steps = x.steps.filter(s => s.title.trim())
      const trip = x.kind === 'trip' && x.from && x.to && x.to < x.from ? { to: x.from } : {}
      p.save({ ...x, title, steps, ...trip } as Item)
    } else p.save({ ...x, title })
    close()
  }
  return (
    <form className="sheet" onSubmit={submit}>
      <h2>{isNew ? creating : editing}</h2>
      {x.kind === 'entry' && <EntryFields x={x} set={set} />}
      {x.kind === 'transfer' && <TransferFields x={x} set={set} />}
      {x.kind !== 'transfer' && <label>{label}
        <input id="f-naslov" required maxLength={200} value={x.title} onChange={e => set({ ...x, title: e.target.value })} />
      </label>}
      {x.kind === 'task' && <TaskFields x={x} set={set} />}
      {(x.kind === 'routine' || x.kind === 'flow' || x.kind === 'workout') && <DaysFields x={x} set={set} />}
      {(x.kind === 'goal' || x.kind === 'project') && <GoalFields x={x} set={set} />}
      {x.kind === 'note' && <NoteFields x={x} set={set} />}
      {x.kind === 'category' && <LimitField x={x} set={set} />}
      {x.kind === 'bill' && <BillFields x={x} set={set} />}
      {x.kind === 'trip' && <TripFields x={x} set={set} />}
      {x.kind === 'session' && <SessionFields x={x} set={set} />}
      {x.kind === 'dish' && <Area id="j-sastojci" label="Sastojci, svaki u svom redu" rows={6} value={x.ingredients} onChange={ingredients => set({ ...x, ingredients })} />}
      {x.kind === 'chore' && <ChoreFields x={x} set={set} />}
      {x.kind === 'workout' && isNew && <NewExercises onAdd={t => set({ ...x, steps: [...x.steps, step(t)] })} />}
      {'steps' in x && x.steps.length > 0 && <StepFields steps={x.steps} set={steps => set({ ...x, steps } as Titled)} />}
      {x.kind === 'entry' && x.flow === 'out' && <CategoryPick value={x.category} required onChange={category => set({ ...x, category })} />}
      {x.kind === 'bill' && <CategoryPick value={x.category ?? null} onChange={category => set({ ...x, category })} />}
      <button className="primary">Sačuvaj</button>
      <div className="pair">
        <button type="button" className="plain" onClick={close}>Otkaži</button>
        {!isNew && <button type="button" className="plain warn" onClick={() => { p.remove(item); close() }}>Obriši</button>}
      </div>
    </form>
  )
}

interface F<T> { x: T; set: (x: T) => void }

const DateField = ({ id, label, value, onChange }: { id: string; label: string; value: string | null; onChange: (v: string | null) => void }) => (
  <label>{label}
    <input id={id} type="date" value={value ?? ''} onChange={e => onChange(e.target.value || null)} />
  </label>
)
const Area = ({ id, label, value, rows = 3, max = 5000, onChange }: { id: string; label: string; value: string; rows?: number; max?: number; onChange: (v: string) => void }) => (
  <label>{label}
    <textarea id={id} rows={rows} maxLength={max} value={value} onChange={e => onChange(e.target.value)} />
  </label>
)
/** Iznos se kuca kao 1250, 1.250 ili 1.250,50. */
function Amount({ id, label, value, required, onChange }: { id: string; label: string; value: number | null; required?: boolean; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value ? String(value).replace('.', ',') : '')
  return (
    <label>{label}
      <input id={id} inputMode="decimal" autoComplete="off" required={required} value={text} onChange={e => {
        const t = e.target.value
        const n = parseAmount(t)
        setText(t)
        e.target.setCustomValidity(t.trim() ? (n === null ? 'Upiši iznos, npr. 1250' : required && !n ? 'Iznos mora biti veći od nule' : '') : '')
        onChange(n)
      }} />
    </label>
  )
}
function Choice<T extends string>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="choice" role="group">
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  )
}

const TaskFields = ({ x, set }: F<Task>) => (
  <>
    <div className="pair">
      <DateField id="t-dan" label="Dan" value={x.date} onChange={date => set({ ...x, date })} />
      <label>Vreme
        <input id="t-vreme" type="time" disabled={!x.date} value={x.time ?? ''} onChange={e => set({ ...x, time: e.target.value || null })} />
      </label>
    </div>
    {x.date && (
      <div className="chips">
        {x.time && <button type="button" className="chip" onClick={() => set({ ...x, time: null })}>Bez vremena</button>}
        <button type="button" className="chip" onClick={() => set({ ...x, date: null, time: null })}>Vrati u neraspoređeno</button>
      </div>
    )}
    <Area id="t-beleska" label="Beleška" value={x.note} onChange={note => set({ ...x, note })} />
  </>
)

function DaysFields<T extends Routine | Flow | Workout>({ x, set }: F<T>) {
  const flip = (i: number) =>
    set({ ...x, days: x.days.includes(i) ? x.days.filter(d => d !== i) : [...x.days, i].sort() })
  return (
    <>
      <fieldset>
        <legend>Kojim danima</legend>
        <div className="days">
          {DAY_SHORT.map((d, i) => (
            <button key={d} type="button" aria-pressed={x.days.includes(i)} onClick={() => flip(i)}>{d}</button>
          ))}
        </div>
      </fieldset>
      <label>Vreme (nije obavezno)
        <input id="r-vreme" type="time" value={x.time ?? ''} onChange={e => set({ ...x, time: e.target.value || null })} />
      </label>
    </>
  )
}

const GoalFields = ({ x, set }: F<Goal>) => (
  <>
    <Area id="g-zasto" label={x.kind === 'goal' ? 'Zašto mi je važan (nije obavezno)' : 'Opis (nije obavezno)'} rows={2} value={x.why} onChange={why => set({ ...x, why })} />
    <DateField id="g-rok" label="Rok (nije obavezno)" value={x.due} onChange={due => set({ ...x, due })} />
    {x.kind === 'project' && <Choice options={[['ne', 'Aktivan'], ['da', 'Na čekanju']]} value={x.waiting ? 'da' : 'ne'}
      onChange={v => set({ ...x, waiting: v === 'da' })} />}
  </>
)

const NoteFields = ({ x, set }: F<Note>) => (
  <>
    <Area id="n-tekst" label="Tekst" rows={9} max={50000} value={x.body} onChange={body => set({ ...x, body })} />
    <Choice options={[['ne', 'Obična'], ['da', 'Zakačena na vrh']]} value={x.pinned ? 'da' : 'ne'} onChange={v => set({ ...x, pinned: v === 'da' })} />
  </>
)

const SIGN = { RSD: 'RSD', EUR: '€' }
const WalletPick = ({ label, value, onChange }: { label: string; value: WalletId; onChange: (v: WalletId) => void }) => (
  <fieldset>
    <legend>{label}</legend>
    <Choice options={WALLETS.map(w => [w.id, w.currency === 'EUR' ? `${w.label} (€)` : w.label])} value={value} onChange={onChange} />
  </fieldset>
)

const EntryFields = ({ x, set }: F<Entry>) => (
  <>
    <Choice options={[['out', 'Trošak'], ['in', 'Prihod']]} value={x.flow} onChange={flow => set({ ...x, flow })} />
    <WalletPick label={x.flow === 'out' ? 'Odakle trošiš' : 'Gde ide'} value={x.wallet ?? 'card'} onChange={w => set({ ...x, wallet: w })} />
    <div className="pair">
      <Amount id="e-iznos" label={`Iznos (${SIGN[currencyOf(x.wallet)]})`} required value={x.amount} onChange={n => set({ ...x, amount: n ?? 0 })} />
      <DateField id="e-dan" label="Dan" value={x.date} onChange={d => d && set({ ...x, date: d })} />
    </div>
  </>
)

function CategoryPick({ value, required, onChange }: { value: string | null; required?: boolean; onChange: (id: string | null) => void }) {
  const p = usePlanner()
  const [name, setName] = useState('')
  const list = p.data.categories.length ? p.data.categories : COMMON_CATEGORIES(p.today)
  const known = list.some(c => c.id === value)
  const add = () => {
    const title = name.trim()
    if (!title) return
    const same = list.find(c => c.title.toLowerCase() === title.toLowerCase())
    if (same) onChange(same.id)
    else {
      const c = make.category(title, p.today)
      if (!p.data.categories.length) list.forEach(p.save)
      p.save(c)
      onChange(c.id)
    }
    setName('')
  }
  return (
    <fieldset>
      <legend>{required ? 'Kategorija' : 'Kategorija (nije obavezno)'}</legend>
      <div className="chips cats">
        {list.map(c => (
          <button key={c.id} type="button" className="chip" aria-pressed={value === c.id}
            onClick={() => onChange(value === c.id ? null : c.id)}>{c.title}</button>
        ))}
        {/* Nevidljivo polje: pregledač sam javi da kategorija nije izabrana. */}
        {required && <input className="must" tabIndex={-1} aria-hidden="true" required value={known ? 'da' : ''} onChange={() => {}}
          onInvalid={e => e.currentTarget.setCustomValidity('Izaberi kategoriju')}
          ref={el => { if (known) el?.setCustomValidity('') }} />}
      </div>
      <div className="quick">
        <input id="nova-kat" aria-label="Nova kategorija" placeholder="Nova kategorija" maxLength={60} autoComplete="off" value={name}
          onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
        <button type="button" aria-label="Dodaj kategoriju" onClick={add}><Icon name="plus" /></button>
      </div>
    </fieldset>
  )
}

function TransferFields({ x, set }: F<Transfer>) {
  const { data } = usePlanner()
  const [from, to] = [currencyOf(x.from), currencyOf(x.to)]
  const other = (id: WalletId) => WALLETS.find(w => w.id !== id)!.id
  const guess = (n: number) => Math.round((from === 'RSD' ? n / data.settings.rate : n * data.settings.rate) * 100) / 100
  return (
    <>
      <WalletPick label="Odakle" value={x.from} onChange={v => set({ ...x, from: v, to: v === x.to ? (x.from !== v ? x.from : other(v)) : x.to })} />
      <WalletPick label="Gde" value={x.to} onChange={v => set({ ...x, to: v, from: v === x.from ? (x.to !== v ? x.to : other(v)) : x.from })} />
      <div className="pair">
        <Amount id="tr-iznos" label={`Iznos (${SIGN[from]})`} required value={x.out} onChange={n => set({ ...x, out: n ?? 0 })} />
        <DateField id="tr-dan" label="Dan" value={x.date} onChange={d => d && set({ ...x, date: d })} />
      </div>
      {from !== to && (
        <>
          <Amount key={x.from + x.to} id="tr-dobijeno" label={`Koliko si dobila (${SIGN[to]})`} required value={x.in} onChange={n => set({ ...x, in: n ?? 0 })} />
          {x.out > 0 && <p className="soft">Po kursu {String(data.settings.rate).replace('.', ',')} to je oko {String(guess(x.out)).replace('.', ',')} {SIGN[to]}.</p>}
        </>
      )}
    </>
  )
}

const SessionFields = ({ x, set }: F<Session>) => (
  <>
    <div className="pair">
      <DateField id="a-dan" label="Dan" value={x.date} onChange={d => d && !x.workout && set({ ...x, date: d })} />
      <label>Minuta
        <input id="a-min" type="number" inputMode="numeric" min={1} max={1440} value={x.minutes ?? ''} onChange={e => set({ ...x, minutes: Math.floor(Number(e.target.value)) || null })} />
      </label>
    </div>
    <Area id="a-beleska" label="Beleška" value={x.note} onChange={note => set({ ...x, note })} />
  </>
)

function NewExercises({ onAdd }: { onAdd: (t: string) => void }) {
  const [t, setT] = useState('')
  const add = () => { if (t.trim()) { onAdd(t.trim()); setT('') } }
  return (
    <div className="quick">
      <input id="nova-vezba" aria-label="Nova vežba" placeholder="Dodaj vežbu, npr. čučanj 3x12" maxLength={200} autoComplete="off" value={t}
        onChange={e => setT(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
      <button type="button" aria-label="Dodaj vežbu" onClick={add}><Icon name="plus" /></button>
    </div>
  )
}

/** Obrok: ukucaj ili izaberi iz sačuvanih jela. */
function MealForm({ date, slot, close }: { date: string; slot: Slot; close: () => void }) {
  const p = usePlanner()
  const menu = menuFor(p.data, date)
  const [text, setText] = useState(menu.meals[slot] ?? '')
  const [keep, setKeep] = useState(false)
  const t = text.trim()
  const known = p.data.dishes.some(x => x.title.toLowerCase() === t.toLowerCase())
  const put = (value: string) => { p.save({ ...menu, meals: { ...menu.meals, [slot]: value } }); close() }
  return (
    <form className="sheet" onSubmit={e => {
      e.preventDefault()
      if (keep && t && !known) p.save(make.dish(t, p.today))
      put(t)
    }}>
      <h2>{SLOTS.find(s => s.id === slot)!.label}, {dayName(date).toLowerCase()}</h2>
      <label>Šta jedeš
        <input id="obrok" maxLength={200} autoComplete="off" value={text} onChange={e => setText(e.target.value)} />
      </label>
      {p.data.dishes.length > 0 && (
        <Pick label="Moja jela">
          {p.data.dishes.map(x => <button key={x.id} type="button" className="chip" onClick={() => put(x.title)}>{x.title}</button>)}
        </Pick>
      )}
      {t && !known && <button type="button" className="chip" aria-pressed={keep} onClick={() => setKeep(!keep)}>Zapamti u moja jela</button>}
      <button className="primary">Sačuvaj</button>
      <div className="pair">
        <button type="button" className="plain" onClick={close}>Otkaži</button>
        {menu.meals[slot] && <button type="button" className="plain warn" onClick={() => put('')}>Isprazni</button>}
      </div>
    </form>
  )
}

/** Upiše se stvarno stanje, a planer pomeri početno da se slaže. */
function WalletForm({ id, close }: { id: WalletId; close: () => void }) {
  const p = usePlanner()
  const w = wallet(id)
  const now = balance(p.data, id)
  const [n, setN] = useState<number | null>(now)
  const { settings } = p.data
  return (
    <form className="sheet" onSubmit={e => {
      e.preventDefault()
      if (n !== null && n !== now) {
        p.save({ ...settings, start: { ...settings.start, [id]: Math.round(((settings.start[id] || 0) + n - now) * 100) / 100 } })
        p.notify(`${w.label}: stanje je usklađeno`, () => p.save(settings))
      }
      close()
    }}>
      <h2>{w.label}</h2>
      <p>Upiši koliko stvarno imaš. Ne računa se kao prihod ni kao trošak, samo usklađuje stanje.</p>
      <Amount id="w-stanje" label={`Trenutno stanje (${SIGN[w.currency]})`} value={now} onChange={setN} />
      <button className="primary">Sačuvaj</button>
      <button type="button" className="plain" onClick={close}>Otkaži</button>
    </form>
  )
}

const LimitField = ({ x, set }: F<Category>) =>
  <Amount id="c-limit" label="Mesečni limit u dinarima (nije obavezno)" value={x.limit} onChange={limit => set({ ...x, limit })} />

const Count = ({ id, label, value, max, onChange }: { id: string; label: string; value: number; max: number; onChange: (n: number) => void }) => (
  <label>{label}
    <input id={id} type="number" inputMode="numeric" required min={1} max={max} value={value || ''} onChange={e => onChange(Math.floor(Number(e.target.value)))} />
  </label>
)
const BillFields = ({ x, set }: F<Bill>) => (
  <>
  <WalletPick label="Odakle se plaća" value={x.wallet ?? 'card'} onChange={w => set({ ...x, wallet: w })} />
  <div className="pair">
    <Amount id="b-iznos" label={`Mesečni iznos (${SIGN[currencyOf(x.wallet)]})`} required value={x.amount} onChange={n => set({ ...x, amount: n ?? 0 })} />
    <Count id="b-dan" label="Plaća se do (dan)" max={31} value={x.day} onChange={day => set({ ...x, day })} />
  </div>
  </>
)
const ChoreFields = ({ x, set }: F<Chore>) => (
  <div className="pair">
    <Count id="h-dana" label="Na koliko dana" max={730} value={x.every} onChange={every => set({ ...x, every })} />
    <DateField id="h-zadnje" label="Poslednji put" value={x.last} onChange={last => set({ ...x, last })} />
  </div>
)
const TripFields = ({ x, set }: F<Trip>) => (
  <>
    <div className="pair">
      <DateField id="p-od" label="Polazak" value={x.from} onChange={from => set({ ...x, from })} />
      <DateField id="p-do" label="Povratak" value={x.to} onChange={to => set({ ...x, to })} />
    </div>
    <Area id="p-beleska" label="Smeštaj, karte, plan" rows={5} value={x.note} onChange={note => set({ ...x, note })} />
  </>
)
const StepFields = ({ steps, set }: { steps: Step[]; set: (s: Step[]) => void }) => (
  <fieldset>
    <legend>Stavke (obriši tekst da ukloniš stavku)</legend>
    {steps.map((s, i) => (
      <input key={s.id} id={`f-korak-${s.id}`} aria-label={`Stavka ${i + 1}`} maxLength={200} value={s.title}
        onChange={e => set(steps.map(y => (y.id === s.id ? { ...y, title: e.target.value } : y)))} />
    ))}
  </fieldset>
)

/** Brzi unos: prvo ukucaj, pa izaberi gde ide. */
function Capture({ close }: { close: () => void }) {
  const p = usePlanner()
  const [text, setText] = useState('')
  const t = text.trim()
  const add = (item: Item, where: string) => { p.save(item); p.notify(`Dodato: ${where}`, () => p.remove(item)); close() }
  const later = () => add(make.task(t, p.today), 'obaveze')
  const to: [string, () => void][] = [
    ['Danas', () => { const q = parseQuick(t); add(make.task(q.title, p.today, { time: q.time, date: p.today }), 'danas') }],
    ['Trošak', () => {
      const e = parseExpense(t)
      p.create(make.entry(e?.title ?? t, p.today, { amount: e?.amount ?? 0, wallet: p.data.entries.find(y => y.flow === 'out')?.wallet ?? 'card' }))
    }],
    ['Kupovina', () => add(make.shop(t, p.today), 'kupovina')],
    ['Beleška', () => add(make.note(t, p.today), 'beleške')],
    ['Želja', () => add(make.wish(t, p.today), 'lista želja')],
  ]
  return (
    <form className="sheet" onSubmit={e => { e.preventDefault(); if (t) later() }}>
      <h2>Brzi unos</h2>
      <input id="brzo" className="search" autoFocus aria-label="Šta ti je na umu" placeholder="Šta ti je na umu?" maxLength={200}
        autoComplete="off" value={text} onChange={e => setText(e.target.value)} />
      <button className="primary" disabled={!t}>Zapiši, rasporediću kasnije</button>
      <Pick label="Ili odmah stavi u">
        {to.map(([label, go]) => <button key={label} type="button" className="chip" disabled={!t} onClick={go}>{label}</button>)}
      </Pick>
      <button type="button" className="plain" onClick={close}>Otkaži</button>
    </form>
  )
}
const Pick = ({ label, children }: { label: string; children: ReactNode }) => (
  <fieldset><legend>{label}</legend><div className="chips">{children}</div></fieldset>
)

function SettingsSheet({ account, items, close }: { account: Account; items: Item[]; close: () => void }) {
  const p = usePlanner()
  const file = useRef<HTMLInputElement>(null)
  const { settings } = p.data
  const [name, setName] = useState(settings.name)
  const [rate, setRate] = useState<number | null>(settings.rate)

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `planer-${todayIso()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const upload = async (f?: File) => {
    if (!f) return
    try {
      const list: unknown = JSON.parse(await f.text())
      const good = Array.isArray(list) ? list.filter(isItem) : []
      if (!good.length) throw new Error()
      good.forEach(p.save)
      p.notify('Kopija je učitana')
    } catch {
      p.notify('Ova datoteka nije kopija planera')
    }
    close()
  }

  return (
    <div className="sheet">
      <h2>Nalog i podaci</h2>
      <p>{account.email
        ? `Prijavljena si kao ${account.email}. Podaci su na svim uređajima na kojima si prijavljena.`
        : 'Podaci se čuvaju samo na ovom uređaju.'}</p>
      {account.login && <button className="primary" onClick={account.login}>Prijavi se</button>}
      <label>Kako da te planer oslovi
        <input id="s-ime" maxLength={40} value={name} onChange={e => setName(e.target.value)}
          onBlur={() => name.trim() !== settings.name && p.save({ ...settings, name: name.trim() })} />
      </label>
      <div onBlur={() => rate && rate !== settings.rate && p.save({ ...settings, name: name.trim(), rate })}>
        <Amount id="s-kurs" label="Kurs evra u dinarima" value={settings.rate} onChange={setRate} />
      </div>
      <button className="secondary" onClick={download}>Preuzmi rezervnu kopiju</button>
      <button className="secondary" onClick={() => file.current!.click()}>Učitaj rezervnu kopiju</button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={e => upload(e.target.files?.[0])} />
      <div className="pair">
        <button className="plain" onClick={close}>Zatvori</button>
        {account.logout && <button className="plain warn" onClick={() => account.logout!()}>Odjavi se</button>}
      </div>
    </div>
  )
}
