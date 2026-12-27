import { useMemo, useState } from 'react'
import { iso, longDate, monthGrid, monthName, shortDate } from '../dates'
import { rowsFor } from '../logic'
import { usePlanner } from '../planner'
import type { Year } from '../types'
import { AutoText, Band, Icon } from '../ui'

export function YearView() {
  const p = usePlanner()
  const { data: d } = p
  const [year, setYear] = useState(Number(p.today.slice(0, 4)))
  const y: Year = d.years.get(year) ?? { id: `year-${year}`, kind: 'year', year, word: '', months: {} }

  // Koliko je dana ispunjeno, mesec po mesec.
  const months = useMemo(() => Array.from({ length: 12 }, (_, m) => {
    const first = iso(new Date(year, m, 1))
    return {
      first,
      days: monthGrid(first).map(date => {
        if (date.slice(0, 7) !== first.slice(0, 7)) return null
        const rows = date <= p.today ? rowsFor(d, date) : []
        return { date, part: rows.length ? rows.filter(r => r.done).length / rows.length : 0, any: rows.length > 0 }
      }),
    }
  }), [d, year, p.today])

  return (
    <>
      <Band title={String(year)} sub="Moja godina">
        <div className="month-nav">
          <button aria-label="Prethodna godina" onClick={() => setYear(year - 1)}><Icon name="prev" /></button>
          <button aria-label="Sledeća godina" onClick={() => setYear(year + 1)}><Icon name="next" /></button>
        </div>
      </Band>
      <main className="wide" key={year}>
        <AutoText id="y-rec" label="Reč ili misao za ovu godinu" rows={1} value={y.word} onSave={word => p.save({ ...y, word })} />
        <p className="soft">Što je dan tamniji, to si više toga ispunila.</p>
        <div className="year">
          {months.map(({ first, days }, i) => {
            const key = first.slice(0, 7)
            const marks = [
              ...[...d.goals, ...d.projects].filter(g => g.due?.startsWith(key)).map(g => ({ id: g.id, date: g.due!, text: g.title, item: g })),
              ...d.trips.filter(t => t.from?.startsWith(key)).map(t => ({ id: t.id, date: t.from!, text: t.title, item: t })),
            ].sort((a, b) => a.date.localeCompare(b.date))
            return (
              <section key={key} className="card">
                <h2>{monthName(first)}</h2>
                <div className="heat" role="img" aria-label={`${monthName(first)}, ispunjenih dana: ${days.filter(x => x?.part === 1).length}`}>
                  {days.map((x, k) => x
                    ? <i key={k} title={longDate(x.date)} className={x.date === p.today ? 'now' : ''}
                        style={x.any ? { background: `color-mix(in oklab, var(--main) ${Math.round(12 + x.part * 88)}%, var(--bg))` } : undefined} />
                    : <span key={k} />)}
                </div>
                {marks.map(m => <button key={m.id} className="mark" onClick={() => p.edit(m.item)}><b>{shortDate(m.date)}</b>{m.text}</button>)}
                <AutoText id={`y-${i + 1}`} label="Plan za mesec" rows={2} value={y.months[i + 1] ?? ''}
                  onSave={text => p.save({ ...y, months: { ...y.months, [i + 1]: text } })} />
              </section>
            )
          })}
        </div>
      </main>
    </>
  )
}
