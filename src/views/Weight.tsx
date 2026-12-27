import { useState } from 'react'
import { addDays, daysBetween, longDate, parse, shortDate } from '../dates'
import { parseAmount } from '../logic'
import { usePlanner } from '../planner'
import type { Weight } from '../types'
import { Band, Empty, Line } from '../ui'

const show = (n: number) => (Math.round(n * 10) / 10).toFixed(1).replace('.', ',')
const RANGES = [['30', 'Mesec'], ['90', '3 meseca'], ['365', 'Godina'], ['0', 'Sve']]
const valid = (n: number | null): n is number => n !== null && n >= 25 && n <= 350

export function WeightView() {
  const p = usePlanner()
  const { weights: all, settings } = p.data
  const [kg, setKg] = useState('')
  const [day, setDay] = useState<string | null>(null)
  const [range, setRange] = useState('90')
  const [goal, setGoal] = useState(settings.targetKg ? show(settings.targetKg) : '')

  const date = day ?? p.today
  const list = range === '0' ? all : all.filter(w => w.date >= addDays(p.today, -Number(range)))
  const last = all.at(-1)
  const change = list.length > 1 ? list.at(-1)!.kg - list[0].kg : null

  const add = () => {
    const n = parseAmount(kg)
    if (!valid(n)) return p.notify('Upiši kilažu, npr. 62,4')
    const old = all.find(w => w.date === date)
    const item: Weight = { id: `kg-${date}`, kind: 'weight', date, kg: n }
    p.save(item)
    p.notify(old ? 'Merenje je zamenjeno' : 'Upisano', () => (old ? p.save(old) : p.remove(item)))
    setKg('')
    setDay(null)
  }
  const saveGoal = () => {
    const n = parseAmount(goal)
    if (goal.trim() && !valid(n)) return setGoal(settings.targetKg ? show(settings.targetKg) : '')
    if (n !== settings.targetKg) p.save({ ...settings, targetKg: n })
  }

  return (
    <>
      <Band title="Kilaža" sub={last ? `Poslednje merenje ${longDate(last.date)}` : undefined}>
        {last && (
          <div className="stats">
            <div><b>{show(last.kg)}</b>kg sada</div>
            <div><b>{change === null ? '–' : `${change > 0.04 ? '+' : change < -0.04 ? '−' : ''}${show(Math.abs(change))}`}</b>u ovom periodu</div>
            <div><b>{settings.targetKg ? show(settings.targetKg) : '–'}</b>cilj</div>
          </div>
        )}
      </Band>
      <main>
        <form className="weigh" onSubmit={e => { e.preventDefault(); add() }}>
          <label>Kilaža (kg)
            <input id="kg" inputMode="decimal" autoComplete="off" placeholder="npr. 62,4" value={kg} onChange={e => setKg(e.target.value)} />
          </label>
          <label>Dan
            <input id="kg-dan" type="date" max={p.today} value={date} onChange={e => setDay(e.target.value || null)} />
          </label>
          <button className="primary">Upiši</button>
        </form>
        <section className="card">
          <div className="chips">
            {RANGES.map(([v, t]) => <button key={v} className="chip" aria-pressed={v === range} onClick={() => setRange(v)}>{t}</button>)}
          </div>
          {list.length > 1 ? <Chart list={list} goal={settings.targetKg} />
            : <Empty>Grafikon se pojavljuje posle dva merenja u ovom periodu.</Empty>}
          <p className="soft">Kilaža prirodno varira iz dana u dan, pa gledaj liniju a ne jedno merenje.</p>
        </section>
        <label>Cilj u kg (nije obavezno)
          <input id="kg-cilj" inputMode="decimal" autoComplete="off" value={goal} onChange={e => setGoal(e.target.value)} onBlur={saveGoal} />
        </label>
        {all.length > 0 && (
          <details>
            <summary>Sva merenja ({all.length})</summary>
            <ul className="list">
              {[...all].reverse().map(w => (
                <Line key={w.id} title={`${show(w.kg)} kg`} meta={`${longDate(w.date)} ${parse(w.date).getFullYear()}.`}>
                  <button className="plain warn" aria-label={`Obriši merenje ${longDate(w.date)}`} onClick={() => p.remove(w)}>Obriši</button>
                </Line>
              ))}
            </ul>
          </details>
        )}
      </main>
    </>
  )
}

const W = 360, H = 220, L = 38, R = 14, T = 14, B = 28

function Chart({ list, goal }: { list: Weight[]; goal: number | null }) {
  const from = list[0].date
  const span = daysBetween(from, list.at(-1)!.date) || 1
  const values = list.map(w => w.kg)
  // Cilj ulazi u raspon samo ako je blizu, da ne spljošti liniju.
  if (goal && goal > Math.min(...values) - 6 && goal < Math.max(...values) + 6) values.push(goal)
  const step = [0.5, 1, 2, 5, 10, 20, 50].find(s => (Math.max(...values) - Math.min(...values)) / s <= 4) ?? 100
  const low = Math.floor(Math.min(...values) / step) * step
  const high = Math.max(low + step, Math.ceil(Math.max(...values) / step) * step)
  const x = (d: string) => L + (daysBetween(from, d) / span) * (W - L - R)
  const y = (kg: number) => T + ((high - kg) / (high - low)) * (H - T - B)
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step)
  const end = list.at(-1)!
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Kilaža od ${show(list[0].kg)} do ${show(end.kg)} kg, ${longDate(from)} do ${longDate(end.date)}`}>
      {ticks.map(t => (
        <g key={t}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--line)" />
          <text x={L - 6} y={y(t) + 4} textAnchor="end">{String(t).replace('.', ',')}</text>
        </g>
      ))}
      {goal && goal >= low && goal <= high && (
        <>
          <line x1={L} x2={W - R} y1={y(goal)} y2={y(goal)} stroke="var(--ink)" strokeDasharray="4 5" />
          <text x={L + 4} y={y(goal) - 5}>cilj</text>
        </>
      )}
      <polyline fill="none" stroke="var(--main)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"
        points={list.map(w => `${x(w.date)},${y(w.kg)}`).join(' ')} />
      <circle cx={x(end.date)} cy={y(end.kg)} r="5.5" fill="var(--main)" />
      <text x={L} y={H - 7}>{shortDate(from)}</text>
      <text x={W - R} y={H - 7} textAnchor="end">{shortDate(end.date)}</text>
    </svg>
  )
}
