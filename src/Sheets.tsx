import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { addDays, DAY_SHORT, dayName, longDate, shortDate, todayIso } from './dates'
import { balance, COMMON_CATEGORIES, currencyOf, make, menuFor, parseAmount, parseQuick, plain, planStudy, SLOTS, step, wallet, WALLETS } from './logic'
import { usePlanner, type Sheet } from './planner'
import { readShortcut, sendToCalendar } from './phone'
import { isItem } from './store'
import { Icon } from './ui'
import type { Bill, Category, Chore, Course, Entry, Exam, ExamType, Flow, Goal, Item, Note, Repeat, Routine, Saving, Session, Slot, Step, Task, Titled, Transfer, Trip, WalletId, Workout } from './types'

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
      {sheet.type === 'item' && <ItemForm item={sheet.item} isNew={sheet.isNew} date={sheet.date} close={close} />}
      {sheet.type === 'meal' && <MealForm date={sheet.date} slot={sheet.slot} close={close} />}
      {sheet.type === 'wallet' && <WalletForm id={sheet.id} close={close} />}
      {sheet.type === 'search' && <Search close={close} />}
      {sheet.type === 'study' && <StudyForm exam={sheet.exam} close={close} />}
      {sheet.type === 'iphone' && <IphoneSheet close={close} />}
      {sheet.type === 'shopping' && <Shopping close={close} />}
      {sheet.type === 'kg' && <KgForm close={close} />}
      {sheet.type === 'capture' && <Capture close={close} />}
      {sheet.type === 'settings' && <SettingsSheet account={account} items={items} close={close} />}
    </dialog>
  )
}

const TITLES: Record<Titled['kind'], [string, string, string]> = {
  task: ['Nova obaveza', 'Obaveza', 'Šta treba uraditi'],
  repeat: ['Nova obaveza', 'Obaveza koja se ponavlja', 'Šta treba uraditi'],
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
  saving: ['Novi cilj štednje', 'Cilj štednje', 'Za šta štediš'],
  course: ['Novi predmet', 'Predmet', 'Naziv'],
  exam: ['Novi ispit ili rok', 'Ispit ili rok', 'Naziv'],
  shop: ['Nova stavka', 'Za kupovinu', 'Naziv'],
}

