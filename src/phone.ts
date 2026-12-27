import { addDays, parse } from './dates'
import { make, occursOn, parseAmount, type Data } from './logic'
import type { Item, Repeat, Steps, Task, Weight } from './types'

/* ---------- Planer → iPhone kalendar (.ics) ---------- */

const pad = (n: number) => String(n).padStart(2, '0')
const text = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const fold = (line: string) => {
  // Red sme da ima najviše 75 bajtova; naša slova zauzimaju po dva.
  const parts: string[] = []
  const chars = [...line]
  for (let i = 0; i < chars.length; i += 35) parts.push(chars.slice(i, i + 35).join(''))
  return parts.join('\r\n ')
}
const stamp = (date: string, time: string) => `${date.replace(/-/g, '')}T${time.replace(':', '')}00`
const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']

const rule = (r: Repeat, start: string) => {
  const day = parse(start).getDate()
  // 29–31. u kraćem mesecu pada na poslednji dan.
  const monthDay = (d: number) => d > 28
    ? `BYMONTHDAY=${Array.from({ length: d - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1` : `BYMONTHDAY=${d}`
  const base = {
    day: 'FREQ=DAILY',
    week: `FREQ=WEEKLY;INTERVAL=${r.gap};WKST=MO;BYDAY=${r.days.map(i => DAYS[i]).join(',')}`,
    month: `FREQ=MONTHLY;${monthDay(parse(r.from).getDate())}`,
    year: `FREQ=YEARLY;BYMONTH=${parse(start).getMonth() + 1};${monthDay(day)}`,
  }[r.freq]
  return `RRULE:${base}${r.until ? `;UNTIL=${r.time ? stamp(r.until, '23:59') : r.until.replace(/-/g, '')}` : ''}`
}

/** Prvi dan na koji ponavljanje zaista pada. */
const firstDay = (r: Repeat) => {
  for (let d = r.from, i = 0; i < 800; i++, d = addDays(d, 1)) if (occursOn(r, d)) return d
  return null
}

export const calendarFile = (items: (Task | Repeat)[]) => {
  const now = new Date()
  const made = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}00Z`
  const events = items.flatMap(x => {
    const date = x.kind === 'repeat' ? firstDay(x) : x.date
    if (!date) return []
    const { time, end } = x
    return [
      'BEGIN:VEVENT', `UID:${x.id}@moj-planer`, `DTSTAMP:${made}`, `SUMMARY:${text(x.title)}`,
      ...(x.note ? [`DESCRIPTION:${text(x.note)}`] : []),
      ...(time ? [`DTSTART:${stamp(date, time)}`,
        end ? `DTEND:${stamp(end < time ? addDays(date, 1) : date, end)}` : 'DURATION:PT30M']
        : [`DTSTART;VALUE=DATE:${date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(date, 1).replace(/-/g, '')}`]),
      ...(x.kind === 'repeat' ? [rule(x, date)] : []),
      // Pola sata ranije; za ceo dan u 9 ujutru.
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(x.title)}`, `TRIGGER:${time ? '-PT30M' : 'PT9H'}`, 'END:VALARM',
      'END:VEVENT',
    ]
  })
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moj planer//SR', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR']
    .map(fold).join('\r\n') + '\r\n'
}

/** Instalirana aplikacija nema preuzimanja kao Safari, pa tamo ide meni Podeli. */
export const sendToCalendar = async (items: (Task | Repeat)[]) => {
  const file = new File([calendarFile(items)], 'planer.ics', { type: 'text/calendar' })
  if (matchMedia('(display-mode: standalone)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }) } catch (e) {
      if ((e as Error).name !== 'AbortError') throw e
    }
    return
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = 'planer.ics'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

/* ---------- iPhone prečica → planer ----------
   Prečica kopira tekst, jedan podatak po redu:
     kg;2026-12-27;62.4
     koraci;2026-12-27;8450
     kalendar;2026-12-28 09:00;2026-12-28 16:00;Posao                */

const hash = (s: string) => {
  let a = 5381, b = 52711
  for (const c of s) { a = (a * 33) ^ c.charCodeAt(0); b = (b * 31) ^ c.charCodeAt(0) }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(parse(s).getTime())
const number = (s: string) => parseAmount(s.replace(/[^\d.,]/g, ''))

export interface Import { save: Item[]; remove: Task[]; events: number; kg: number; steps: number }

export const readShortcut = (raw: string, d: Data, today: string): Import => {
  const out: Import = { save: [], remove: [], events: 0, kg: 0, steps: 0 }
  const seen = new Set<string>()
  const dates: string[] = []
  for (const line of raw.split(/\r?\n/)) {
    const [kind, a = '', b = '', ...rest] = line.split(';').map(x => x.trim())
    if (kind === 'kg' && isDate(a)) {
      const kg = number(b)
      if (kg && kg >= 25 && kg <= 350) {
        out.save.push({ id: `kg-${a}`, kind: 'weight', date: a, kg: Math.round(kg * 10) / 10 } satisfies Weight)
        out.kg++
      }
    } else if (kind === 'koraci' && isDate(a)) {
      const count = Math.round(number(b) ?? 0)
      if (count > 0 && count < 200000) {
        out.save.push({ id: `koraci-${a}`, kind: 'steps', date: a, count } satisfies Steps)
        out.steps++
      }
    } else if (kind === 'kalendar') {
      const [date, time = '00:00'] = a.split(/[ T]/)
      const [endDate = '', end = ''] = b.split(/[ T]/)
      const title = rest.join('; ').trim()
      const clock = /^([01]\d|2[0-3]):[0-5]\d$/
      if (!isDate(date) || !title || !clock.test(time)) continue
      const allDay = time === '00:00' && (end === '00:00' || end === '23:59' || !end)
      const short = !allDay && clock.test(end) && end !== time && (endDate === date || endDate === addDays(date, 1))
      const id = `kal-${hash(`${date} ${time} ${title}`)}`
      seen.add(id)
      dates.push(date)
      // Ono što je iz planera otišlo u kalendar ne vraća se kao duplikat.
      const own = [...d.tasks.filter(t => !t.id.startsWith('kal-') && t.date === date), ...d.repeats.filter(r => occursOn(r, date))]
        .some(t => t.title === title && (t.time ?? '00:00') === time)
      if (own) continue
      out.events++
      const old = d.tasks.find(t => t.id === id)
      const next = { time: allDay ? null : time, end: short ? end : null }
      if (!old) out.save.push({ ...make.task(title, today, { date, ...next }), id })
      else if (old.end !== next.end) out.save.push({ ...old, ...next })
    }
  }
  // Obrisano ili pomereno u kalendaru nestaje i ovde, samo u periodu koji je stigao.
  dates.sort()
  out.remove = d.tasks.filter(t => t.id.startsWith('kal-') && !seen.has(t.id) && !t.done && t.date && t.date >= today
    && t.date >= dates[0] && t.date <= dates[dates.length - 1])
  return out
}
