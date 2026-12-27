import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { App } from './App'
import { firebaseConfig } from './firebase-config'
import { localStore } from './store'
import type { User } from './cloud'

const hasCloud = !!firebaseConfig || !!import.meta.env.VITE_EMULATOR
type Cloud = typeof import('./cloud')

/** Bira gde se čuva: na nalogu ako je Firebase podešen, inače na uređaju. */
export function Root() {
  return hasCloud ? <WithAccount /> : <LocalOnly />
}

function LocalOnly({ onLogin }: { onLogin?: () => void }) {
  const store = useMemo(localStore, [])
  return <App store={store} account={{ email: null, login: onLogin }} />
}

function WithAccount() {
  const [cloud, setCloud] = useState<Cloud>()
  const [user, setUser] = useState<User | null>()
  const [skipped, setSkipped] = useState(() => localStorage.getItem('planer-bez-naloga') === '1')

  useEffect(() => {
    let stop: (() => void) | undefined
    let gone = false
    import('./cloud').then(c => {
      if (gone) return
      setCloud(c)
      stop = c.watchUser(setUser)
    })
    return () => { gone = true; stop?.() }
  }, [])

  const skip = (on: boolean) => {
    if (on) localStorage.setItem('planer-bez-naloga', '1')
    else localStorage.removeItem('planer-bez-naloga')
    setSkipped(on)
  }

  if (!cloud || user === undefined) return <div className="splash" aria-label="Učitavanje" />
  if (user) return <CloudApp key={user.uid} cloud={cloud} user={user} />
  if (skipped) return <LocalOnly onLogin={() => skip(false)} />
  return <Login cloud={cloud} onSkip={() => skip(true)} />
}

function CloudApp({ cloud, user }: { cloud: Cloud; user: User }) {
  const store = useMemo(() => cloud.cloudStore(user.uid), [cloud, user.uid])
  useEffect(() => { cloud.moveLocalToCloud(store).catch(console.error) }, [cloud, store])
  return <App store={store} account={{ email: user.email, logout: cloud.logout }} />
}

function Login({ cloud, onSkip }: { cloud: Cloud; onSkip: () => void }) {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [fresh, setFresh] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const run = async (action: () => Promise<unknown>, ok = '') => {
    setBusy(true)
    setMsg('')
    try {
      await action()
      setMsg(ok)
    } catch (e) {
      setMsg(cloud.authMessage(e))
    }
    setBusy(false)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    run(() => (fresh ? cloud.register : cloud.login)(email.trim(), pass))
  }

  return (
    <main className="login">
      <h1>Moj planer</h1>
      <form onSubmit={submit}>
        <label>Mejl
          <input id="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
        </label>
        <label>Lozinka
          <input id="pass" type="password" autoComplete={fresh ? 'new-password' : 'current-password'} minLength={6} required value={pass} onChange={e => setPass(e.target.value)} />
        </label>
        <p className="msg" role="status">{msg}</p>
        <button className="primary" disabled={busy}>{fresh ? 'Napravi nalog' : 'Prijavi se'}</button>
        <button type="button" className="plain" onClick={() => { setFresh(!fresh); setMsg('') }}>
          {fresh ? 'Već imam nalog' : 'Prvi put sam ovde, napravi nalog'}
        </button>
        {!fresh && (
          <button type="button" className="plain" disabled={busy} onClick={() => email.trim()
            ? run(() => cloud.resetPassword(email.trim()), 'Ako nalog postoji, link za novu lozinku stiže na mejl.')
            : setMsg('Prvo upiši mejl.')}>
            Zaboravljena lozinka
          </button>
        )}
        <button type="button" className="plain" onClick={onSkip}>Nastavi bez naloga</button>
      </form>
    </main>
  )
}
