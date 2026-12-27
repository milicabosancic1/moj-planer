import { useEffect, useState } from 'react'
import { DAY_SHORT, dayName, longDate, parse, shortDate, weekOf } from '../dates'
import { rowsFor } from '../logic'
import { usePlanner } from '../planner'
import { Band, DayList, Line } from '../ui'

export function Today() {
  const p = usePlanner()
  const [date, setDate] = useState(p.today)
  useEffect(() => setDate(p.today), [p.today])

  const rows = rowsFor(p.data, date)
  const done = rows.filter(r => r.done).length
  const late = date === p.today
    ? p.data.tasks.filter(t => t.date && t.date < p.today && !t.done).sort((a, b) => a.date!.localeCompare(b.date!))
    : []

  return (
    <>
      <Band title={dayName(date)} sub={longDate(date)}>
        <div className="week">
          {weekOf(p.today).map((d, i) => {
            const list = rowsFor(p.data, d)
            const part = list.length ? list.filter(r => r.done).length / list.length : 0
            return (
              <button key={d} aria-pressed={d === date} aria-label={`${dayName(d)}, ${longDate(d)}`}
                className={d === p.today ? 'now' : ''} onClick={() => setDate(d)}>
                {DAY_SHORT[i]}
                <b>{parse(d).getDate()}</b>
                <i><i style={{ width: `${part * 100}%` }} /></i>
              </button>
            )
          })}
        </div>
      </Band>
      <main>
        {late.length > 0 && (
          <section className="card late">
            <div className="title">
              <h2>Ostalo od ranije</h2>
              <button className="plain" onClick={() => late.forEach(t => p.save({ ...t, date: p.today }))}>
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
          {rows.length > 0 && <p className="count">{done} od {rows.length} urađeno</p>}
        </div>
        <DayList key={date} date={date} />
      </main>
    </>
  )
}
