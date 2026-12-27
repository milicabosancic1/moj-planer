import { useState } from 'react'
import { addDays, addMonths, monthName, parse } from '../dates'
import { duration, money, routineDone, routineOn, rowsFor, spentBetween, spentIn } from '../logic'
import { usePlanner } from '../planner'
import { Band, Bar, Empty, Icon } from '../ui'

const hours = (min: number) => `${String(Math.round(min / 6) / 10).replace('.', ',')} h`

export function Month() {
  const p = usePlanner()
  const { data: d, today } = p
  const [first, setFirst] = useState(`${today.slice(0, 7)}-01`)
  const next = addMonths(first, 1)
  const current = first.slice(0, 7) === today.slice(0, 7)
  // Tekući mesec se poredi sa istim brojem dana prošlog.
  const end = current ? addDays(today, 1) : next
  const before = addMonths(first, -1)
  const beforeEnd = current ? [addDays(before, parse(today).getDate()), first].sort()[0] : first

  const days: string[] = []
  for (let x = first; x < end; x = addDays(x, 1)) days.push(x)

  const rows = days.flatMap(x => rowsFor(d, x))
  const tasks = rows.filter(r => r.type === 'task' || r.type === 'repeat')
  const share = (list: boolean[]) => (list.length ? list.filter(Boolean).length / list.length : 0)
  const habits = d.routines.map(r => ({ r, on: days.filter(x => routineOn(r, x)) })).filter(h => h.on.length)
    .map(({ r, on }) => ({ r, n: on.filter(x => routineDone(d, r, x)).length, of: on.length }))
    .sort((a, b) => b.n / b.of - a.n / a.of)
  const habitShare = share(habits.flatMap(h => [...Array(h.of)].map((_, i) => i < h.n)))
  const sessions = d.sessions.filter(s => s.done && s.date >= first && s.date < end)

  const time = new Map<string, number>()
  tasks.forEach(r => { if (r.time && r.end) time.set(r.item.title, (time.get(r.item.title) ?? 0) + duration(r.time, r.end)) })
  const top = [...time].sort((a, b) => b[1] - a[1]).slice(0, 6)

  const spent = spentBetween(d, first, end)
  const old = spentBetween(d, before, beforeEnd)
  const cats = [...d.categories.map(c => ({ id: c.id as string | null, title: c.title })), { id: null, title: 'Bez kategorije' }]
    .map(c => ({ ...c, now: spentIn(d, first, end, c.id), old: spentIn(d, before, beforeEnd, c.id) }))
    .filter(c => c.now || c.old).sort((a, b) => b.now - a.now)
  const most = Math.max(1, ...cats.map(c => c.now))
  const diff = (now: number, was: number) => {
    const x = Math.round(now - was)
    return x === 0 ? 'isto kao prošlog meseca' : `${p.money(Math.abs(x))} ${x > 0 ? 'više' : 'manje'} nego prošlog meseca`
  }

  const kg = d.weights.filter(w => w.date >= first && w.date < end)
  const steps = d.steps.filter(s => s.date >= first && s.date < end)
  const walk = steps.length ? Math.round(steps.reduce((a, s) => a + s.count, 0) / steps.length) : 0
  const change = kg.length > 1 ? Math.round((kg[kg.length - 1].kg - kg[0].kg) * 10) / 10 : null

  return (
    <>
      <Band title={monthName(first)} sub={`Pregled meseca, ${parse(first).getFullYear()}.`}>
        <div className="month-nav">
          <button aria-label="Prethodni mesec" onClick={() => setFirst(before)}><Icon name="prev" /></button>
          <button aria-label="Sledeći mesec" disabled={current} onClick={() => setFirst(next)}><Icon name="next" /></button>
        </div>
        <div className="stats">
          <div><b>{tasks.filter(r => r.done).length}/{tasks.length}</b>obaveze</div>
          <div><b>{habits.length ? `${Math.round(habitShare * 100)}%` : '–'}</b>navike</div>
          <div><b>{sessions.length}</b>treninzi</div>
        </div>
      </Band>
      <main className="cols">
        <section className="card">
          <div className="title"><h2>Potrošeno</h2><a href="#novac">Otvori</a></div>
          <p className="big">{p.money(spent)}</p>
          {old > 0 && <p className="soft">{diff(spent, old)}{current && ', do istog dana'}</p>}
          {!cats.length && <Empty>Još nema troškova.</Empty>}
          {cats.map(c => (
            <div key={c.id ?? 'bez'} className="budget">
              <span>{c.title}</span>
              <Bar value={c.now / most} label={p.money(c.now)} />
              {c.old > 0 && <small>{diff(c.now, c.old)}</small>}
            </div>
          ))}
          {money(d, first.slice(0, 7)).billsPaid > 0 && <p className="soft">Plus plaćeni računi: {p.money(money(d, first.slice(0, 7)).billsPaid)}</p>}
        </section>
        <section className="card">
          <h2>Gde ti ide vreme</h2>
          {!top.length && <Empty>Kad obavezi upišeš vreme od–do, ovde vidiš koliko ti sati ode na šta.</Empty>}
          {top.map(([title, min]) => (
            <div key={title} className="budget"><span>{title}</span><Bar value={min / top[0][1]} label={hours(min)} /></div>
          ))}
        </section>
        <section className="card">
          <h2>Navike</h2>
          {!habits.length && <Empty>Još nema navika u ovom mesecu.</Empty>}
          {habits.map(h => (
            <div key={h.r.id} className="budget"><span>{h.r.title}</span><Bar value={h.n / h.of} label={`${h.n}/${h.of}`} /></div>
          ))}
        </section>
        <section className="card">
          <h2>Telo</h2>
          <dl className="purse">
            <div><dt>Treninzi</dt><dd>{sessions.length}</dd></div>
            <div><dt>Minuta treninga</dt><dd>{sessions.reduce((a, s) => a + (s.minutes ?? 0), 0)}</dd></div>
            {walk > 0 && <div><dt>Koraka dnevno</dt><dd>{new Intl.NumberFormat('sr-Latn-RS').format(walk)}</dd></div>}
            {kg.length > 0 && <div><dt>Kilaža</dt><dd>{kg[kg.length - 1].kg.toFixed(1).replace('.', ',')} kg</dd></div>}
            {change !== null && <div><dt>Promena</dt><dd>{change > 0 ? '+' : change < 0 ? '−' : ''}{Math.abs(change).toFixed(1).replace('.', ',')} kg</dd></div>}
          </dl>
        </section>
      </main>
    </>
  )
}
