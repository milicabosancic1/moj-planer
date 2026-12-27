import { useState } from 'react'
import { addMonths, DAY_SHORT, dayName, longDate, monthGrid, monthName, parse } from '../dates'
import { usePlanner } from '../planner'
import { Band, DayList, Icon } from '../ui'

export function Calendar() {
  const p = usePlanner()
  const [date, setDate] = useState(p.today)
  const [month, setMonth] = useState(p.today)
  const plans = [...p.data.goals, ...p.data.projects].filter(g => g.due && !g.done)
  const tripsOn = (d: string) => p.data.trips.filter(t => t.from && t.from <= d && d <= (t.to ?? t.from))

  return (
    <>
      <Band title={monthName(month)} sub={`${parse(month).getFullYear()}.`}>
        <div className="month-nav">
          <button aria-label="Prethodni mesec" onClick={() => setMonth(addMonths(month, -1))}><Icon name="prev" /></button>
          <button onClick={() => { setMonth(p.today); setDate(p.today) }}>Danas</button>
          <button aria-label="Sledeći mesec" onClick={() => setMonth(addMonths(month, 1))}><Icon name="next" /></button>
        </div>
        <div className="month">
          {DAY_SHORT.map(d => <span key={d}>{d}</span>)}
          {monthGrid(month).map(d => {
            // Navike i rutine se ponavljaju, pa tačke pokazuju samo jednokratne obaveze.
            const tasks = p.data.tasks.filter(t => t.date === d)
            const due = plans.some(g => g.due === d)
            const trip = tripsOn(d).length > 0
            return (
              <button key={d} aria-pressed={d === date}
                aria-label={`${dayName(d)}, ${longDate(d)}, obaveza: ${tasks.length}${due ? ', rok' : ''}${trip ? ', putovanje' : ''}`}
                className={[d === p.today && 'now', trip && 'trip', d.slice(0, 7) !== month.slice(0, 7) && 'out'].filter(Boolean).join(' ')}
                onClick={() => setDate(d)}>
                {parse(d).getDate()}
                <i>
                  {due && <b className="due" />}
                  {tasks.slice(0, 3).map(t => <b key={t.id} className={t.done ? 'done' : ''} />)}
                </i>
              </button>
            )
          })}
        </div>
      </Band>
      <main>
        <h2>{dayName(date)}, {longDate(date)}</h2>
        {tripsOn(date).map(t => <p key={t.id} className="due-note">Putovanje: {t.title}</p>)}
        {plans.filter(g => g.due === date).map(g => <p key={g.id} className="due-note">Rok: {g.title}</p>)}
        <DayList key={date} date={date} />
      </main>
    </>
  )
}
