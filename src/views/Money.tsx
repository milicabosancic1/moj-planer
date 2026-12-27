import { useState } from 'react'
import { addDays, addMonths, daysBetween, longDate, monthName, parse, plural, shortDate } from '../dates'
import { balance, COMMON_CATEGORIES, currencyOf, free, make, money, parseExpense, savingPlan, stashGrowth, wallet, WALLETS } from '../logic'
import { usePlanner } from '../planner'
import type { Bill, Entry, Transfer } from '../types'
import { Band, Bar, Empty, Icon, Line, QuickAdd } from '../ui'

export function Money() {
  const p = usePlanner()
  const { data: d } = p
  const [first, setFirst] = useState(`${p.today.slice(0, 7)}-01`)
  const month = first.slice(0, 7)
  const current = month === p.today.slice(0, 7)
  const m = money(d, month)
  const left = free(d, p.today)
  const days = daysBetween(p.today, addMonths(p.today, 1))
  const date = current ? p.today : month < p.today ? addDays(addMonths(first, 1), -1) : first
  const rest = m.inCategory(null)
  // Novi trošak kreće od mesta sa kog je poslednji put trošeno.
  const lastWallet = d.entries.find(e => e.flow === 'out')?.wallet ?? 'card'
  const moves: (Entry | Transfer)[] = [...m.list, ...d.transfers.filter(t => t.date.startsWith(month))]
    .sort((a, b) => b.date.localeCompare(a.date))

  const plan = savingPlan(d, p.today)
  const grown = stashGrowth(d, `${p.today.slice(0, 7)}-01`, addMonths(p.today, 1))
  // Prosek poslednja tri meseca, za cilj bez roka.
  const pace = stashGrowth(d, addDays(p.today, -90), addDays(p.today, 1)) / 3

  const pay = (b: Bill) => {
    const on = !b.paid[month]
    p.save({
      ...b,
      paid: { ...b.paid, [month]: on ? b.amount : 0 },
      paidFrom: { ...b.paidFrom, [month]: b.wallet ?? 'card' },
    })
  }

  return (
    <>
      <Band title="Novac">
        <div className="wallets">
          {WALLETS.map(w => (
            <button key={w.id} onClick={() => p.open({ type: 'wallet', id: w.id })}>
              {w.label}<b>{p.money(balance(d, w.id), w.currency)}</b>
            </button>
          ))}
        </div>
        <p className="left">
          {left < 0 ? `Za račune ti nedostaje ${p.money(-left)}.`
            : `Slobodno do kraja meseca: ${p.money(left)}, oko ${p.money(Math.floor(left / days))} dnevno još ${days} ${plural(days, 'dan', 'dana', 'dana')}.`}
        </p>
      </Band>
      <main className="cols">
        <section>
          <QuickAdd id="dodaj-trosak" label="Novi trošak" placeholder="Trošak, npr. 450 pekara" onAdd={text => {
            const e = parseExpense(text)
            p.create(make.entry(e?.title ?? text, p.today, { amount: e?.amount ?? 0, date, wallet: lastWallet }))
          }} />
          <div className="chips">
            <button className="chip" onClick={() => p.create(make.entry('', p.today, { flow: 'in', date }))}>Dodaj prihod</button>
            <button className="chip" onClick={() => p.create(make.transfer(p.today, date))}>Prebaci novac</button>
          </div>
        </section>
        <section className="card">
          <div className="title">
            <h2>{monthName(first)} {parse(first).getFullYear()}.</h2>
            <div className="steps">
              <button aria-label="Prethodni mesec" onClick={() => setFirst(addMonths(first, -1))}><Icon name="prev" /></button>
              <button aria-label="Sledeći mesec" onClick={() => setFirst(addMonths(first, 1))}><Icon name="next" /></button>
            </div>
          </div>
          <div className="two">
            <div><b>{p.money(m.income)}</b>prihod</div>
            <div><b>{p.money(m.spent)}</b>potrošeno</div>
          </div>
          {m.euros && <p className="soft">Evri iz šteka su preračunati po kursu {String(d.settings.rate).replace('.', ',')}.</p>}
        </section>
        <section className="card">
          <h2>Na šta trošiš</h2>
          {!d.categories.length && (
            <>
              <Empty>Hrana, obuća, higijena, kuća, druženja… Dodaj gotove pa ih menjaj kako ti odgovara.</Empty>
              <button className="chip" onClick={() => COMMON_CATEGORIES(p.today).forEach(p.save)}>Dodaj gotove kategorije</button>
            </>
          )}
          {d.categories.map(c => ({ c, spent: m.inCategory(c.id) })).sort((a, b) => b.spent - a.spent).map(({ c, spent }) => (
            <button key={c.id} className="budget" onClick={() => p.edit(c)}>
              <span>{c.title}</span>
              {c.limit
                ? <Bar value={spent / c.limit} over={spent > c.limit} label={spent > c.limit
                    ? `${p.money(spent)}, ${p.money(Math.round((spent - c.limit) * 100) / 100)} preko` : `${p.money(spent)} od ${p.money(c.limit)}`} />
                : spent > 0 ? <Bar value={spent / m.spent} label={p.money(spent)} /> : <small>još ništa</small>}
            </button>
          ))}
          {rest > 0 && d.categories.length > 0 && <p className="soft">Bez kategorije: {p.money(rest)}</p>}
          <button className="plain" onClick={() => p.create(make.category('', p.today))}>Nova kategorija</button>
        </section>
        <section className="card">
          <h2>Štednja</h2>
          {!plan.list.length && <Empty>Za šta štediš? Upiši iznos i rok, a planer računa koliko mesečno da odvajaš u štek.</Empty>}
          {plan.list.map(({ s, have, missing, months, monthly }) => (
            <button key={s.id} className="budget" onClick={() => p.edit(s)}>
              <span>{s.title}</span>
              <Bar value={s.target ? have / s.target : 0} label={`${p.money(have, 'EUR')} od ${p.money(s.target, 'EUR')}`} />
              <small>{missing <= 0 ? 'Skupljeno!'
                : monthly ? `Još ${p.money(missing, 'EUR')}: ${p.money(monthly, 'EUR')} mesečno do ${longDate(s.due!)}${months! > 11 ? ` ${s.due!.slice(0, 4)}.` : ''}`
                : s.due ? `Rok je prošao, fali ${p.money(missing, 'EUR')}`
                : pace > 0 ? `Još ${p.money(missing, 'EUR')}, ovim tempom oko ${Math.ceil(missing / pace)} ${plural(Math.ceil(missing / pace), 'mesec', 'meseca', 'meseci')}`
                : `Još ${p.money(missing, 'EUR')}`}</small>
            </button>
          ))}
          {plan.list.length > 1 && <p className="soft">Štek prvo puni cilj sa najbližim rokom.</p>}
          {plan.list.length > 0 && <p className="soft">Ovog meseca u štek: {p.money(grown, 'EUR')}</p>}
          <div className="chips">
            <button className="chip" onClick={() => p.create(make.saving('', p.today))}>Novi cilj štednje</button>
            {plan.list.length > 0 && <button className="chip" onClick={() => p.create({ ...make.transfer(p.today), to: 'stash' })}>Odvoji u štek</button>}
          </div>
        </section>
        <section className="card">
          <h2>Računi</h2>
          {!d.bills.length && <Empty>Stanarina, internet, telefon, pretplate: upišeš jednom, a štikliraš svakog meseca.</Empty>}
          <ul className="list">
            {d.bills.map(b => {
              const paid = b.paid[month]
              const from = paid ? b.paidFrom?.[month] : b.wallet
              const late = current && !paid && b.day < parse(p.today).getDate()
              return <Line key={b.id} title={b.title} done={!!paid} warn={late}
                meta={`${p.money(paid || b.amount, currencyOf(from))}, ${wallet(from).label.toLowerCase()}, ${late ? 'rok je bio' : 'do'} ${b.day}.`}
                onOpen={() => p.edit(b)} onToggle={() => pay(b)} />
            })}
          </ul>
          <button className="plain" onClick={() => p.create(make.bill('', p.today))}>Novi račun</button>
        </section>
        <section className="card">
          <h2>Promet</h2>
          {!moves.length && <Empty>Još ništa nije upisano za ovaj mesec.</Empty>}
          <ul className="list">
            {moves.map(e => e.kind === 'transfer' ? (
              <Line key={e.id} title={`${wallet(e.from).label} → ${wallet(e.to).label}`} meta={shortDate(e.date)} onOpen={() => p.edit(e)}>
                <b className="sum">{p.money(e.in, currencyOf(e.to))}</b>
              </Line>
            ) : (
              <Line key={e.id} title={e.title} onOpen={() => p.edit(e)}
                meta={[shortDate(e.date), wallet(e.wallet).label.toLowerCase(), e.flow === 'out' && d.categories.find(c => c.id === e.category)?.title.toLowerCase()].filter(Boolean).join(', ')}>
                <b className={e.flow === 'in' ? 'sum in' : 'sum'}>{e.flow === 'in' ? '+' : '−'}{p.money(e.amount, currencyOf(e.wallet))}</b>
              </Line>
            ))}
          </ul>
        </section>
      </main>
    </>
  )
}
