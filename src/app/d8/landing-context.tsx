'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { genomeOf, type Examples, type Genome, type Tensions } from './landing-data'
import { stageOf, type Stage } from './landing-stage'

/** The two examples of the edition people get now, where their bands sit, and the drawing made from them. */
export type Drawn = Genome & { stage: Stage; tensions: Tensions }
const Shown = createContext<Drawn | null>(null)

export function ExampleData({ data, tensions, children }: { data: Examples; tensions: Tensions; children: ReactNode }) {
  // kept for as long as the page is open, so the drawing never starts over
  const [value] = useState<Drawn>(() => { const genome = genomeOf(data); return { ...genome, stage: stageOf(genome), tensions } })
  return <Shown.Provider value={value}>{children}</Shown.Provider>
}
export function useExamples(): Drawn {
  const value = useContext(Shown)
  if (!value) throw new Error('Landing sections need the example data')
  return value
}
