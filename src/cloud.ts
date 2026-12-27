import { initializeApp } from 'firebase/app'
import {
  connectAuthEmulator, createUserWithEmailAndPassword, getAuth, onAuthStateChanged,
  sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User,
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, initializeFirestore, onSnapshot,
  persistentLocalCache, persistentMultipleTabManager, setDoc,
} from 'firebase/firestore'
import { firebaseConfig } from './firebase-config'
import { clearLocal, readLocal, type Store } from './store'
import type { Item } from './types'

// `VITE_EMULATOR=1 npm run dev` koristi lokalni Firebase emulator umesto pravog projekta.
const emulator = !!import.meta.env.VITE_EMULATOR
const app = initializeApp(emulator ? { projectId: 'demo-planer', apiKey: 'demo' } : firebaseConfig!)
const auth = getAuth(app)
// Trajni keš: aplikacija radi i bez interneta, a izmene se pošalju kad se veza vrati.
const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})
if (emulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

export type { User }
export const watchUser = (next: (u: User | null) => void) => onAuthStateChanged(auth, next)
export const login = (email: string, pass: string) => signInWithEmailAndPassword(auth, email, pass)
export const register = (email: string, pass: string) => createUserWithEmailAndPassword(auth, email, pass)
export const resetPassword = (email: string) => sendPasswordResetEmail(auth, email)
export const logout = () => signOut(auth)

export const cloudStore = (uid: string): Store => {
  const items = collection(db, 'users', uid, 'items')
  return {
    subscribe(next, fail) {
      return onSnapshot(
        items,
        snap => next(snap.docs.map(d => ({ ...d.data(), id: d.id }) as Item)),
        e => fail(e.code === 'permission-denied'
          ? 'Firebase je odbio pristup. Proveri da li su objavljena pravila iz firestore.rules.'
          : 'Podaci trenutno ne mogu da se učitaju. Otvori aplikaciju ponovo.'),
      )
    },
    // Dan, nedelja i godina se spajaju (merge) da se unosi sa dva uređaja ne bi pregazili.
    put: item => setDoc(doc(items, item.id), item, { merge: ['day', 'week', 'year', 'menu'].includes(item.kind) }),
    remove: id => deleteDoc(doc(items, id)),
  }
}

/** Ono što je uneto pre prijave prelazi na nalog. */
export const moveLocalToCloud = async (store: Store) => {
  const local = readLocal()
  if (!local.length) return
  await Promise.all(local.map(i => store.put(i)))
  clearLocal()
}

export const authMessage = (e: unknown) => {
  switch ((e as { code?: string }).code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found': return 'Mejl ili lozinka nisu tačni.'
    case 'auth/invalid-email': return 'Mejl adresa nije ispravna.'
    case 'auth/email-already-in-use': return 'Nalog sa ovim mejlom već postoji. Prijavi se.'
    case 'auth/weak-password': return 'Lozinka mora imati bar 6 znakova.'
    case 'auth/network-request-failed': return 'Nema interneta. Za prijavu je potrebna veza.'
    case 'auth/too-many-requests': return 'Previše pokušaja. Sačekaj nekoliko minuta.'
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation': return 'Registracija ili prijava mejlom nije uključena u Firebase konzoli.'
    default: return 'Prijava nije uspela. Proveri podešavanja u firebase-config.ts.'
  }
}
