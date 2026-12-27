import { daysBetween, longDate, plural } from '../dates'
import { make, step } from '../logic'
import { usePlanner } from '../planner'
import type { Trip } from '../types'
import { Band, Bar, Empty, Line, QuickAdd, stepsLabel } from '../ui'

const PACK = ['Pasoš ili lična karta', 'Karte i rezervacije', 'Punjači', 'Lekovi', 'Novac i kartice', 'Četkica i kozmetika', 'Veš i čarape', 'Zdravstveno osiguranje']

export function Trips() {
  const p = usePlanner()
  const past = (t: Trip) => !!t.from && (t.to ?? t.from) < p.today
  const next = p.data.trips.filter(t => !past(t))
  const old = p.data.trips.filter(past).reverse()

  const when = (t: Trip) => {
    if (!t.from) return 'datum još nije izabran'
    const range = t.to && t.to !== t.from ? `${longDate(t.from)} do ${longDate(t.to)}` : longDate(t.from)
    const n = daysBetween(p.today, t.from)
    return `${range}, ${n > 0 ? `još ${n} ${plural(n, 'dan', 'dana', 'dana')}` : 'u toku'}`
  }

  return (
    <>
      <Band title="Putovanja" />
      <main>
        {!next.length && <Empty>Kuda sledeće? Upiši destinaciju, rezervacije i spisak za pakovanje.</Empty>}
        {next.map(t => (
          <section key={t.id} className="card">
            <button className="text head-text" onClick={() => p.edit(t)}>
              <span>{t.title}</span>
              <small>{when(t)}</small>
            </button>
            {t.note && <p className="prose">{t.note}</p>}
            {t.steps.length > 0 && <Bar value={t.steps.filter(s => s.done).length / t.steps.length} label={`spakovano ${stepsLabel(t.steps)}`} />}
            <ul className="list">
              {t.steps.map(s => <Line key={s.id} title={s.title} done={s.done}
                onToggle={() => p.save({ ...t, steps: t.steps.map(x => (x.id === s.id ? { ...x, done: !x.done } : x)) })} />)}
            </ul>
            <QuickAdd id={`pak-${t.id}`} label="Stvar za pakovanje" placeholder="Dodaj za pakovanje"
              onAdd={x => p.save({ ...t, steps: [...t.steps, step(x)] })} />
            {!t.steps.length && <button className="chip" onClick={() => p.save({ ...t, steps: PACK.map(step) })}>Dodaj osnovni spisak</button>}
          </section>
        ))}
        <button className="primary" onClick={() => p.create(make.trip('', p.today))}>Novo putovanje</button>
        {old.length > 0 && (
          <details>
            <summary>Prošla putovanja ({old.length})</summary>
            <ul className="list">{old.map(t => <Line key={t.id} title={t.title} meta={longDate(t.from!)} onOpen={() => p.edit(t)} />)}</ul>
          </details>
        )}
      </main>
    </>
  )
}
