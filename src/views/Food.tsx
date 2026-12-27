import { useState } from 'react'
import { addDays, dayName, longDate, shortDate, weekOf } from '../dates'
import { make, menuFor, SLOTS } from '../logic'
import { usePlanner } from '../planner'
import { Band, Empty, Icon } from '../ui'

export function Food() {
  const p = usePlanner()
  const { data: d } = p
  const [start, setStart] = useState(weekOf(p.today)[0])
  const week = weekOf(start)
  const past = week.filter(x => x < p.today && start === weekOf(p.today)[0])
  const shown = week.filter(x => !past.includes(x))

  /** Sastojci svih jela od danas do kraja ove nedelje, bez onih koji su već na spisku. */
  const shop = () => {
    const titles = new Set(week.filter(x => x >= p.today).flatMap(x => Object.values(menuFor(d, x).meals)).map(t => t.toLowerCase()))
    const have = new Set(d.shops.filter(s => !s.done).map(s => s.title.toLowerCase()))
    const add = d.dishes.filter(x => titles.has(x.title.toLowerCase()))
      .flatMap(x => x.ingredients.split('\n')).map(x => x.trim())
      .filter(x => x && !have.has(x.toLowerCase()) && have.add(x.toLowerCase()))
      .map(x => make.shop(x, p.today))
    if (!add.length) return p.notify('Nema novih sastojaka. Upiši ih u jelima ispod.')
    add.forEach(p.save)
    p.notify(`U kupovinu dodato: ${add.length}`, () => add.forEach(p.remove))
  }
  const copy = () => {
    const before = week.map(x => menuFor(d, x))
    let n = 0
    before.forEach(m => {
      const old = menuFor(d, addDays(m.date, -7)).meals
      const add = SLOTS.filter(({ id }) => !m.meals[id] && old[id])
      if (!add.length) return
      n += add.length
      p.save({ ...m, meals: { ...m.meals, ...Object.fromEntries(add.map(({ id }) => [id, old[id]])) } })
    })
    // Prazno se upisuje kao '', da se kopirano stvarno obriše i na nalogu.
    p.notify(n ? 'Prošla nedelja je kopirana' : 'Prošla nedelja je prazna', n
      ? () => before.forEach(m => p.save({ ...m, meals: { dorucak: '', rucak: '', uzina: '', vecera: '', ...m.meals } })) : undefined)
  }

  const day = (date: string) => {
    const { meals } = menuFor(d, date)
    return (
      <section key={date} className={date === p.today ? 'card today' : 'card'}>
        <h2>{date === p.today ? 'Danas' : dayName(date)}, {shortDate(date)}</h2>
        <div className="meals">
          {SLOTS.map(s => (
            <button key={s.id} onClick={() => p.open({ type: 'meal', date, slot: s.id })}>
              <span>{s.label}</span>
              {meals[s.id] ? <b>{meals[s.id]}</b> : <b className="none">Dodaj</b>}
            </button>
          ))}
        </div>
      </section>
    )
  }

  return (
    <>
      <Band title="Ishrana" sub={`${longDate(start)} do ${longDate(addDays(start, 6))}`}>
        <div className="month-nav">
          <button aria-label="Prethodna nedelja" onClick={() => setStart(addDays(start, -7))}><Icon name="prev" /></button>
          <button onClick={() => setStart(weekOf(p.today)[0])}>Ova nedelja</button>
          <button aria-label="Sledeća nedelja" onClick={() => setStart(addDays(start, 7))}><Icon name="next" /></button>
        </div>
      </Band>
      <main className="cols">
        <div className="chips">
          <button className="chip" onClick={shop}>Sastojke u kupovinu</button>
          <button className="chip" onClick={copy}>Kopiraj prošlu nedelju</button>
        </div>
        {shown.map(day)}
        {past.length > 0 && <details><summary>Raniji dani ove nedelje</summary><div className="past">{past.map(day)}</div></details>}
        <section className="card">
          <h2>Moja jela</h2>
          {!d.dishes.length && <Empty>Sačuvaj jela koja često spremaš. Ako im upišeš sastojke, idu u kupovinu jednim dodirom.</Empty>}
          <div className="chips">
            {d.dishes.map(x => <button key={x.id} className="chip" onClick={() => p.edit(x)}>{x.title}</button>)}
          </div>
          <button className="plain" onClick={() => p.create(make.dish('', p.today))}>Novo jelo</button>
        </section>
      </main>
    </>
  )
}
