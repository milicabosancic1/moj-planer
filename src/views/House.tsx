import { daysBetween, plural } from '../dates'
import { choreDue, make } from '../logic'
import { usePlanner } from '../planner'
import type { Chore } from '../types'
import { Band, Empty, Line, QuickAdd } from '../ui'

const COMMON: [string, number][] = [['Usisavanje', 7], ['Kupatilo', 7], ['Posteljina', 14], ['Frižider', 30], ['Prozori', 90]]

export function House() {
  const p = usePlanner()
  const { chores, shops } = p.data
  const bought = shops.filter(s => s.done)

  const state = (c: Chore) => {
    const due = choreDue(c)
    const every = `na ${c.every} ${plural(c.every, 'dan', 'dana', 'dana')}`
    if (!due) return { late: false, text: every }
    const n = daysBetween(p.today, due)
    return {
      late: n < 0,
      text: `${n > 0 ? `za ${n} ${plural(n, 'dan', 'dana', 'dana')}` : n === 0 ? 'danas' : `kasni ${-n} ${plural(n, 'dan', 'dana', 'dana')}`}, ${every}`,
    }
  }

  return (
    <>
      <Band title="Domaćinstvo" />
      <main className="cols">
        <section className="card">
          <h2>Za kupovinu</h2>
          <QuickAdd id="dodaj-kupovinu" label="Stavka za kupovinu" placeholder="Npr. mleko" onAdd={t => p.save(make.shop(t, p.today))} />
          {!shops.length && <Empty>Spisak je prazan.</Empty>}
          <ul className="list">
            {[...shops.filter(s => !s.done), ...bought].map(s => <Line key={s.id} title={s.title} done={s.done}
              onOpen={() => p.edit(s)} onToggle={() => p.save({ ...s, done: !s.done })} />)}
          </ul>
          {bought.length > 0 && <button className="plain" onClick={() => {
            bought.forEach(p.remove)
            p.notify('Kupljeno je uklonjeno', () => bought.forEach(p.save))
          }}>Ukloni kupljeno</button>}
        </section>
        <section className="card">
          <h2>Kućni poslovi</h2>
          {!chores.length && (
            <>
              <Empty>Upiši na koliko dana se nešto radi, a planer pamti kad je opet na redu.</Empty>
              <button className="chip" onClick={() => COMMON.forEach(([t, n]) => p.save(make.chore(t, p.today, n)))}>Dodaj uobičajene poslove</button>
            </>
          )}
          <ul className="list">
            {chores.map(c => {
              const s = state(c)
              const today = c.last === p.today
              return <Line key={c.id} title={c.title} meta={s.text} warn={s.late} done={today} onOpen={() => p.edit(c)}
                onToggle={() => { p.save({ ...c, last: today ? null : p.today }); if (!today) p.notify('Urađeno', () => p.save(c)) }} />
            })}
          </ul>
          <button className="plain" onClick={() => p.create(make.chore('', p.today))}>Novi posao</button>
        </section>
      </main>
    </>
  )
}
