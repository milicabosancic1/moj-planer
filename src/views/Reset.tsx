import { useState } from 'react'
import { addDays, longDate, weekday } from '../dates'
import { free, routineDone, routineOn, spentBetween } from '../logic'
import { usePlanner } from '../planner'
import type { Week } from '../types'
import { AutoText, Band, Icon, Line } from '../ui'

const STEPS = [
  { id: 'obaveze', title: 'Isprazni listu obaveza', to: 'obaveze' },
  { id: 'kalendar', title: 'Pogledaj kalendar za narednu nedelju', to: 'kalendar' },
  { id: 'projekti', title: 'Izaberi sledeći korak za svaki projekat', to: 'projekti' },
  { id: 'novac', title: 'Upiši troškove i proveri račune', to: 'novac' },
  { id: 'kuca', title: 'Kuća i spisak za kupovinu', to: 'kuca' },
]

export function Reset() {
  const p = usePlanner()
  const { data: d } = p
  // Od petka se pregleda nedelja koja se završava, inače prethodna.
  const now = addDays(p.today, -weekday(p.today))
  const [monday, setMonday] = useState(weekday(p.today) >= 4 ? now : addDays(now, -7))
  const next = addDays(monday, 7)
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter(x => x <= p.today)

  const get = (date: string): Week => d.weeks.get(date)
    ?? { id: `week-${date}`, kind: 'week', date, good: '', hard: '', focus: '', done: {} }
  const w = get(monday)
  const n = get(next)

  const tasks = d.tasks.filter(t => t.date && t.date >= monday && t.date < next)
  const habit = days.flatMap(day => d.routines.filter(r => routineOn(r, day)).map(r => routineDone(d, r, day)))
  const spent = spentBetween(d, monday, next)
  const late = tasks.filter(t => !t.done && t.date! < p.today)

  return (
    <>
      <Band title="Nedeljni reset" sub={`${longDate(monday)} do ${longDate(addDays(monday, 6))}`}>
        <div className="month-nav">
          <button aria-label="Prethodna nedelja" onClick={() => setMonday(addDays(monday, -7))}><Icon name="prev" /></button>
          <button aria-label="Sledeća nedelja" disabled={next > p.today} onClick={() => setMonday(next)}><Icon name="next" /></button>
        </div>
        <div className="stats">
          <div><b>{tasks.filter(t => t.done).length}/{tasks.length}</b>obaveze</div>
          <div><b>{habit.length ? Math.round((habit.filter(Boolean).length / habit.length) * 100) : 0}%</b>navike</div>
          <div><b className="sum">{p.money(spent)}</b>troškovi</div>
        </div>
      </Band>
      <main className="cols" key={monday}>
        <section className="card">
          <h2>Osvrt</h2>
          <AutoText id="w-dobro" label="Šta je bilo dobro" value={w.good} onSave={good => p.save({ ...w, good })} />
          <AutoText id="w-tesko" label="Šta me je kočilo" value={w.hard} onSave={hard => p.save({ ...w, hard })} />
          <AutoText id="w-fokus" label={`Fokus za nedelju od ${longDate(next)}`} rows={2} value={n.focus}
            placeholder="Jedna stvar koja je najvažnija" onSave={focus => p.save({ ...n, focus })} />
        </section>
        <section className="card">
          <h2>Koraci</h2>
          <ul className="list">
            {STEPS.map(s => (
              <Line key={s.id} title={s.title} done={!!w.done[s.id]}
                onToggle={() => p.save({ ...w, done: { ...w.done, [s.id]: !w.done[s.id] } })}>
                <a className="chip" href={`#${s.to}`}>Otvori</a>
              </Line>
            ))}
          </ul>
          <p className="soft">Slobodno do kraja meseca: {p.money(free(d, p.today))}</p>
        </section>
        {late.length > 0 && (
          <section className="card">
            <div className="title">
              <h2>Nije završeno</h2>
              <button className="plain" onClick={() => {
                late.forEach(t => p.save({ ...t, date: null, time: null }))
                p.notify('Vraćeno u obaveze', () => late.forEach(p.save))
              }}>Vrati sve u obaveze</button>
            </div>
            <ul className="list">
              {late.map(t => <Line key={t.id} title={t.title} onOpen={() => p.edit(t)} onToggle={() => p.toggleTask(t)} />)}
            </ul>
          </section>
        )}
      </main>
    </>
  )
}