function ItemForm({ item, isNew, date, close }: { item: Titled; isNew?: boolean; date?: string; close: () => void }) {
  const p = usePlanner()
  const [x, set] = useState<Titled>(item)
  const [creating, editing, label] = TITLES[x.kind]
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const title = x.title.trim() || item.title || editing
    if ((x.kind === 'entry' && x.flow === 'out' || x.kind === 'bill') && x.category && !p.data.categories.length) {
      COMMON_CATEGORIES(p.today).forEach(p.save)
    }
    if (x.kind === 'repeat') {
      const q = isNew && !x.time ? parseQuick(title) : { title, time: x.time, end: x.end }
      p.save({ ...x, ...q })
      // Obaveza je postala ponavljanje, pa stara jednokratna nestaje.
      if (!isNew && item.kind === 'task') { p.remove(item); p.notify('Obaveza se sada ponavlja') }
    } else if (x.kind === 'transfer') p.save({ ...x, in: currencyOf(x.from) === currencyOf(x.to) ? x.out : x.in })
    else if (x.kind === 'entry' && x.flow === 'in') p.save({ ...x, title, category: null })
    else if (x.kind === 'task') {
      // '14:30 zubar' radi i ovde.
      const q = isNew && x.date && !x.time ? parseQuick(title) : { title, time: x.time, end: x.end ?? null }
      p.save({ ...x, title: q.title, time: x.date ? q.time : null, end: x.date && q.time ? q.end : null })
    }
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
      {x.kind === 'entry' && <EntryFields x={x} set={set} focus={isNew} />}
      {x.kind === 'exam' && <ExamHead x={x} set={set} />}
      {x.kind === 'transfer' && <TransferFields x={x} set={set} />}
      {x.kind !== 'transfer' && <label>{label}
        <input id="f-naslov" autoFocus={isNew && !x.title && x.kind !== 'entry'} required maxLength={200} value={x.title} onChange={e => set({ ...x, title: e.target.value })} />
      </label>}
      {x.kind === 'task' && <TaskFields x={x} set={set} />}
      {x.kind === 'task' && x.date && !x.goalId && (
        <fieldset>
          <legend>Ponavlja se</legend>
          <div className="chips">
            {FREQ.map(([v, t]) => <button key={v} type="button" className="chip" aria-pressed={v === 'ne'} onClick={() => v !== 'ne'
              && set({ ...make.repeat(x.title, p.today, x.date!), time: x.time, end: x.end ?? null, note: x.note, freq: v })}>{t}</button>)}
          </div>
        </fieldset>
      )}
      {x.kind === 'repeat' && <RepeatFields x={x} set={set} once={item.kind === 'task'
        ? () => set({ ...item, title: x.title, date: x.from, time: x.time, end: x.end, note: x.note }) : undefined} />}
      {(x.kind === 'routine' || x.kind === 'flow' || x.kind === 'workout') && <DaysFields x={x} set={set} />}
      {(x.kind === 'goal' || x.kind === 'project') && <GoalFields x={x} set={set} />}
      {x.kind === 'note' && <NoteFields x={x} set={set} />}
      {x.kind === 'category' && <LimitField x={x} set={set} />}
      {x.kind === 'bill' && <BillFields x={x} set={set} />}
      {x.kind === 'trip' && <TripFields x={x} set={set} />}
      {x.kind === 'exam' && <ExamFields x={x} set={set} />}
      {x.kind === 'course' && <CourseFields x={x} set={set} />}
      {x.kind === 'saving' && <SavingFields x={x} set={set} />}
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
        {!isNew && <button type="button" className="plain warn" onClick={() => { p.remove(item); close() }}>{x.kind === 'repeat' ? 'Obriši sve' : 'Obriši'}</button>}
      </div>
      {!isNew && item.kind === 'repeat' && date && <button type="button" className="secondary" onClick={() => { p.skip(item, date); close() }}>Preskoči samo ovaj dan</button>}
      {!isNew && x.kind === item.kind && (item.kind === 'repeat' || ((item.kind === 'task' || item.kind === 'exam') && item.date)) && (
        <button type="button" className="secondary" onClick={() => {
          sendToCalendar([item.kind === 'exam'
            ? { ...make.task(item.title, p.today, { date: item.date, time: item.time, note: item.note }), id: item.id } : item as Task | Repeat]).catch(() => p.notify('Kalendar nije mogao da se otvori'))
        }}>Dodaj u kalendar telefona, sa podsetnikom</button>
      )}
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
function Amount({ id, label, value, required, autoFocus, onChange }: { id: string; label: string; value: number | null; required?: boolean; autoFocus?: boolean; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value ? String(value).replace('.', ',') : '')
  return (
    <label>{label}
      <input id={id} autoFocus={autoFocus} inputMode="decimal" autoComplete="off" required={required} value={text} onChange={e => {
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

const FREQ: [Repeat['freq'] | 'ne', string][] = [['ne', 'Ne'], ['day', 'Svaki dan'], ['week', 'Nedeljno'], ['month', 'Mesečno'], ['year', 'Godišnje']]

/** Bez vremena, samo početak ili od–do. */
function TimeFields<T extends Task | Repeat>({ x, set }: F<T>) {
  const [mode, setMode] = useState<'bez' | 'od' | 'oddo'>(!x.time ? 'bez' : x.end ? 'oddo' : 'od')
  const plus = (t: string) => `${String((Number(t.slice(0, 2)) + 1) % 24).padStart(2, '0')}${t.slice(2)}`
  const pick = (m: typeof mode) => {
    setMode(m)
    const time = m === 'bez' ? null : x.time ?? '09:00'
    set({ ...x, time, end: m === 'oddo' && time ? x.end ?? plus(time) : null })
  }
  return (
    <>
      <fieldset>
        <legend>Vreme</legend>
        <Choice options={[['bez', 'Bez vremena'], ['od', 'Početak'], ['oddo', 'Od–do']]} value={mode} onChange={pick} />
      </fieldset>
      {mode !== 'bez' && (
        <div className="pair">
          <label>{mode === 'od' ? 'Počinje u' : 'Od'}
            <input id="t-vreme" type="time" required value={x.time ?? ''} onChange={e => set({ ...x, time: e.target.value || null })} />
          </label>
          {mode === 'oddo' && <label>Do
            <input id="t-kraj" type="time" required value={x.end ?? ''} onChange={e => set({ ...x, end: e.target.value || null })} />
          </label>}
        </div>
      )}
      {x.time && x.end && x.end < x.time && <p className="soft">Završava se sutradan.</p>}
    </>
  )
}

const RepeatFields = ({ x, set, once }: F<Repeat> & { once?: () => void }) => (
  <>
    <TimeFields x={x} set={set} />
    <fieldset>
      <legend>Ponavlja se</legend>
      <div className="chips">
        {once && <button type="button" className="chip" aria-pressed={false} onClick={once}>Ne</button>}
        {FREQ.slice(1).map(([v, t]) => <button key={v} type="button" className="chip" aria-pressed={v === x.freq}
          onClick={() => set({ ...x, freq: v as Repeat['freq'] })}>{t}</button>)}
      </div>
    </fieldset>
    {x.freq === 'week' && (
      <>
        <div className="days">
          {DAY_SHORT.map((d, i) => (
            <button key={d} type="button" aria-pressed={x.days.includes(i)} onClick={() => {
              const days = x.days.includes(i) ? x.days.filter(n => n !== i) : [...x.days, i].sort()
              if (days.length) set({ ...x, days })
            }}>{d}</button>
          ))}
        </div>
        <Choice options={[['1', 'Svake nedelje'], ['2', 'Svake druge']]} value={x.gap === 2 ? '2' : '1'} onChange={v => set({ ...x, gap: Number(v) })} />
      </>
    )}
    <div className="pair">
      <DateField id="p-od" label="Počinje" value={x.from} onChange={from => from && set({ ...x, from })} />
      <DateField id="p-do" label="Do (nije obavezno)" value={x.until} onChange={until => set({ ...x, until })} />
    </div>
    <Area id="t-beleska" label="Beleška" value={x.note} onChange={note => set({ ...x, note })} />
  </>
)

const TaskFields = ({ x, set }: F<Task>) => {
  const { today } = usePlanner()
  const days: [string, string | null][] = [['Danas', today], ['Sutra', addDays(today, 1)], ['Rasporediću kasnije', null]]
  return (
  <>
    <div className="chips">
      {days.map(([label, date]) => <button key={label} type="button" className="chip" aria-pressed={x.date === date}
        onClick={() => set({ ...x, date, time: date ? x.time : null, end: date ? x.end : null })}>{label}</button>)}
    </div>
    <DateField id="t-dan" label="Dan" value={x.date} onChange={date => set({ ...x, date })} />
    {x.date && <TimeFields x={x} set={set} />}
    <Area id="t-beleska" label="Beleška" value={x.note} onChange={note => set({ ...x, note })} />
  </>
  )
}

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

const EntryFields = ({ x, set, focus }: F<Entry> & { focus?: boolean }) => (
  <>
    <Choice options={[['out', 'Trošak'], ['in', 'Prihod']]} value={x.flow} onChange={flow => set({ ...x, flow })} />
    <WalletPick label={x.flow === 'out' ? 'Odakle trošiš' : 'Gde ide'} value={x.wallet ?? 'card'} onChange={w => set({ ...x, wallet: w })} />
    <div className="pair">
      <Amount id="e-iznos" autoFocus={focus && !x.amount} label={`Iznos (${SIGN[currencyOf(x.wallet)]})`} required value={x.amount} onChange={n => set({ ...x, amount: n ?? 0 })} />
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

const TYPES: [ExamType, string][] = [['ispit', 'Ispit'], ['kolokvijum', 'Kolokvijum'], ['projekat', 'Projekat']]
function ExamHead({ x, set }: F<Exam>) {
  const { data } = usePlanner()
  const titles = data.courses.map(c => c.title)
  return (
    <>
      <Choice options={TYPES} value={x.type} onChange={type => set({ ...x, type })} />
      {data.courses.length > 0 && (
        <Pick label="Predmet (nije obavezno)">
          {data.courses.map(c => <button key={c.id} type="button" className="chip" aria-pressed={x.course === c.id} onClick={() => set(x.course === c.id
            ? { ...x, course: null } : { ...x, course: c.id, title: !x.title || titles.includes(x.title) ? c.title : x.title })}>{c.title}</button>)}
        </Pick>
      )}
    </>
  )
}
const ExamFields = ({ x, set }: F<Exam>) => (
  <>
    <div className="pair">
      <DateField id="is-dan" label={x.type === 'projekat' ? 'Rok' : 'Dan'} value={x.date} onChange={date => set({ ...x, date })} />
      <label>Vreme (nije obavezno)
        <input id="is-vreme" type="time" value={x.time ?? ''} onChange={e => set({ ...x, time: e.target.value || null })} />
      </label>
    </div>
    <Area id="is-beleska" label="Beleška (sala, literatura, bodovi)" value={x.note} onChange={note => set({ ...x, note })} />
  </>
)
const CourseFields = ({ x, set }: F<Course>) => (
  <>
    <label>ESPB (nije obavezno)
      <input id="pr-espb" type="number" inputMode="numeric" min={1} max={60} value={x.espb ?? ''} onChange={e => set({ ...x, espb: Math.floor(Number(e.target.value)) || null })} />
    </label>
    <fieldset>
      <legend>Ocena</legend>
      <Choice options={[['0', 'Nije'], ...[6, 7, 8, 9, 10].map((n): [string, string] => [String(n), String(n)])]} value={String(x.grade ?? 0)}
        onChange={v => set({ ...x, grade: Number(v) || null })} />
    </fieldset>
    <Area id="pr-beleska" label="Beleška" value={x.note} onChange={note => set({ ...x, note })} />
  </>
)
const SavingFields = ({ x, set }: F<Saving>) => (
  <div className="pair">
    <Amount id="st-iznos" label="Koliko (€)" required value={x.target} onChange={n => set({ ...x, target: n ?? 0 })} />
    <DateField id="st-rok" label="Do kada" value={x.due} onChange={due => set({ ...x, due })} />
  </div>
)

/** Raspored učenja: oblasti se podele po danima do ispita. */
function StudyForm({ exam, close }: { exam: Exam; close: () => void }) {
  const p = usePlanner()
  const [from, setFrom] = useState(p.today)
  const [days, setDays] = useState([0, 1, 2, 3, 4, 5, 6])
  const [review, setReview] = useState(exam.type !== 'projekat')
  // TimeFields radi nad obavezom, pa je ova samo nosi.
  const [t, setT] = useState(() => make.task('', p.today))
  const { save, remove } = planStudy(p.data, exam, { from, days, time: t.time, end: t.end ?? null, review }, p.today)
  return (
    <form className="sheet" onSubmit={e => {
      e.preventDefault()
      if (!save.length) return
      const before = p.data.tasks.filter(x => x.goalId === exam.id)
      save.forEach(p.save)
      remove.forEach(p.remove)
      p.notify('Učenje je u Planu', () => {
        save.filter(x => !before.some(b => b.id === x.id)).forEach(p.remove)
        before.forEach(p.save)
      })
      close()
    }}>
      <h2>Raspored učenja</h2>
      <p>{exam.title}, {longDate(exam.date!)}</p>
      <DateField id="uc-od" label="Počinjem" value={from} onChange={x => x && x >= p.today && setFrom(x)} />
      <fieldset>
        <legend>Kojim danima</legend>
        <div className="days">
          {DAY_SHORT.map((d, i) => <button key={d} type="button" aria-pressed={days.includes(i)}
            onClick={() => setDays(days.includes(i) ? days.filter(n => n !== i) : [...days, i])}>{d}</button>)}
        </div>
      </fieldset>
      <TimeFields x={t} set={setT} />
      <Choice options={[['da', 'Poslednji dan ponavljam'], ['ne', 'Bez ponavljanja']]} value={review ? 'da' : 'ne'} onChange={v => setReview(v === 'da')} />
      {save.length ? (
        <ul className="list preview">
          {save.map(x => <li key={x.id} className="row"><time>{shortDate(x.date!)}</time><div className="text"><span>{x.title}</span>
            {x.time && <small>{x.time}{x.end && `–${x.end}`}</small>}</div></li>)}
        </ul>
      ) : <p className="warn">Do ispita nema nijednog od izabranih dana.</p>}
      <button className="primary" disabled={!save.length}>Ubaci u Plan</button>
      <button type="button" className="plain" onClick={close}>Otkaži</button>
    </form>
  )
}

/** Pretraga svega: otkucaš, dodirneš i otvori se ta stavka. */
function Search({ close }: { close: () => void }) {
  const p = usePlanner()
  const [q, setQ] = useState('')
  const { data: d } = p
  const words = plain(q).split(/\s+/).filter(Boolean)
  const all: [string, Titled[]][] = [
    ['Obaveze', [...d.tasks].sort((a, b) => (b.date ?? '9999').localeCompare(a.date ?? '9999'))], ['Obaveze koje se ponavljaju', d.repeats],
    ['Beleške', d.notes], ['Novac', [...d.entries, ...d.bills, ...d.savings]], ['Fakultet', [...d.exams, ...d.courses]],
    ['Ciljevi i projekti', [...d.goals, ...d.projects]], ['Navike i rutine', [...d.routines, ...d.flows]],
    ['Jela', d.dishes], ['Kupovina i kuća', [...d.shops, ...d.chores]], ['Treninzi', [...d.workouts, ...d.sessions]],
    ['Putovanja', d.trips], ['Lista želja', d.wishes],
  ]
  const text = (x: Titled) => plain([x.title, 'note' in x && x.note, 'body' in x && x.body, 'why' in x && x.why, 'ingredients' in x && x.ingredients,
    'steps' in x && x.steps.map(s => s.title).join(' '), x.kind === 'entry' && d.categories.find(c => c.id === x.category)?.title].filter(Boolean).join(' '))
  const meta = (x: Titled) => {
    if (x.kind === 'entry') return `${shortDate(x.date)}, ${x.flow === 'in' ? '+' : '−'}${p.money(x.amount, currencyOf(x.wallet))}`
    if (x.kind === 'task') return x.date ? `${longDate(x.date)} ${x.date.slice(0, 4)}.${x.done ? ', urađeno' : ''}` : 'nije raspoređeno'
    if (x.kind === 'session') return longDate(x.date)
    if (x.kind === 'exam') return [x.type, x.date && longDate(x.date)].filter(Boolean).join(', ')
    if (x.kind === 'note') return x.body.slice(0, 90)
    return ''
  }
  const found = words.length ? all.map(([name, list]) => {
    const hits = list.filter(x => { const t = ` ${text(x)}`; return words.every(w => t.includes(w.length < 4 ? ` ${w}` : w)) })
    return { name, hits: hits.slice(0, 8), more: hits.length - 8 }
  }).filter(g => g.hits.length) : []
  return (
    <div className="sheet search-sheet">
      <h2>Pretraga</h2>
      <input id="nadji" className="search" type="search" autoFocus aria-label="Šta tražiš" placeholder="Obaveza, beleška, trošak, jelo…" autoComplete="off"
        value={q} onChange={e => setQ(e.target.value)} />
      {words.length > 0 && !found.length && <p className="soft">Ništa nije pronađeno.</p>}
      {found.map(g => (
        <section key={g.name}>
          <h3>{g.name}</h3>
          <ul className="list">
            {g.hits.map(x => <li key={x.id} className="row"><button className="text" onClick={() => p.edit(x)}><span>{x.title}</span>{meta(x) && <small>{meta(x)}</small>}</button></li>)}
          </ul>
          {g.more > 0 && <p className="soft">i još {g.more}, dopuni pretragu</p>}
        </section>
      ))}
      <button className="plain" onClick={close}>Zatvori</button>
    </div>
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
function MealForm({ date, slot: first, close }: { date: string; slot: Slot; close: () => void }) {
  const p = usePlanner()
  const menu = menuFor(p.data, date)
  const [slot, setSlot] = useState(first)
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
      <Choice options={SLOTS.map(s => [s.id, s.label])} value={slot} onChange={v => { setSlot(v); if (!t || t === menu.meals[slot]) setText(menu.meals[v] ?? '') }} />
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

/** Brzi unos: prvo izabereš šta unosiš, pa se otvori baš ta forma. */
function Capture({ close }: { close: () => void }) {
  const p = usePlanner()
  const { today, data } = p
  const last = data.entries.find(e => e.flow === 'out')?.wallet ?? 'card'
  const hour = new Date().getHours()
  const slot: Slot = hour < 11 ? 'dorucak' : hour < 16 ? 'rucak' : hour < 18 ? 'uzina' : 'vecera'
  const kinds: [string, string, () => void][] = [
    ['obaveze', 'Obaveza', () => p.create(make.task('', today, { date: today }))],
    ['novac', 'Trošak', () => p.create(make.entry('', today, { wallet: last }))],
    ['plus', 'Prihod', () => p.create(make.entry('', today, { flow: 'in' }))],
    ['kupovina', 'Kupovina', () => p.open({ type: 'shopping' })],
    ['ishrana', 'Obrok', () => p.open({ type: 'meal', date: today, slot })],
    ['treninzi', 'Aktivnost', () => p.create(make.session('', today))],
    ['kilaza', 'Kilaža', () => p.open({ type: 'kg' })],
    ['beleske', 'Beleška', () => p.create(make.note('', today))],
    ['fakultet', 'Ispit', () => p.create(make.exam('', today))],
    ['navike', 'Navika', () => p.create(make.routine('', today))],
    ['projekti', 'Projekat', () => p.create(make.goal('project', today))],
    ['zelje', 'Želja', () => p.create(make.wish('', today))],
  ]
  return (
    <div className="sheet">
      <h2>Šta unosiš?</h2>
      <div className="kinds">
        {kinds.map(([icon, label, go]) => <button key={label} onClick={go}><Icon name={icon} />{label}</button>)}
      </div>
      <button className="plain" onClick={close}>Otkaži</button>
    </div>
  )
}

/** Kupovina: ređaš stavke jednu za drugom, bez zatvaranja. */
function Shopping({ close }: { close: () => void }) {
  const p = usePlanner()
  const [text, setText] = useState('')
  const [added, setAdded] = useState<string[]>([])
  const add = () => {
    const titles = text.split(',').map(x => x.trim()).filter(Boolean)
    titles.forEach(t => p.save(make.shop(t, p.today)))
    setAdded([...added, ...titles])
    setText('')
  }
  return (
    <form className="sheet" onSubmit={e => { e.preventDefault(); add() }}>
      <h2>Za kupovinu</h2>
      <div className="quick">
        <input id="kupi" autoFocus aria-label="Šta kupuješ" placeholder="Npr. mleko, jaja, hleb" maxLength={300} autoComplete="off"
          enterKeyHint="next" value={text} onChange={e => setText(e.target.value)} />
        <button aria-label="Dodaj na spisak"><Icon name="plus" /></button>
      </div>
      <p className="soft" role="status">{added.length ? `Dodato: ${added.join(', ')}` : 'Više stvari odvoji zarezom ili dodaj jednu po jednu.'}</p>
      <button type="button" className="primary" onClick={() => { add(); close() }}>Gotovo</button>
    </form>
  )
}

function KgForm({ close }: { close: () => void }) {
  const p = usePlanner()
  const [kg, setKg] = useState<number | null>(null)
  return (
    <form className="sheet" onSubmit={e => {
      e.preventDefault()
      if (!kg || kg < 25 || kg > 350) return p.notify('Upiši kilažu, npr. 62,4')
      p.save({ id: `kg-${p.today}`, kind: 'weight', date: p.today, kg })
      p.notify('Kilaža je upisana')
      close()
    }}>
      <h2>Kilaža danas</h2>
      <Amount id="kg-brzo" label="Kilograma" required autoFocus value={null} onChange={setKg} />
      <button className="primary">Upiši</button>
      <button type="button" className="plain" onClick={close}>Otkaži</button>
    </form>
  )
}

const Pick = ({ label, children }: { label: string; children: ReactNode }) => (
  <fieldset><legend>{label}</legend><div className="chips">{children}</div></fieldset>
)

/** Kalendar i Health: prečica na telefonu kopira podatke, a ovde se zalepe. */
function IphoneSheet({ close }: { close: () => void }) {
  const p = usePlanner()
  const [raw, setRaw] = useState('')
  const [msg, setMsg] = useState('')
  const load = (text: string) => {
    const r = readShortcut(text, p.data, p.today)
    if (!r.events && !r.kg && !r.steps) return setMsg('U kopiranom tekstu nema podataka iz prečice.')
    r.save.forEach(p.save)
    r.remove.forEach(p.remove)
    p.notify(['Učitano', [r.events && `kalendar ${r.events}`, r.kg && 'kilaža', r.steps && 'koraci'].filter(Boolean).join(', ')].join(': '))
    close()
  }
  const paste = async () => {
    try { load(await navigator.clipboard.readText()) } catch { setMsg('Telefon nije dao pristup kopiranom tekstu. Zalepi ga u polje ispod.') }
  }
  return (
    <div className="sheet">
      <h2>Kalendar i Health</h2>
      <p>Pokreni prečicu Planer na telefonu, pa se vrati ovde i zalepi.</p>
      <button className="primary" onClick={paste}>Zalepi iz prečice</button>
      <p className="warn" role="status">{msg}</p>
      <label>Ili zalepi ručno
        <textarea id="precica" rows={3} value={raw} placeholder="kg;2026-12-27;62.4" onChange={e => setRaw(e.target.value)} />
      </label>
      {raw.trim() && <button className="secondary" onClick={() => load(raw)}>Učitaj</button>}
      <button className="plain" onClick={close}>Zatvori</button>
    </div>
  )
}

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
      <button className="secondary" onClick={() => p.open({ type: 'iphone' })}>Kalendar i Health</button>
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
