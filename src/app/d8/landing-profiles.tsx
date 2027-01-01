'use client'

import { createContext, type ReactNode } from 'react'

/** How many profiles the current edition compares people with, and whether it also covers positions on single issues. The root
 *  layout reads them from that edition's catalog on the server, so the page does not download the catalog. */
export type Compared = { profiles: number; stances: boolean }
export const ComparedWith = createContext<Compared | null>(null)

export function LandingProfiles({ value, children }: { value: Compared; children: ReactNode }) {
  return <ComparedWith.Provider value={value}>{children}</ComparedWith.Provider>
}
