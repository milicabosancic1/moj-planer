import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { flowStepDone, make, parseQuick, rowsFor } from './logic'
import { usePlanner } from './planner'
import type { Step } from './types'

const PATHS: Record<string, ReactNode> = {
  pocetna: <><path d="M4 11.500 12 4.500l8 7" /><path d="M6 10v9.500h12V10" /><path d="M10 19.500v-5h4v5" /></>,
  danas: <><path d="M4 7.500 6 9.500 9.500 5.500M4 16.500l2 2 3.500-4" /><path d="M13 7.500h7M13 16.500h7" /></>,
  kalendar: <><rect x="4" y="5.500" width="16" height="14.500" rx="3" /><path d="M4 10.500h16M8.500 3v4M15.500 3v4" /></>,
  obaveze: <><path d="M4 13.500 6.500 5h11l2.500 8.500V19H4z" /><path d="M4 13.500h4.500l1.500 2.500h4l1.500-2.500H20" /></>,
  navike: <><path d="M19.500 12a7.500 7.500 0 1 1-2.400-5.500" /><path d="M19.700 3.500v4h-4" /></>,
  rutine: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M5.600 18.400 7 17M17 7l1.400-1.400" /></>,
  projekti: <path d="M3.500 18.500v-12h6l2 2.500h9v9.500z" />,
  beleske: <><path d="M6 3.500h8l4 4v13H6z" /><path d="M9.500 11.500h5M9.500 15.500h5" /></>,
  reset: <><path d="M4 12h3l2.500-6 4 12 2.500-6h4" /></>,
  godina: <><circle cx="12" cy="12" r="8.500" /><path d="m15.500 8.500-2 5-5 2 2-5z" /></>,
  ciljevi: <><path d="M6 21V4" /><path d="M6 4.500h12l-3 4 3 4H6" /></>,
  zelje: <path d="m12 3.500 2.600 5.400 5.900.8-4.300 4.100 1 5.900-5.200-2.800-5.200 2.800 1-5.900-4.300-4.100 5.900-.8z" />,
  novac: <><path d="M4 7.500h16v12H4z" /><path d="M4 7.500 16 4v3.500M16 13.500h.01" /></>,
  putovanja: <path d="m3.500 11.500 17-7.500-7 17-2.500-7z" />,
  ishrana: <><path d="M7 3.500v17M4 3.500v4.500a3 3 0 0 0 6 0V3.500" /><path d="M17 20.500v-17c-2.500 1.500-3.500 4.500-3.500 9H17" /></>,
  treninzi: <path d="M7 7v10M4 9.500v5M17 7v10M20 9.500v5M7 12h10" />,
  kilaza: <><rect x="4" y="4" width="16" height="16.500" rx="3.500" /><path d="M8 10.500a5 5 0 0 1 8 0zM12 10.500l1.200-2" /></>,
  kuca: <><path d="M5 4h14v16.500H5z" /><path d="M5 9h14M8.500 6.500h.01" /><circle cx="12" cy="14.500" r="3" /></>,
  meni: <path d="M4 6.500h16M4 12h16M4 17.500h16" />,
  check: <path d="m5.500 12.500 4.200 4.200 9-9.500" />,
  more: <><circle cx="12" cy="8.500" r="3.700" /><path d="M4.500 20c.8-4 3.800-6 7.500-6s6.700 2 7.500 6" /></>,
  prev: <path d="m14.500 5-7 7 7 7" />,
  next: <path d="m9.500 5 7 7-7 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
}
export const Icon = ({ name }: { name: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2"
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>
)

export function Check({ done, label, onToggle }: { done: boolean; label: string; onToggle: () => void }) {
  return (
    <button className="check" role="checkbox" aria-checked={done} aria-label={label} onClick={onToggle}>
      <i>{done && <Icon name="check" />}</i>
    </button>
  )
}

/** Red liste: naslov (dodir otvara formu), dodatak i kvačica. */
export function Line({ title, meta, warn, time, done, onOpen, onToggle, children }: {
  title: string; meta?: string | false; warn?: boolean; time?: string | null; done?: boolean
  onOpen?: () => void; onToggle?: () => void; children?: ReactNode
}) {
  const text = <><span>{title}</span>{meta && <small className={warn ? 'warn' : ''}>{meta}</small>}</>
  return (
    <li className={done ? 'row done' : 'row'}>
      {time && <time>{time}</time>}
      {onOpen ? <button className="text" onClick={onOpen}>{text}</button> : <div className="text">{text}</div>}
      {children}
      {onToggle && <Check done={!!done} label={title} onToggle={onToggle} />}
    </li>
  )
}

export function QuickAdd({ id, label, placeholder, onAdd }: {
  id: string; label: string; placeholder: string; onAdd: (text: string) => void
}) {
  const [text, setText] = useState('')
  return (
    <form className="quick" onSubmit={e => {
      e.preventDefault()
      if (!text.trim()) return
      onAdd(text.trim())
      setText('')
    }}>
      <input id={id} aria-label={label} placeholder={placeholder} value={text} maxLength={200}
        enterKeyHint="done" autoComplete="off" onChange={e => setText(e.target.value)} />
      <button aria-label={`Dodaj: ${label}`}><Icon name="plus" /></button>
    </form>
  )
}

/** Čuva tekst kad zastaneš sa kucanjem, napustiš polje ili zatvoriš aplikaciju. */
function useAutoSave(value: string, onSave: (text: string) => void) {
  const [text, setText] = useState(value)
  const dirty = useRef<string | null>(null)
  const saver = useRef(onSave)
  const timer = useRef<number>(undefined)
  useEffect(() => { saver.current = onSave })
  useEffect(() => { if (dirty.current === null) setText(value) }, [value])
  const [flush] = useState(() => () => {
    clearTimeout(timer.current)
    if (dirty.current !== null) saver.current(dirty.current)
    dirty.current = null
  })
  useEffect(() => {
    const hide = () => { if (document.hidden) flush() }
    document.addEventListener('visibilitychange', hide)
    return () => { document.removeEventListener('visibilitychange', hide); flush() }
  }, [flush])
  return {
    value: text,
    onBlur: flush,
    onChange(e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
      setText(e.target.value)
      dirty.current = e.target.value
      clearTimeout(timer.current)
      timer.current = window.setTimeout(flush, 800)
    },
  }
}

interface Auto { id: string; label: string; value: string; placeholder?: string; onSave: (text: string) => void }
export const AutoText = ({ id, label, value, placeholder, rows = 3, onSave }: Auto & { rows?: number }) => (
  <label>{label}
    <textarea id={id} rows={rows} maxLength={5000} placeholder={placeholder} {...useAutoSave(value, onSave)} />
  </label>
)
export const AutoInput = ({ id, label, value, placeholder, onSave }: Auto) => (
  <input id={id} className="result" aria-label={label} maxLength={40} autoComplete="off" enterKeyHint="done"
    placeholder={placeholder} {...useAutoSave(value, onSave)} />
)

/** Zaglavlje svakog ekrana, sa ulazom u nalog. */
export function Band({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  const { open } = usePlanner()
  return (
    <header className="band">
      <div className="head">
        <div>
          <h1>{title}</h1>
          {sub && <p>{sub}</p>}
        </div>
        <button className="round" aria-label="Nalog i podaci" onClick={() => open({ type: 'settings' })}>
          <Icon name="more" />
        </button>
      </div>
      {children}
    </header>
  )
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>

export const Bar = ({ value, label, over }: { value: number; label: string; over?: boolean }) => (
  <div className={over ? 'progress over' : 'progress'}>
    <i style={{ width: `${Math.min(100, Math.max(0, value * 100))}%` }} />
    <b>{label}</b>
  </div>
)

export const stepsLabel = (steps: Step[]) => `${steps.filter(s => s.done).length}/${steps.length}`

/** Raspored jednog dana: rutine, navike i obaveze zajedno, prvo one sa vremenom. */
export function DayList({ date }: { date: string }) {
  const p = usePlanner()
  const rows = rowsFor(p.data, date)
  const timed = rows.filter(r => r.time)
  const loose = rows.filter(r => !r.time)

  const line = (r: (typeof rows)[number]) => {
    const props = { title: r.item.title, time: r.time, done: r.done }
    if (r.type === 'flow') {
      const n = r.item.steps.filter(s => flowStepDone(p.data, r.item, s, date)).length
      return <Line key={r.item.id} {...props} meta={`rutina, ${n}/${r.item.steps.length}`}
        onOpen={() => { location.hash = 'rutine' }} onToggle={() => p.toggleFlow(r.item, date)} />
    }
    if (r.type === 'routine') {
      return <Line key={r.item.id} {...props} meta="navika" onOpen={() => p.edit(r.item)} onToggle={() => p.toggleRoutine(r.item, date)} />
    }
    if (r.type === 'workout') {
      return <Line key={r.item.id} {...props} meta="trening" onOpen={() => { location.hash = 'treninzi' }} onToggle={() => p.toggleRow(r, date)} />
    }
    const goal = [...p.data.goals, ...p.data.projects].find(g => g.id === r.item.goalId)
    return <Line key={r.item.id} {...props} meta={[goal?.title, r.item.note].filter(Boolean).join(', ')}
      onOpen={() => p.edit(r.item)} onToggle={() => p.toggleTask(r.item)} />
  }

  return (
    <>
      <QuickAdd id="dodaj-dan" label="Nova obaveza za ovaj dan" placeholder="Dodaj, npr. 14:30 zubar"
        onAdd={text => { const q = parseQuick(text); p.save(make.task(q.title, p.today, { time: q.time, date })) }} />
      {!rows.length && <Empty>Ništa nije zakazano za ovaj dan.</Empty>}
      {timed.length > 0 && <ul className="list">{timed.map(line)}</ul>}
      {loose.length > 0 && (
        <section>
          {timed.length > 0 && <h2>Bilo kad u toku dana</h2>}
          <ul className="list">{loose.map(line)}</ul>
        </section>
      )}
    </>
  )
}
