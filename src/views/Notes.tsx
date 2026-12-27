import { useState } from 'react'
import { make } from '../logic'
import { usePlanner } from '../planner'
import { Band, Empty } from '../ui'

// Pretraga ne razlikuje č/ć/c, š/s, ž/z, đ/dj.
const plain = (s: string) => s.toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/\p{M}/gu, '')

export function Notes() {
  const p = usePlanner()
  const [find, setFind] = useState('')
  const list = p.data.notes.filter(n => plain(`${n.title} ${n.body}`).includes(plain(find.trim())))
  return (
    <>
      <Band title="Beleške" />
      <main className="wide">
        {p.data.notes.length > 0 && (
          <input id="trazi" className="search" type="search" aria-label="Pretraži beleške" placeholder="Pretraži"
            value={find} onChange={e => setFind(e.target.value)} />
        )}
        {!list.length && <Empty>{find ? 'Nema beleške sa tim rečima.' : 'Ideje, spiskovi, sve što želiš da imaš pri ruci.'}</Empty>}
        <div className="notes">
          {list.map(n => (
            <button key={n.id} className={n.pinned ? 'note pinned' : 'note'} onClick={() => p.edit(n)}>
              <b>{n.title}</b>
              {n.body && <span>{n.body}</span>}
            </button>
          ))}
        </div>
        <button className="primary" onClick={() => p.create(make.note('', p.today))}>Nova beleška</button>
      </main>
    </>
  )
}
