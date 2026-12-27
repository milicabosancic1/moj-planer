import type { ReactNode } from 'react'
import { addDays, dayName, daysBetween, dueLabel, longDate, plural, weekday } from '../dates'
import { balance, choresFor, free, menuFor, routineDone, routineOn, rowsFor, SLOTS, WALLETS } from '../logic'
import { usePlanner } from '../planner'
import { away } from './School'
import { Band, Bar, Empty, Line } from '../ui'

const Card = ({ title, to, children }: { title: string; to: string; children: ReactNode }) => (
  <section className="card">
    <div className="title"><h2>{title}</h2><a href={`#${to}`}>Otvori</a></div>
    {children}
  </section>
)

export function Home() {
  const p = usePlanner()
  const { data: d, today } = p
  const hour = new Date().getHours()
  const hello = hour < 5 || hour >= 18 ? 'Dobro veče' : hour < 11 ? 'Dobro jutro' : 'Dobar dan'
  const rows = rowsFor(d, today)
  const open = rows.filter(r => !r.done)
  const habits = d.routines.filter(r => routineOn(r, today))
  const left = free(d, today)
  const focus = d.weeks.get(addDays(today, -weekday(today)))?.focus
  const plans = [...d.goals, ...d.projects].filter(g => !g.done && !g.waiting)
    .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999')).slice(0, 3)
  const trip = d.trips.find(t => t.from && (t.to ?? t.from) >= today)
  const chores = choresFor(d, today)
  const exam = d.exams.find(x => !x.done && x.date && x.date >= today)
  const { meals } = menuFor(d, today)
  const inbox = d.tasks.filter(t => !t.date && !t.done).length

  return (
    <>
      <Band title={d.settings.name ? `${hello}, ${d.settings.name}` : hello} sub={`${dayName(today)}, ${longDate(today)}`}>
        {focus && <p className="focus">Fokus ove nedelje: {focus}</p>}
        <div className="stats">
          <a href="#plan"><b>{rows.length - open.length}/{rows.length}</b>urađeno danas</a>
          <a href="#navike"><b>{habits.filter(r => routineDone(d, r, today)).length}/{habits.length}</b>navike</a>
          <a href="#obaveze"><b>{inbox}</b>za raspored</a>
        </div>
      </Band>
      <main className="cols">
        <Card title="Sledeće na redu" to="plan">
          {!open.length && <Empty>{rows.length ? 'Sve za danas je gotovo.' : 'Danas ništa nije zakazano.'}</Empty>}
          <ul className="list">
            {open.slice(0, 5).map(r => (
              <Line key={r.item.id} title={r.item.title} time={r.time} end={r.end}
                onToggle={() => p.toggleRow(r, today)} />
            ))}
          </ul>
        </Card>
        {exam && (
          <Card title="Fakultet" to="fakultet">
            <button className="text" onClick={() => p.edit(exam)}><span>{exam.title}</span><small>{exam.type}, {away(exam.date!, today)}</small></button>
            {exam.steps.length > 0 && <Bar value={exam.steps.filter(s => s.done).length / exam.steps.length}
              label={`${exam.steps.filter(s => s.done).length}/${exam.steps.length}`} />}
          </Card>
        )}
        <Card title="Novac" to="novac">
          <dl className="purse">
            {WALLETS.map(w => <div key={w.id}><dt>{w.label}</dt><dd>{p.money(balance(d, w.id), w.currency)}</dd></div>)}
          </dl>
          <p className={left < 0 ? 'warn' : 'soft'}>Slobodno do kraja meseca: {p.money(left)}</p>
        </Card>
        {SLOTS.some(s => meals[s.id]) && (
          <Card title="Jelovnik" to="ishrana">
            <dl className="meals">
              {SLOTS.filter(s => meals[s.id]).map(s => <div key={s.id}><dt>{s.label}</dt><dd>{meals[s.id]}</dd></div>)}
            </dl>
          </Card>
        )}
        <Card title="Ciljevi i projekti" to="ciljevi">
          {!plans.length && <Empty>Još nema ciljeva.</Empty>}
          {plans.map(g => (
            <div key={g.id} className="mini">
              <button className="text" onClick={() => p.edit(g)}>
                <span>{g.title}</span>
                {g.due && <small className={g.due < today ? 'warn' : ''}>{dueLabel(g.due, today)}</small>}
              </button>
              {g.steps.length > 0 && <Bar value={g.steps.filter(s => s.done).length / g.steps.length}
                label={`${g.steps.filter(s => s.done).length}/${g.steps.length}`} />}
            </div>
          ))}
        </Card>
        {trip && (
          <Card title="Putovanje" to="putovanja">
            <p className="big">{trip.title}</p>
            <p className="soft">{trip.from! <= today ? 'u toku'
              : `još ${daysBetween(today, trip.from!)} ${plural(daysBetween(today, trip.from!), 'dan', 'dana', 'dana')}`}</p>
          </Card>
        )}
        {chores.length > 0 && (
          <Card title="Kuća" to="kuca">
            <ul className="list">
              {chores.slice(0, 4).map(c => (
                <Line key={c.id} title={c.title} onToggle={() => {
                  p.save({ ...c, last: today })
                  p.notify('Urađeno', () => p.save(c))
                }} />
              ))}
            </ul>
          </Card>
        )}
      </main>
    </>
  )
}
