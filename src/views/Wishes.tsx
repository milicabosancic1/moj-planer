import { longDate, parse } from '../dates'
import { make } from '../logic'
import { usePlanner } from '../planner'
import { Band, Empty, Line, QuickAdd } from '../ui'

export function Wishes() {
  const p = usePlanner()
  const open = p.data.wishes.filter(w => !w.done)
  const done = p.data.wishes.filter(w => w.done).sort((a, b) => b.done!.localeCompare(a.done!))
  const toGoal = (title: string) => p.create({ ...make.goal('goal', p.today), title })
  return (
    <>
      <Band title="Lista želja" sub={done.length ? `Ispunjeno: ${done.length} od ${open.length + done.length}` : 'Sve što želiš da doživiš'} />
      <main>
        <QuickAdd id="dodaj-zelju" label="Nova želja" placeholder="Npr. videti severno svetlo"
          onAdd={t => p.save(make.wish(t, p.today))} />
        {!open.length && !done.length && <Empty>Bez rokova i bez pritiska. Kad neku poželiš da ostvariš, pretvori je u cilj.</Empty>}
        <ul className="list">
          {open.map(w => (
            <Line key={w.id} title={w.title} onOpen={() => p.edit(w)} onToggle={() => p.save({ ...w, done: p.today })}>
              <button className="chip" onClick={() => toGoal(w.title)}>U cilj</button>
            </Line>
          ))}
        </ul>
        {done.length > 0 && (
          <section>
            <h2>Ispunjeno</h2>
            <ul className="list">
              {done.map(w => <Line key={w.id} title={w.title} done meta={`${longDate(w.done!)} ${parse(w.done!).getFullYear()}.`}
                onOpen={() => p.edit(w)} onToggle={() => p.save({ ...w, done: null })} />)}
            </ul>
          </section>
        )}
      </main>
    </>
  )
}
