# Moj planer

Lični planer na jednom mestu. React + TypeScript PWA.

- **Produktivnost:** danas, kalendar, obaveze, navike, rutine, projekti, beleške, nedeljni reset
- **Vizija:** moja godina, ciljevi, lista želja
- **Zdravlje:** ishrana, treninzi, kilaža
- **Život:** novac, putovanja, domaćinstvo

Kako radi:

- **GitHub Pages** drži aplikaciju stalno aktivnom, bez servera.
- **Firebase** (besplatan Spark plan, bez kartice) čuva prijavu i podatke.
- Radi i bez interneta; izmene se pošalju kad se veza vrati.

Dok ne podesiš Firebase, sve radi bez naloga, a podaci ostaju samo na tom uređaju.

## 1. Objavi na GitHub-u

Napravi prazan **javni** repozitorijum `moj-planer` (besplatan GitHub nalog traži javni repo za Pages), pa u ovom folderu:

```bash
git init -b main
git add .
git commit -m "Moj planer"
git remote add origin https://github.com/KORISNIK/moj-planer.git
git push -u origin main
```

Zatim na GitHub-u: **Settings → Pages → Source: GitHub Actions**. Ako je prvi deploy pao jer Pages još nije bio uključen, pokreni ga ponovo: **Actions → Objavi planer → Run workflow**.

Adresa: `https://KORISNIK.github.io/moj-planer/`. Svaki sledeći `git push` sam objavljuje novu verziju.

**Samo sa telefona:** okači `moj-planer.zip` u repozitorijum (Add file → Upload files). Workflow `.github/workflows/deploy.yml` ga sam raspakuje, objavi i obriše, a tvoj popunjen `src/firebase-config.ts` ostaje.

## 2. Uključi prijavu (Firebase)

Na https://console.firebase.google.com:

1. Napravi projekat (Analytics nije potreban).
2. **Authentication → Sign-in method → Email/Password → Enable**.
3. **Firestore → Create database**, izaberi evropsku lokaciju i **Production mode**.
4. U Firestore-u otvori **Rules**, nalepi sadržaj datoteke `firestore.rules` i klikni **Publish**.
5. **Project settings → Your apps → Web (`</>`)**, registruj aplikaciju i kopiraj `firebaseConfig`.
6. Nalepi ga u `src/firebase-config.ts` umesto `null`:

```ts
export const firebaseConfig: FirebaseOptions | null = {
  apiKey: '...',
  authDomain: '...',
  projectId: '...',
  storageBucket: '...',
  messagingSenderId: '...',
  appId: '...',
}
```

7. `git commit -am "Firebase" && git push`

`firebaseConfig` sme da bude javan: to nije lozinka, a pravila puštaju svakoga samo do njegovih podataka. Kad napraviš svoj nalog, u **Authentication → Settings → User actions** isključi **Enable create (sign-up)** da se niko drugi ne registruje.

## Prelazak sa prve verzije

Prekopiraj sve datoteke preko starih, osim `src/firebase-config.ts` ako si ga već popunila, obriši `src/views/Routines.tsx`, pa:

```bash
git add -A && git commit -m "Prosiren planer" && git push
```

Podaci ostaju. Ono što se ranije zvalo Rutine sada je pod Navike. Stari troškovi i prihodi vode se kao kartica. Pravila u Firebase-u se ne menjaju.

## 3. Instaliraj na telefon

- **iPhone:** otvori adresu u Safariju → Podeli → Dodaj na početni ekran.
- **Android:** otvori adresu u Chrome-u → meni ⋮ → Dodaj na početni ekran / Instaliraj aplikaciju.

## Razvoj

```bash
npm install
npm run dev
npm run build
```

| Gde | Šta |
| --- | --- |
| `src/types.ts` | sve vrste stavki |
| `src/logic.ts`, `src/dates.ts` | raspored, nizovi navika, novac, datumi |
| `src/nav.ts` | meni; ovde se dodaje ili sklanja ekran |
| `src/store.ts` | čuvanje na uređaju |
| `src/cloud.ts` | Firebase prijava i sinhronizacija |
| `src/views/` | ekrani |
| `src/Sheets.tsx` | forme i podešavanja |

Rezervna kopija (JSON) je u aplikaciji, pod ikonicom naloga gore desno.
