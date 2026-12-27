import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { todayIso } from './dates'
import { flowDone, flowKey, flowStepDone, formatMoney, make, sessionFor, skipKey, split } from './logic'
import type { Store } from './store'
import type { Item } from './types'
import { PlannerContext, type Planner, type Sheet } from './planner'
import { Band, Icon, QuickAdd } from './ui'
import { GROUPS, VIEWS } from './nav'
import { Sheets, type Account } from './Sheets'

const tabFromHash = () => {
  const id = location.hash.slice(1).replace(/^(danas|kalendar)$/, 'plan')
  return id === 'meni' || VIEWS.some(v => v.id === id) ? id : 'pocetna'
}

function useToday() {
  const [today, setToday] = useState(todayIso)
  useEffect(() => {
    const check = () => setToday(todayIso())
    const timer = setInterval(check, 30000)
    document.addEventListener('visibilitychange', check)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check) }
  }, [])
  return today
}

const Links = ({ tab }: { tab: string }) => GROUPS.map(g => (
  <div key={g.title} className="group">
    {g.title && <h2>{g.title}</h2>}
    {g.views.map(v => (
      <a key={v.id} href={`#${v.id}`} aria-current={v.id === tab ? 'page' : undefined}>
        <Icon name={v.id} />{v.label}
      </a>
    ))}
  </div>
))

const Menu = () => <><Band title="Meni" /><main className="menu"><Links tab="" /></main></>

export function App({ store, account }: { store: Store; account: Account }) {
  const today = useToday()
  const [items, setItems] = useState<Item[]>()
  const [error, setError] = useState('')
  const [tab, setTab] = useState(tabFromHash)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null)
  const timer = useRef<number>(undefined)

  useEffect(() => store.subscribe(setItems, setError), [store])
  useEffect(() => {
    const sync = () => setTab(tabFromHash())
    addEventListener('hashchange', sync)
    return () => removeEventListener('hashchange', sync)
  }, [])
  useEffect(() => { scrollTo(0, 0) }, [tab])

  const notify = useCallback((text: string, undo?: () => void) => {
    clearTimeout(timer.current)
    setToast({ text, undo })
    timer.current = window.setTimeout(() => setToast(null), 5000)
  }, [])

  const data = useMemo(() => split(items ?? []), [items])

  const planner = useMemo<Planner>(() => {
    const save = (item: Item) => {
      store.put(item).catch(() => notify('Izmena nije sačuvana. Pokušaj ponovo.'))
    }
    const tick = (date: string, changes: Record<string, boolean>) =>
      save({ id: `day-${date}`, kind: 'day', date, done: { ...data.days.get(date)?.done, ...changes } })
    const self: Planner = {
      today, data, save, notify,
      open: setSheet,
      edit: (item, date) => setSheet({ type: 'item', item, date }),
      create: item => setSheet({ type: 'item', item, isNew: true }),
      money: formatMoney,
      remove(item) {
        store.remove(item.id).catch(() => notify('Brisanje nije uspelo. Pokušaj ponovo.'))
        notify('Obrisano', () => save(item))
      },
      toggleTask(task) {
        const done = !task.done
        save({ ...task, done })
        const goal = [...data.goals, ...data.projects, ...data.exams].find(g => g.id === task.goalId)
        if (goal?.steps.some(s => s.id === task.stepId)) {
          save({ ...goal, steps: goal.steps.map(s => (s.id === task.stepId ? { ...s, done } : s)) })
        }
      },
      toggleStep(goal, stepId) {
        const done = !goal.steps.find(s => s.id === stepId)?.done
        save({ ...goal, steps: goal.steps.map(s => (s.id === stepId ? { ...s, done } : s)) })
        const task = data.tasks.find(t => t.goalId === goal.id && t.stepId === stepId)
        if (task) save({ ...task, done })
      },
      toggleRoutine: (r, date) => tick(date, { [r.id]: !data.days.get(date)?.done[r.id] }),
      toggleFlow(f, date, stepId) {
        const all = !flowDone(data, f, date)
        tick(date, Object.fromEntries(f.steps.filter(s => !stepId || s.id === stepId)
          .map(s => [flowKey(f, s), stepId ? !flowStepDone(data, f, s, date) : all])))
      },
      skip(r, date) {
        tick(date, { [skipKey(r)]: true })
        notify('Preskočeno za taj dan', () => tick(date, { [skipKey(r)]: false }))
      },
      toggleRow(r, date) {
        if (r.type === 'task') self.toggleTask(r.item)
        else if (r.type === 'exam') save({ ...r.item, done: !r.done })
        else if (r.type === 'repeat') tick(date, { [r.item.id]: !r.done })
        else if (r.type === 'routine') self.toggleRoutine(r.item, date)
        else if (r.type === 'flow') self.toggleFlow(r.item, date)
        else {
          const s = sessionFor(data, r.item, date)
          save({ ...s, done: !s.done })
        }
      },
    }
    return self
  }, [today, data, store, notify])

  const View = VIEWS.find(v => v.id === tab)?.view ?? Menu
  const bar = (id: string, label: string) => (
    <a href={`#${id}`} aria-current={id === tab || (id === 'meni' && !['pocetna', 'plan', 'novac'].includes(tab)) ? 'page' : undefined}>
      <Icon name={id} />{label}
    </a>
  )

  return (
    <PlannerContext.Provider value={planner}>
      <nav className="side" aria-label="Meni">
        <b className="brand">Moj planer</b>
        <Links tab={tab} />
      </nav>
      <div className="app">
        {error && <p className="error" role="alert">{error}</p>}
        <div className="catch">
          <QuickAdd id="misao" label="Zapiši misao" placeholder="Zapiši misao, rasporedićeš je kasnije"
            onAdd={title => { planner.save(make.task(title, today)); notify('Dodato u obaveze') }} />
        </div>
        {items ? <View key={tab} /> : !error && <div className="splash" aria-label="Učitavanje" />}
      </div>
      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && <button onClick={() => { toast.undo!(); setToast(null) }}>Vrati</button>}
        </div>
      )}
      <nav className="tabs" aria-label="Glavni meni">
        {bar('pocetna', 'Početna')}
        {bar('plan', 'Plan')}
        <button className="add" aria-label="Brzi unos" onClick={() => setSheet({ type: 'capture' })}><Icon name="plus" /></button>
        {bar('novac', 'Novac')}
        {bar('meni', 'Meni')}
      </nav>
      {sheet && <Sheets sheet={sheet} account={account} items={items ?? []} close={() => setSheet(null)} />}
    </PlannerContext.Provider>
  )
}
