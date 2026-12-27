import { useState } from 'react'
import { addDays, DAY_SHORT, dayName, longDate, shortDate, weekday, weekOf } from '../dates'
import { lastResult, make, routineOn, sessionFor, step } from '../logic'
import { usePlanner } from '../planner'
import type { Session, Workout } from '../types'
import { AutoInput, Band, Check, Empty, Line, QuickAdd } from '../ui'

export function Workouts() {
  const p = usePlanner()
  const { data: d } = p
  const [date, setDate] = useState(p.today)
  const week = weekOf(p.today)
  const finished = d.sessions.filter(s => s.done)
  const thisWeek = finished.filter(s => s.date >= week[0] && s.date <= week[6])
  const minutes = thisWeek.reduce((n, s) => n + (s.minutes ?? 0), 0)
  const today = d.workouts.filter(w => routineOn(w, date))
  const others = d.workouts.filter(w => !today.includes(w))

  return (
    <>
      <Band title="Treninzi" sub={date === p.today ? `Danas, ${longDate(date)}` : `${dayName(date)}, ${longDate(date)}`}>
        <div className="week">
          {week.map((x, i) => {
            const n = d.workouts.filter(w => routineOn(w, x)).length
            const done = finished.filter(s => s.date === x).length
            return (
              <button key={x} aria-pressed={x === date} className={x === p.today ? 'now' : ''} onClick={() => setDate(x)}
                aria-label={`${dayName(x)}, planirano ${n}, urađeno ${done}`}>
                {DAY_SHORT[i]}
                <b>{Number(x.slice(8))}</b>
                <i style={n || done ? undefined : { visibility: 'hidden' }}><i style={{ width: done ? '100%' : 0 }} /></i>
              </button>
            )
          })}
        </div>
        <div className="stats">
          <div><b>{thisWeek.length}</b>ove nedelje</div>
          <div><b>{minutes}</b>minuta</div>
          <div><b>{finished.filter(s => s.date.startsWith(p.today.slice(0, 7))).length}</b>ovog meseca</div>
        </div>
      </Band>
      <main>
        {!d.workouts.length && <Empty>Napravi plan, npr. noge ili leđa, dodaj vežbe i izaberi dane. Sam će se pojaviti u rasporedu.</Empty>}
        {d.workouts.length > 0 && !today.length && <Empty>Za ovaj dan nema planiranog treninga.</Empty>}
        {today.map(w => <Plan key={w.id + date} workout={w} date={date} />)}
        <div className="chips">
          <button className="chip" onClick={() => p.create(make.session('', p.today, date))}>Upiši šetnju ili drugu aktivnost</button>
        </div>
        {others.length > 0 && (
          <section>
            <h2>Ostali planovi</h2>
            <ul className="list">
              {others.map(w => <Line key={w.id} title={w.title} onOpen={() => p.edit(w)}
                meta={w.days.map(i => DAY_SHORT[i]).join(', ') || 'bez određenih dana'}>
                <button className="chip" onClick={() => p.save({ ...sessionFor(d, w, date), done: true })}>Uradila sam</button>
              </Line>)}
            </ul>
          </section>
        )}
        <button className="primary" onClick={() => p.create({ ...make.workout('', p.today), days: [weekday(date)] })}>Novi plan treninga</button>
        {finished.length > 0 && (
          <section>
            <h2>Urađeno</h2>
            <ul className="list">
              {finished.filter(s => s.date > addDays(p.today, -60)).map(s => <Line key={s.id} title={s.title} onOpen={() => p.edit(s)}
                meta={[shortDate(s.date), s.minutes && `${s.minutes} min`, s.note].filter(Boolean).join(', ')} />)}
            </ul>
          </section>
        )}
      </main>
    </>
  )
}

function Plan({ workout: w, date }: { workout: Workout; date: string }) {
  const p = usePlanner()
  const s = sessionFor(p.data, w, date)
  const put = (x: Partial<Session>) => p.save({ ...s, title: w.title, ...x })
  return (
    <section className="card">
      <button className="text head-text" onClick={() => p.edit(w)}>
        <span>{w.title}</span>
        <small>{[w.time && `u ${w.time}`, w.days.map(i => DAY_SHORT[i]).join(', ')].filter(Boolean).join(', ')}</small>
      </button>
      <ul className="list">
        {w.steps.map(x => {
          const last = lastResult(p.data, x.id, date)
          const done = !!s.ticks[x.id]
          return (
            <li key={x.id} className={done ? 'row exercise done' : 'row exercise'}>
              <div className="text"><span>{x.title}</span></div>
              <Check done={done} label={x.title} onToggle={() => put({ ticks: { ...s.ticks, [x.id]: !done } })} />
              <AutoInput id={`rez-${x.id}`} label={`Rezultat: ${x.title}`} value={s.results[x.id] ?? ''}
                placeholder={last ? `prošli put ${last}` : 'npr. 20 kg'} onSave={t => put({ results: { ...s.results, [x.id]: t.trim() } })} />
            </li>
          )
        })}
      </ul>
      <QuickAdd id={`vezba-${w.id}`} label="Nova vežba" placeholder="Dodaj vežbu, npr. čučanj 3x12"
        onAdd={t => p.save({ ...w, steps: [...w.steps, step(t)] })} />
      {s.done
        ? <button className="secondary" onClick={() => p.edit(s)}>Urađeno{s.minutes ? `, ${s.minutes} min` : '. Upiši trajanje'}</button>
        : <button className="primary" onClick={() => { put({ done: true }); p.notify('Trening je upisan', () => p.save(s)) }}>Završi trening</button>}
    </section>
  )
}
