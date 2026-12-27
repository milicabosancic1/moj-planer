import { addDays } from '../dates'
import { make } from '../logic'
import { usePlanner } from '../planner'
import type { Task } from '../types'
import { Band, Check, Empty, Line, QuickAdd } from '../ui'

export function Inbox() {
  const p = usePlanner()
  const loose = p.data.tasks.filter(t => !t.date)
  const open = loose.filter(t => !t.done)
  const done = loose.filter(t => t.done)

  const plan = (t: Task, date: string, label: string) => {
    p.save({ ...t, date })
    p.notify(`Raspoređeno za ${label}`, () => p.save(t))
  }
  const toNote = (t: Task) => {
    const note = { ...make.note(t.title, p.today), body: t.note }
    p.save(note)
    p.remove(t)
    p.notify('Prebačeno u beleške')
  }

  return (
    <>
      <Band title="Obaveze" sub="Sve što tek treba da rasporediš" />
      <main>
        <QuickAdd id="dodaj-obavezu" label="Nova obaveza" placeholder="Šta ne smeš da zaboraviš?"
          onAdd={title => p.save(make.task(title, p.today))} />
        {!open.length && <Empty>Sve je raspoređeno.</Empty>}
        <ul className="list">
          {open.map(t => (
            <li key={t.id} className="row plan">
              <button className="text" onClick={() => p.edit(t)}>
                <span>{t.title}</span>
                {t.note && <small>{t.note}</small>}
              </button>
              <Check done={false} label={t.title} onToggle={() => p.toggleTask(t)} />
              <div className="chips">
                <button className="chip" onClick={() => plan(t, p.today, 'danas')}>Danas</button>
                <button className="chip" onClick={() => plan(t, addDays(p.today, 1), 'sutra')}>Sutra</button>
                <button className="chip" onClick={() => p.edit(t)}>Izaberi dan</button>
                <button className="chip" onClick={() => toNote(t)}>U beleške</button>
              </div>
            </li>
          ))}
        </ul>
        {done.length > 0 && (
          <details>
            <summary>Završeno ({done.length})</summary>
            <ul className="list">
              {done.map(t => <Line key={t.id} title={t.title} done onOpen={() => p.edit(t)} onToggle={() => p.toggleTask(t)} />)}
            </ul>
          </details>
        )}
      </main>
    </>
  )
}
