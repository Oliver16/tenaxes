import readings from './genome-readings.json'
import { order } from '@/lib/d8/bank'
import { editionOf } from '@/lib/d8/edition'
import type { Edition } from '@/lib/d8/editions'
import { applicationTopics } from './application-readings'

// These topics are useful for interpreting a profile but do not by themselves award a match.
// Keep the links separate from all 82 scoring rules and from the public comparison snapshot.
const additional: Record<string, string[]> = {
  'EC-07':['AUTH.CL','AUTH.RL'], 'EC-20':['ECON.07','ECON.14'], 'EC-23':['ECON.07'],
  'G7.a':['AUTH.CON','AUTH.RD'], 'G3.a':['AUTH.CON'], 'G2.b':['AUTH.CON'],
  'CU-07.N':['AUTH.CON','AUTH.REP'], 'G1.b.powers':['AUTH.FED'], 'X.4':['AUTH.FED'],
  'G5.b':['AUTH.DD'], 'G5.c':['AUTH.REP'], 'X.5':['AUTH.CIV'], 'X.3':['AUTH.CIV','AUTH.RD'],
  'X.1':['AUTH.CIV','AUTH.CL'], 'X.6':['AUTH.CIV'], 'X.2':['AUTH.CIV'],
  'SO-11':['SOC.01'], 'SO-07':['SOC.01','AUTH.SL'], 'C4b.a':['AUTH.SL'],
  'W2a.a':['AUTH.DEF','AUTH.RES'], 'W2a.d':['AUTH.RES'], 'W2a.c':['AUTH.DEF'],
  'W2b.b':['AUTH.HUM','AUTH.INT'], 'EN-07.D':['OUT.01','OUT.03'],
  'EN-10':['OUT.04','OUT.02'], 'C3a.d':['AUTH.CD'], 'CU-07.D':['CULT.01'],
  'PH-08':['OUT.08','OUT.09'], 'S6.c':['OUT.10'],
}
type Topic = { name:string; slots:string[]; profiles:string[] }
export const topics:Record<string,Topic> = {}
const detailHost:Record<string,string> = {}
for (const [g,t] of Object.entries(readings.groups)){
  topics[g] = {name:t.name, slots:[], profiles:[...(additional[g] ?? [])]}
  for (const slot of t.detail) detailHost[slot]=g
}
const bands:Record<string,{g:string}> = readings.bands
for (const [id,ids] of Object.entries(readings.profiles)){
  for (const band of ids){
    const topic = topics[bands[band].g]
    if (!topic.profiles.includes(id)) topic.profiles.push(id)
  }
}
const slots:Record<string,(string|null)[]> = readings.slots
for (const slot of order) {
  const band=slots[slot][0]
  topics[band ? bands[band].g : detailHost[slot]].slots.push(slot)
}

const applicationProfiles: Record<string, string[]> = {
  'EC-01':['ECON.01','ECON.03','ECON.06','ECON.16'], 'EC-02':['ECON.01','ECON.04','ECON.05','ECON.14'],
  'EC-09':['ECON.03','ECON.07','AUTH.CL','CULT.08'], 'EC-10':['ECON.01','ECON.03','AUTH.CL'],
  'EC-13':['ECON.01','ECON.09','ECON.16'], 'EC-14':['ECON.01','ECON.03','ECON.16','OUT.01','OUT.04','OUT.07'],
  'EC-16':['ECON.03','ECON.07','ECON.15'], 'EC-25':['ECON.09','ECON.01'], 'EN-01':['OUT.01','OUT.02','OUT.04'],
  'S1.b':['AUTH.PH','AUTH.CIV','AUTH.AUTH'], 'S1.d.body':['AUTH.CIV','AUTH.PAT','AUTH.RC'],
  'S2.c':['AUTH.CIV','AUTH.SL'], 'S3.b':['AUTH.CIV','AUTH.CON','AUTH.RET'], 'S5b.f':['AUTH.REP','AUTH.SL'],
  'G1.c':['AUTH.DD','AUTH.SUB','OUT.01','OUT.04'], 'G6.c':['AUTH.CON','AUTH.DD','AUTH.POP'],
  'BE-02':['CULT.01','CULT.08','CULT.09'], 'BE-03':['CULT.04','CULT.05','CULT.09'],
  'BE-07':['CULT.04','SOC.03','CULT.09','ECON.01'],
  'W2a.c':['AUTH.DEF','AUTH.RES','AUTH.INT'], 'W2b.c':['AUTH.RES','AUTH.INT'],
  'C3a.a':['SOC.02','AUTH.SEC','AUTH.RC'], 'C4b.a':['AUTH.SL','SOC.04'], 'O5.d':['AUTH.REST','AUTH.RET'],
}

const edition2Topics: Record<string, Topic> = Object.fromEntries(Object.entries(topics).map(([id, topic]) => [id, {
  ...topic,
  profiles: [...new Set([...topic.profiles, ...(applicationProfiles[id] ?? [])])],
  slots: topic.slots.filter(slot => (applicationTopics[slot] ?? id) === id),
}]))
for (const [slot, topic] of Object.entries(applicationTopics)) {
  const slots = edition2Topics[topic].slots
  if (!slots.includes(slot)) slots.push(slot)
}

const withNotes: Record<NonNullable<Edition['notes']>, Record<string, Topic>> = { 'cases-2': edition2Topics }

export function topicsForEdition(edition?: string) {
  const notes = editionOf(edition).notes
  return notes ? withNotes[notes] : topics
}
