import { daysBetween, longDate, plural, shortDate } from '../dates'
import { make, step } from '../logic'
import { usePlanner } from '../planner'
import type { Course, Exam } from '../types'
import { Band, Bar, Empty, Line, QuickAdd, stepsLabel } from '../ui'

export function School() {
  const p = usePlanner()
  const { data: d, today } = p
  const open = d.exams.filter(x => !x.done)
  const done = d.exams.filter(x => x.done).reverse()
  const next = open.find(x => x.date && x.date >= today)
  const passed = d.courses.filter(c => c.grade)
  const average = passed.length ? passed.reduce((a, c) => a + c.grade!, 0) / passed.length : 0

  const meta = (c: Course) => [c.grade ? `ocena ${c.grade}` : 'nije položen', c.espb && `${c.espb} ESPB`].filter(Boolean).join(', ')
  // Položen ispit bez ocene: ponudi da se upiše.
  const waits = (c: Course) => !c.grade && done.some(x => x.course === c.id && x.type === 'ispit')

  return (
    <>
      <Band title="Fakultet" sub={next ? `${next.title}: ${away(next.date!, today)}` : undefined}>
        <div className="stats">
          <div><b>{passed.length}/{d.courses.length}</b>položeno</div>
          <div><b>{average ? average.toFixed(2).replace('.', ',') : '–'}</b>prosek</div>
          <div><b>{passed.reduce((a, c) => a + (c.espb ?? 0), 0)}</b>ESPB</div>
        </div>
      </Band>
      <main>
        {!open.length && <Empty>Dodaj ispit, kolokvijum ili projekat i podeli gradivo na oblasti. Planer ti onda sam rasporedi učenje do tog dana.</Empty>}
        {open.map(x => <ExamCard key={x.id} exam={x} />)}
        <button className="primary" onClick={() => p.create(make.exam('', today))}>Novi ispit ili rok</button>
        <section className="card">
          <h2>Predmeti</h2>
          {!d.courses.length && <Empty>Upiši predmete sa ESPB bodovima, pa ovde pratiš ocene i prosek.</Empty>}
          <ul className="list">
            {d.courses.map(c => (
              <Line key={c.id} title={c.title} meta={meta(c)} onOpen={() => p.edit(c)}>
                {waits(c) && <button className="chip" onClick={() => p.edit(c)}>Upiši ocenu</button>}
              </Line>
            ))}
          </ul>
          <button className="plain" onClick={() => p.create(make.course('', today))}>Novi predmet</button>
        </section>
        {done.length > 0 && (
          <details>
            <summary>Završeno ({done.length})</summary>
            <ul className="list">
              {done.map(x => <Line key={x.id} title={x.title} done meta={[x.type, x.date && longDate(x.date)].filter(Boolean).join(', ')}
                onOpen={() => p.edit(x)} onToggle={() => p.save({ ...x, done: false })} />)}
            </ul>
          </details>
        )}
      </main>
    </>
  )
}

export const away = (date: string, today: string) => {
  const n = daysBetween(today, date)
  return n === 0 ? 'danas' : n === 1 ? 'sutra' : n > 0 ? `još ${n} ${plural(n, 'dan', 'dana', 'dana')}` : `prošlo ${longDate(date)}`
}

function ExamCard({ exam: x }: { exam: Exam }) {
  const p = usePlanner()
  const { data: d, today } = p
  const learned = x.steps.filter(s => s.done).length
  const planned = d.tasks.filter(t => t.goalId === x.id && t.date)
  const late = planned.some(t => !t.done && t.date! < today)
  const course = d.courses.find(c => c.id === x.course)
  return (
    <section className="card">
      <div className="title">
        <button className="text head-text" onClick={() => p.edit(x)}>
          <span>{x.title}</span>
          <small>{[x.type, course && course.title !== x.title && course.title, x.date ? longDate(x.date) : 'bez datuma', x.time && `u ${x.time}`].filter(Boolean).join(', ')}</small>
        </button>
        {x.date && <b className={x.date < today ? 'warn' : 'away'}>{away(x.date, today)}</b>}
      </div>
      {x.steps.length > 0 && <Bar value={learned / x.steps.length} label={stepsLabel(x.steps)} />}
      <ul className="list">
        {x.steps.map(s => {
          const t = planned.find(y => y.stepId === s.id)
          return (
            <Line key={s.id} title={s.title} done={s.done} onToggle={() => p.toggleStep(x, s.id)}>
              {!s.done && t && <button className="chip" onClick={() => p.edit(t)}>{shortDate(t.date!)}</button>}
            </Line>
          )
        })}
      </ul>
      <QuickAdd id={`oblast-${x.id}`} label="Nova oblast" placeholder={x.type === 'projekat' ? 'Dodaj deo projekta' : 'Dodaj oblast za učenje'}
        onAdd={t => p.save({ ...x, steps: [...x.steps, step(t)] })} />
      {x.date && x.date > today && learned < x.steps.length && (
        <button className="secondary" onClick={() => p.open({ type: 'study', exam: x })}>
          {late ? 'Kasniš, rasporedi ponovo' : planned.length ? 'Promeni raspored učenja' : 'Rasporedi učenje'}
        </button>
      )}
      <button className="primary" onClick={() => {
        p.save({ ...x, done: true })
        p.notify('Završeno', () => p.save(x))
      }}>{x.type === 'projekat' ? 'Predato' : 'Položeno'}</button>
    </section>
  )
}
