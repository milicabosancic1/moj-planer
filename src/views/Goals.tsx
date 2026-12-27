import { dueLabel, shortDate } from '../dates'
import { make, step } from '../logic'
import { usePlanner } from '../planner'
import type { Goal } from '../types'
import { Band, Bar, Empty, Line, QuickAdd, stepsLabel } from '../ui'

export const Goals = () => <Plans kind="goal" title="Ciljevi" add="Novi cilj" finish="Cilj je ispunjen"
  empty="Upiši cilj, podeli ga na korake, pa svaki korak ubaci u raspored." />
export const Projects = () => <Plans kind="project" title="Projekti" add="Novi projekat" finish="Projekat je završen"
  empty="Projekat je sve što ima više koraka i kraj: seminarski, selidba, poklon za rođendan." />

interface Props { kind: Goal['kind']; title: string; add: string; finish: string; empty: string }

function Plans({ kind, title, add, finish, empty }: Props) {
  const p = usePlanner()
  const all = kind === 'goal' ? p.data.goals : p.data.projects
  const active = all.filter(g => !g.done && !g.waiting)
  const waiting = all.filter(g => !g.done && g.waiting)
  const finished = all.filter(g => g.done)
  return (
    <>
      <Band title={title} sub={active.length ? `Aktivnih: ${active.length}` : undefined} />
      <main>
        {!active.length && <Empty>{empty}</Empty>}
        {active.map(g => <Card key={g.id} goal={g} finish={finish} />)}
        <button className="primary" onClick={() => p.create(make.goal(kind, p.today))}>{add}</button>
        {waiting.length > 0 && (
          <section>
            <h2>Na čekanju</h2>
            <ul className="list">{waiting.map(g => <Line key={g.id} title={g.title} onOpen={() => p.edit(g)}>
              <button className="chip" onClick={() => p.save({ ...g, waiting: false })}>Nastavi</button>
            </Line>)}</ul>
          </section>
        )}
        {finished.length > 0 && (
          <details>
            <summary>Završeno ({finished.length})</summary>
            <ul className="list">
              {finished.map(g => <Line key={g.id} title={g.title} done onOpen={() => p.edit(g)}
                onToggle={() => p.save({ ...g, done: false })} />)}
            </ul>
          </details>
        )}
      </main>
    </>
  )
}

function Card({ goal: g, finish }: { goal: Goal; finish: string }) {
  const p = usePlanner()
  const done = g.steps.filter(s => s.done).length
  return (
    <section className="card">
      <button className="text head-text" onClick={() => p.edit(g)}>
        <span>{g.title}</span>
        {g.due && <small className={g.due < p.today ? 'warn' : ''}>{dueLabel(g.due, p.today)}</small>}
        {g.why && <small>{g.why}</small>}
      </button>
      {g.steps.length > 0 && <Bar value={done / g.steps.length} label={stepsLabel(g.steps)} />}
      <ul className="list">
        {g.steps.map(s => {
          const task = p.data.tasks.find(t => t.goalId === g.id && t.stepId === s.id)
          return (
            <Line key={s.id} title={s.title} done={s.done} onToggle={() => p.toggleStep(g, s.id)}>
              {!s.done && (
                <button className="chip" onClick={() => task ? p.edit(task)
                  : p.create(make.task(s.title, p.today, { date: p.today, goalId: g.id, stepId: s.id }))}>
                  {task?.date ? shortDate(task.date) : 'Zakaži'}
                </button>
              )}
            </Line>
          )
        })}
      </ul>
      <QuickAdd id={`korak-${g.id}`} label="Novi korak" placeholder="Dodaj korak"
        onAdd={t => p.save({ ...g, steps: [...g.steps, step(t)] })} />
      {g.steps.length > 0 && done === g.steps.length &&
        <button className="primary" onClick={() => p.save({ ...g, done: true })}>{finish}</button>}
    </section>
  )
}
