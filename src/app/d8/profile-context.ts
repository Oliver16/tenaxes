import readings from './genome-readings.json'
import { order } from '@/lib/d8/bank'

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
