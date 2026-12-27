import { Home } from './views/Home'
import { Plan } from './views/Plan'
import { Inbox } from './views/Inbox'
import { Habits } from './views/Habits'
import { Flows } from './views/Flows'
import { Goals, Projects } from './views/Goals'
import { School } from './views/School'
import { Notes } from './views/Notes'
import { Reset } from './views/Reset'
import { Month } from './views/Month'
import { YearView } from './views/Year'
import { Wishes } from './views/Wishes'
import { Money } from './views/Money'
import { Trips } from './views/Trips'
import { Food } from './views/Food'
import { Workouts } from './views/Workouts'
import { WeightView } from './views/Weight'
import { House } from './views/House'

export const GROUPS = [
  { title: '', views: [{ id: 'pocetna', label: 'Početna', view: Home }] },
  {
    title: 'Produktivnost',
    views: [
      { id: 'plan', label: 'Plan', view: Plan },
      { id: 'obaveze', label: 'Obaveze', view: Inbox },
      { id: 'navike', label: 'Navike', view: Habits },
      { id: 'rutine', label: 'Rutine', view: Flows },
      { id: 'projekti', label: 'Projekti', view: Projects },
      { id: 'fakultet', label: 'Fakultet', view: School },
      { id: 'beleske', label: 'Beleške', view: Notes },
      { id: 'reset', label: 'Nedeljni reset', view: Reset },
    ],
  },
  {
    title: 'Vizija',
    views: [
      { id: 'mesec', label: 'Pregled meseca', view: Month },
      { id: 'godina', label: 'Moja godina', view: YearView },
      { id: 'ciljevi', label: 'Ciljevi', view: Goals },
      { id: 'zelje', label: 'Lista želja', view: Wishes },
    ],
  },
  {
    title: 'Zdravlje',
    views: [
      { id: 'ishrana', label: 'Ishrana', view: Food },
      { id: 'treninzi', label: 'Treninzi', view: Workouts },
      { id: 'kilaza', label: 'Kilaža', view: WeightView },
    ],
  },
  {
    title: 'Život',
    views: [
      { id: 'novac', label: 'Novac', view: Money },
      { id: 'putovanja', label: 'Putovanja', view: Trips },
      { id: 'kuca', label: 'Domaćinstvo', view: House },
    ],
  },
]
export const VIEWS = GROUPS.flatMap(g => g.views)
