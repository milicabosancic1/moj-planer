import { DAY_SHORT } from '../dates'
import { flowStepDone, make, routineOn, step } from '../logic'
import { usePlanner } from '../planner'
import { Band, Bar, Empty, Line, QuickAdd } from '../ui'

export function Flows() {
  const p = usePlanner()
  const { flows } = p.data
  return (
    <>
      <Band title="Rutine" sub="Koraci kreću iz početka svakog dana" />
      <main>
        {!flows.length && (
          <>
            <Empty>Rutina je niz koraka koje prolaziš redom, npr. ujutru ili pred spavanje. Kreni od gotove pa je prilagodi sebi.</Empty>
            <div className="chips">
              <button className="chip" onClick={() => p.save(make.flow('Jutarnja rutina', p.today,
                ['Čaša vode', 'Namestiti krevet', 'Istezanje 5 minuta', 'Doručak', 'Pogledati plan za danas'], '07:30'))}>Jutarnja rutina</button>
              <button className="chip" onClick={() => p.save(make.flow('Večernja rutina', p.today,
                ['Pospremiti sto', 'Spremiti stvari za sutra', 'Nega lica', 'Odložiti telefon', 'Čitanje'], '22:00'))}>Večernja rutina</button>
            </div>
          </>
        )}
        {flows.map(f => {
          const on = routineOn(f, p.today)
          const n = f.steps.filter(s => flowStepDone(p.data, f, s, p.today)).length
          return (
            <section key={f.id} className="card">
              <button className="text head-text" onClick={() => p.edit(f)}>
                <span>{f.title}</span>
                <small>{[f.time && `u ${f.time}`, f.days.length === 7 ? 'svaki dan' : f.days.map(i => DAY_SHORT[i]).join(', '), !on && 'danas nije na redu']
                  .filter(Boolean).join(', ')}</small>
              </button>
              {on && f.steps.length > 0 && <Bar value={n / f.steps.length} label={`${n}/${f.steps.length}`} />}
              <ul className="list">
                {f.steps.map(s => <Line key={s.id} title={s.title} done={on && flowStepDone(p.data, f, s, p.today)}
                  onToggle={on ? () => p.toggleFlow(f, p.today, s.id) : undefined} />)}
              </ul>
              <QuickAdd id={`korak-${f.id}`} label="Novi korak" placeholder="Dodaj korak"
                onAdd={t => p.save({ ...f, steps: [...f.steps, step(t)] })} />
            </section>
          )
        })}
        <button className="primary" onClick={() => p.create(make.flow('', p.today))}>Nova rutina</button>
      </main>
    </>
  )
}
