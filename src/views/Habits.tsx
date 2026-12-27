import { DAY_SHORT, dayName, plural, weekOf } from '../dates'
import { make, routineDone, routineOn, streak } from '../logic'
import { usePlanner } from '../planner'
import { Band, Empty, Icon } from '../ui'

export function Habits() {
  const p = usePlanner()
  const week = weekOf(p.today)
  return (
    <>
      <Band title="Navike" sub="Ova nedelja" />
      <main>
        {!p.data.routines.length && <Empty>Dodaj prvu naviku i izaberi kojim danima je radiš. Sama će se pojavljivati u rasporedu.</Empty>}
        {p.data.routines.map(r => {
          const n = streak(p.data, r, p.today)
          return (
            <section key={r.id} className="card">
              <button className="text head-text" onClick={() => p.edit(r)}>
                <span>{r.title}</span>
                <small>
                  {[r.time && `u ${r.time}`, n > 0 && `${n} ${plural(n, 'put', 'puta', 'puta')} zaredom`]
                    .filter(Boolean).join(', ') || 'bilo kad u toku dana'}
                </small>
              </button>
              <div className="ticks">
                {week.map((d, i) => {
                  const done = routineDone(p.data, r, d)
                  return (
                    <button key={d} role="checkbox" aria-checked={done} disabled={!routineOn(r, d) || d > p.today}
                      aria-label={`${r.title}, ${dayName(d)}`}
                      className={[!r.days.includes(i) && 'off', d === p.today && 'now'].filter(Boolean).join(' ')}
                      onClick={() => p.toggleRoutine(r, d)}>
                      {DAY_SHORT[i]}
                      <i>{done && <Icon name="check" />}</i>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
        <button className="primary" onClick={() => p.create(make.routine('', p.today))}>Nova navika</button>
      </main>
    </>
  )
}
