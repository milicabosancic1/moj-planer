export const DAY_SHORT = ['pon', 'uto', 'sre', 'čet', 'pet', 'sub', 'ned']
const DAY_LONG = ['Ponedeljak', 'Utorak', 'Sreda', 'Četvrtak', 'Petak', 'Subota', 'Nedelja']
const MONTH = ['januar', 'februar', 'mart', 'april', 'maj', 'jun', 'jul', 'avgust', 'septembar', 'oktobar', 'novembar', 'decembar']
const MONTH_GEN = ['januara', 'februara', 'marta', 'aprila', 'maja', 'juna', 'jula', 'avgusta', 'septembra', 'oktobra', 'novembra', 'decembra']

const pad = (n: number) => String(n).padStart(2, '0')

export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const todayIso = () => iso(new Date())
export const addDays = (s: string, n: number) => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return iso(d)
}
/** 0 = ponedeljak */
export const weekday = (s: string) => (parse(s).getDay() + 6) % 7
export const weekOf = (s: string) => {
  const monday = addDays(s, -weekday(s))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}
export const daysBetween = (a: string, b: string) =>
  Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000)

export const dayName = (s: string) => DAY_LONG[weekday(s)]
export const longDate = (s: string) => {
  const d = parse(s)
  return `${d.getDate()}. ${MONTH_GEN[d.getMonth()]}`
}
export const shortDate = (s: string) => {
  const d = parse(s)
  return `${d.getDate()}. ${d.getMonth() + 1}.`
}
export const monthName = (s: string) => {
  const d = parse(s)
  const m = MONTH[d.getMonth()]
  return `${m[0].toUpperCase()}${m.slice(1)}`
}
export const addMonths = (s: string, n: number) => {
  const d = parse(s)
  return iso(new Date(d.getFullYear(), d.getMonth() + n, 1))
}
/** Cele nedelje koje pokrivaju mesec. */
export const monthGrid = (s: string) => {
  const d = parse(s)
  const first = iso(new Date(d.getFullYear(), d.getMonth(), 1))
  const last = iso(new Date(d.getFullYear(), d.getMonth() + 1, 0))
  const start = addDays(first, -weekday(first))
  const total = Math.ceil((daysBetween(start, last) + 1) / 7) * 7
  return Array.from({ length: total }, (_, i) => addDays(start, i))
}

/** 1 dan, 2 dana, 21 dan … */
export const plural = (n: number, one: string, few: string, many: string) => {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return many
  if (b === 1) return one
  if (b >= 2 && b <= 4) return few
  return many
}
export const dueLabel = (due: string, today: string) => {
  const n = daysBetween(today, due)
  if (n === 0) return 'rok je danas'
  if (n < 0) return `rok je prošao ${longDate(due)}`
  return `još ${n} ${plural(n, 'dan', 'dana', 'dana')}, do ${longDate(due)}`
}
