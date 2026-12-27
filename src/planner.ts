import { createContext, useContext } from 'react'
import type { Currency, Data, Row } from './logic'
import type { Exam, Flow, Goal, Item, Repeat, Routine, Slot, Task, Titled, WalletId } from './types'

export type Sheet =
  | { type: 'item'; item: Titled; isNew?: boolean; date?: string }
  | { type: 'iphone' }
  | { type: 'search' }
  | { type: 'study'; exam: Exam }
  | { type: 'meal'; date: string; slot: Slot }
  | { type: 'wallet'; id: WalletId }
  | { type: 'capture' }
  | { type: 'shopping' }
  | { type: 'kg' }
  | { type: 'settings' }

export interface Planner {
  today: string
  data: Data
  save(item: Item): void
  remove(item: Item): void
  open(sheet: Sheet): void
  /** Otvara formu za postojeću stavku. */
  edit(item: Titled, date?: string): void
  /** Otvara formu za novu stavku; čuva se tek na Sačuvaj. */
  create(item: Titled): void
  notify(text: string, undo?: () => void): void
  money(n: number, currency?: Currency): string
  toggleTask(task: Task): void
  toggleStep(goal: Goal | Exam, stepId: string): void
  toggleRoutine(routine: Routine, date: string): void
  /** Bez stepId menja sve korake odjednom. */
  toggleFlow(flow: Flow, date: string, stepId?: string): void
  /** Sklanja jedno ponavljanje, a ostala ostaju. */
  skip(repeat: Repeat, date: string): void
  /** Kvačica u rasporedu, za bilo koju vrstu reda. */
  toggleRow(row: Row, date: string): void
}

export const PlannerContext = createContext<Planner>(null!)
export const usePlanner = () => useContext(PlannerContext)
