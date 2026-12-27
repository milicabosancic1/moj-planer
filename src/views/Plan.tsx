import { useEffect, useState } from 'react'
import { addDays, addMonths, DAY_SHORT, dayName, longDate, monthGrid, monthName, parse, shortDate, weekOf } from '../dates'
import { repeatsOn, rowsFor } from '../logic'
import { usePlanner } from '../planner'
import { DayList } from '../DayList'
import { Band, Icon, Line } from '../ui'

/** Dan na dlanu, a iznad njega nedelja koja se širi u ceo mesec. */
export function Plan() {
  const p = usePlanner()
  const { today, data: d } = p
  const [date, setDate] = useState(today)
  const [open, setOpen] = useState(false)
  const [hours, setHours] = useState(() => localStorage.getItem('planer-sati') === '1')
  const show = (on: boolean) => { localStorage.setItem('planer-sati', on ? '1' : '0'); setHours(on) }
  // Nedelja ili mesec koji se vidi; ne mora da sadrži izabrani dan.
  const [view, setView] = useState(today)
  const pick = (x: string) => { setDate(x); setView(x) }
  useEffect(() => { setDate(today); setView(today) }, [today])

  const plans = [...d.goals, ...d.projects].filter(g => g.due && !g.done)
  const tripsOn = (x: string) => d.trips.filter(t => t.from && t.from <= x && x <= (t.to ?? t.from))
  const move = (n: number) => setView(open ? addMonths(view, n) : addDays(view, 7 * n))

  const rows = rowsFor(d, date)
  const late = date === today
    ? d.tasks.filter(t => t.date && t.date < today && !t.done).sort((a, b) => a.date!.localeCompare(b.date!))
    : []
  const week = weekOf(view)

  return (
    <>
      <Band title={date === today ? 'Danas' : dayName(date)} sub={date === today ? `${dayName(date)}, ${longDate(date)}` : longDate(date)}>
        <div className="month-nav plan-nav">
          <button aria-label={open ? 'Prethodni mesec' : 'Prethodna nedelja'} onClick={() => move(-1)}><Icon name="prev" /></button>
          <b>{open || week[0].slice(0, 7) === week[6].slice(0, 7) ? `${monthName(open ? view : week[0])} ${parse(open ? view : week[0]).getFullYear()}.`
            : `${shortDate(week[0])} – ${shortDate(week[6])}`}</b>
          <button aria-label={open ? 'Sledeći mesec' : 'Sledeća nedelja'} onClick={() => move(1)}><Icon name="next" /></button>
        </div>
        {open ? (
          <div className="month">
            {DAY_SHORT.map(x => <span key={x}>{x}</span>)}
            {monthGrid(view).map(x => {
              // Navike, rutine i svakodnevne obaveze bi obojile svaki dan, pa ih tačke izostavljaju.
              const tasks = [...d.tasks.filter(t => t.date === x).map(t => ({ id: t.id, done: t.done })),
                ...repeatsOn(d, x).filter(r => r.freq !== 'day').map(r => ({ id: r.id, done: !!d.days.get(x)?.done[r.id] }))]
              const due = plans.some(g => g.due === x) || d.exams.some(e => e.date === x && !e.done)
              const trip = tripsOn(x).length > 0
              return (
                <button key={x} aria-pressed={x === date}
                  aria-label={`${dayName(x)}, ${longDate(x)}, obaveza: ${tasks.length}${due ? ', rok' : ''}${trip ? ', putovanje' : ''}`}
                  className={[x === today && 'now', trip && 'trip', x.slice(0, 7) !== view.slice(0, 7) && 'out'].filter(Boolean).join(' ')}
                  onClick={() => pick(x)}>
                  {parse(x).getDate()}
                  <i>
                    {due && <b className="due" />}
                    {tasks.slice(0, 3).map(t => <b key={t.id} className={t.done ? 'done' : ''} />)}
                  </i>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="week">
            {week.map((x, i) => {
              const list = rowsFor(d, x)
              const part = list.length ? list.filter(r => r.done).length / list.length : 0
              return (
                <button key={x} aria-pressed={x === date} aria-label={`${dayName(x)}, ${longDate(x)}`}
                  className={x === today ? 'now' : ''} onClick={() => pick(x)}>
                  {DAY_SHORT[i]}
                  <b>{parse(x).getDate()}</b>
                  <i><i style={{ width: `${part * 100}%` }} /></i>
                </button>
              )
            })}
          </div>
        )}
        <div className="month-nav under">
          <button className="wide-btn" aria-expanded={open} onClick={() => { setOpen(!open); setView(date) }}>{open ? 'Prikaži nedelju' : 'Prikaži mesec'}</button>
          {(date !== today || !(open ? view.slice(0, 7) === today.slice(0, 7) : week.includes(today))) &&
            <button className="wide-btn" onClick={() => pick(today)}>Vrati na danas</button>}
        </div>
      </Band>
      <main>
        {tripsOn(date).map(t => <p key={t.id} className="due-note">Putovanje: {t.title}</p>)}
        {plans.filter(g => g.due === date).map(g => <p key={g.id} className="due-note">Rok: {g.title}</p>)}
        {late.length > 0 && (
          <section className="card late">
            <div className="title">
              <h2>Ostalo od ranije</h2>
              <button className="plain" onClick={() => late.forEach(t => p.save({ ...t, date: today }))}>
                Prebaci sve na danas
              </button>
            </div>
            <ul className="list">
              {late.map(t => <Line key={t.id} title={t.title} meta={shortDate(t.date!)}
                onOpen={() => p.edit(t)} onToggle={() => p.toggleTask(t)} />)}
            </ul>
          </section>
        )}
        <div className="title">
          <h2>Raspored</h2>
          {rows.length > 0 && <p className="count">{rows.filter(r => r.done).length} od {rows.length} urađeno</p>}
        </div>
        <div className="choice" role="group" aria-label="Prikaz dana">
          <button aria-pressed={!hours} onClick={() => show(false)}>Lista</button>
          <button aria-pressed={hours} onClick={() => show(true)}>Po satima</button>
        </div>
        <DayList key={date} date={date} hours={hours} />
      </main>
    </>
  )
}
