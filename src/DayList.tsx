import { useEffect, useState } from 'react'
import { blocksFor, clashes, flowStepDone, freeMinutes, make, parseQuick, rowsFor, toTime, type Block, type Row } from './logic'
import { usePlanner, type Planner } from './planner'
import { Check, Empty, Line, QuickAdd } from './ui'

const openRow = (p: Planner, r: Row, date: string) => {
  if (r.type === 'flow') location.hash = 'rutine'
  else if (r.type === 'workout') location.hash = 'treninzi'
  else p.edit(r.item, date)
}
const metaOf = (p: Planner, r: Row, date: string) => {
  switch (r.type) {
    case 'flow': return `rutina, ${r.item.steps.filter(s => flowStepDone(p.data, r.item, s, date)).length}/${r.item.steps.length}`
    case 'routine': return 'navika'
    case 'workout': return 'trening'
    case 'exam': return r.item.type
    case 'repeat': return ['ponavlja se', r.item.note].filter(Boolean).join(', ')
    case 'task': {
      const parent = [...p.data.goals, ...p.data.projects, ...p.data.exams].find(g => g.id === r.item.goalId)
      return [parent?.title, r.item.note].filter(Boolean).join(', ')
    }
  }
}

/** Raspored jednog dana, kao lista ili po satima. */
export function DayList({ date, hours }: { date: string; hours: boolean }) {
  const p = usePlanner()
  const rows = rowsFor(p.data, date)
  const timed = rows.filter(r => r.time)
  const loose = rows.filter(r => !r.time)
  const blocks = blocksFor(p.data, date)
  const clash = clashes(blocks)

  const line = (r: Row) => (
    <Line key={r.item.id} title={r.item.title} time={r.time} end={r.end} done={r.done} meta={metaOf(p, r, date)}
      onOpen={() => openRow(p, r, date)} onToggle={() => p.toggleRow(r, date)} />
  )

  return (
    <>
      <QuickAdd id="dodaj-dan" label="Nova obaveza za ovaj dan" placeholder="Zubar, 14:30 zubar ili 9-16 posao"
        onAdd={text => { const q = parseQuick(text); p.save(make.task(q.title, p.today, { time: q.time, end: q.end, date })) }} />
      {clash.length > 0 && (
        <p className="due-note">Preklapa se: {clash.slice(0, 3).map(([a, b]) => `${a.title} i ${b.title}`).join('; ')}{clash.length > 3 && ` i još ${clash.length - 3}`}</p>
      )}
      {!rows.length && !hours && <Empty>Ništa nije zakazano za ovaj dan.</Empty>}
      {hours ? <Timeline key={date} date={date} blocks={blocks} /> : timed.length > 0 && <ul className="list">{timed.map(line)}</ul>}
      {loose.length > 0 && (
        <section>
          {(timed.length > 0 || hours) && <h2>Bilo kad u toku dana</h2>}
          <ul className="list">{loose.map(line)}</ul>
        </section>
      )}
    </>
  )
}

const HOUR = 56
/** Najmanja visina bloka, da može da se pročita i pogodi prstom. */
const SHORT = 34

const now = () => { const t = new Date(); return t.getHours() * 60 + t.getMinutes() }

function Timeline({ date, blocks }: { date: string; blocks: Block[] }) {
  const p = usePlanner()
  const [time, setTime] = useState(now)
  useEffect(() => {
    const timer = setInterval(() => setTime(now()), 60000)
    return () => clearInterval(timer)
  }, [])

  const first = Math.min(7, ...blocks.map(b => Math.floor(b.start / 60)))
  const last = Math.max(22, ...blocks.map(b => Math.ceil(Math.max(b.end, b.start + 30) / 60)))
  const y = (min: number) => ((min - first * 60) / 60) * HOUR
  const height = (b: Block) => Math.max(SHORT, y(b.end) - y(b.start) - 2)

  // Blokovi koji se vide u isto vreme dele širinu.
  const placed: { b: Block; col: number; cols: number }[] = []
  let group: { b: Block; col: number; cols: number }[] = []
  let bottom = -1
  const close = () => { const cols = Math.max(1, ...group.map(g => g.col + 1)); group.forEach(g => { g.cols = cols }); placed.push(...group); group = [] }
  for (const b of blocks) {
    if (y(b.start) >= bottom) { close(); bottom = -1 }
    let col = 0
    while (group.some(g => g.col === col && y(g.b.start) + height(g.b) > y(b.start))) col++
    group.push({ b, col, cols: 1 })
    bottom = Math.max(bottom, y(b.start) + height(b))
  }
  close()

  const free = freeMinutes(blocks, 8 * 60, 22 * 60)
  return (
    <>
      <p className="soft">Slobodno {String(Math.round(free / 6) / 10).replace('.', ',')} h između 8 i 22. Dodirni prazno mesto da dodaš obavezu.</p>
      <div className="hours" style={{ height: (last - first) * HOUR }}>
        {Array.from({ length: last - first }, (_, i) => first + i).map(h => (
          <button key={h} className="hour" style={{ top: (h - first) * HOUR, height: HOUR }} aria-label={`Dodaj obavezu u ${h}:00`}
            onClick={() => p.create(make.task('', p.today, { date, time: toTime(h * 60), end: toTime(h * 60 + 60) }))}>
            <span>{toTime(h * 60)}</span>
          </button>
        ))}
        <div className="blocks">
          {placed.map(({ b, col, cols }) => (
            <div key={b.key} className={['block', b.point && 'point', b.done && 'done'].filter(Boolean).join(' ')}
              style={{ top: y(b.start), height: height(b), left: `${(col / cols) * 100}%`, width: `calc(${100 / cols}% - 3px)` }}>
              <button className="text" onClick={() => (b.row ? openRow(p, b.row, date) : undefined)}>
                <span>{b.title}</span>
                {height(b) > 46 && <small>{toTime(b.start)}{!b.point && `–${toTime(b.end)}`}</small>}
              </button>
              {b.row && cols < 3 && <Check done={b.done} label={b.title} onToggle={() => p.toggleRow(b.row!, date)} />}
            </div>
          ))}
        </div>
        {date === p.today && time >= first * 60 && time < last * 60 && <i className="now-line" style={{ top: y(time) }} />}
      </div>
    </>
  )
}
