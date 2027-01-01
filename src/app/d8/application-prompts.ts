import { editionOf } from '@/lib/d8/edition'
import type { Edition } from '@/lib/d8/editions'

type Prompt = {
  id: string
  kind: 'trade-off' | 'scope check'
  l: string
  lc: string[]
  lb: string
  r: string
  rc: string[]
  rb: string
  note: string
}

const agree = ['a','sa']
const disagree = ['d','sd']

export const applicationPrompts: Prompt[] = [
  {
    id:'factory-or-ambulances', kind:'trade-off',
    l:'EC-04/D07c/bailout', lc:agree, lb:'EC-04~1',
    r:'T1', rc:['keep_ambulances'], rb:'EC-14~1',
    note:'You allow public rescues in general and give emergency services priority when a rescue would reduce their coverage.',
  },
  {
    id:'rent-stability-and-supply', kind:'trade-off',
    l:'EC-10/Common/1', lc:agree, lb:'EC-10~1',
    r:'T2', rc:['leave_rents_uncapped'], rb:'EC-10~1',
    note:'You favor narrowing income gaps and leave rents uncapped in the case where the cap is expected to reduce future construction. What would make a rent limit worthwhile?',
  },
  {
    id:'search-and-evidence', kind:'scope check',
    l:'S3.b/Common/1', lc:['prohibited','suspicion'], lb:'S3.b~1',
    r:'T5', rc:['admit_evidence'], rb:'S3.b~1',
    note:'Your limits on searching personal communications leave room for a different decision about admitting unlawfully obtained evidence. The search rule and the court’s remedy address different stages.',
  },
  {
    id:'adult-choice-and-child-safety', kind:'scope check',
    l:'S1.d.body/D07b/principle', lc:agree, lb:'S1.d.body~1',
    r:'T7', rc:['order_transfusion'], rb:'S1.d.body~1',
    note:'You give adults control over their own bodies and intervene to save a child over a family’s refusal. The adult’s choice and the child’s protection are distinct questions.',
  },
  {
    id:'protest-viewpoint-and-route', kind:'scope check',
    l:'S2.c/D07b/viewpoint', lc:disagree, lb:'S2.c~1',
    r:'T8', rc:['alternate_route'], rb:'S2.c~1',
    note:'You protect peaceful protest from viewpoint bans while allowing a route restriction in this situation. What makes a route change acceptable to you?',
  },
  {
    id:'majority-and-minority-worship', kind:'trade-off',
    l:'G6.c/Common/1', lc:['binding'], lb:'G6.c~1',
    r:'T9', rc:['overturn_rule'], rb:'G6.c~1',
    note:'You give a national majority the final say in principle and support court protection against this local majority. Consider both the level of government and the right at issue.',
  },
  {
    id:'local-and-regional-costs', kind:'trade-off',
    l:'G1.c/Common/1', lc:['lowest_capable','local'], lb:'G1.c~1',
    r:'T10', rc:['build_power_line'], rb:'G1.c~1',
    note:'You generally place authority locally and favor building the power line over the town’s objections. How far outside a town do the benefits need to extend?',
  },
  {
    id:'lawful-duty-and-whistleblowing', kind:'scope check',
    l:'S1.b/Common/1', lc:agree, lb:'S1.b~1',
    r:'T11', rc:['disclose_records'], rb:'S1.b~1',
    note:'You recognize a duty to follow properly enacted laws and would disclose evidence of unlawful conduct here. A general duty can coexist with an overriding obligation in a particular case.',
  },
  {
    id:'loyalty-when-others-have-a-stake', kind:'scope check',
    l:'BE-02/Common/1', lc:['strong','limited'], lb:'BE-02~1',
    r:'T13', rc:['hire_stranger'], rb:'BE-02~1',
    note:'Kinship can matter in deciding whom to help, but you put a stranger’s qualifications first in this hiring case. Consider which obligations change when you hire on behalf of a business.',
  },
  {
    id:'admissions-and-wages', kind:'trade-off',
    l:'BE-07/Common/1', lc:['c'], lb:'BE-07~1',
    r:'T14', rc:['increase_visas'], rb:'BE-07~1',
    note:'Your overall admissions preference leaves room for an exception for these farmworker visas. Which part of the case makes that exception worthwhile?',
  },
  {
    id:'aid-at-equal-and-unequal-need', kind:'scope check',
    l:'BE-03/Cases/1', lc:['citizen'], lb:'BE-03~1',
    r:'BE-03/Cases/2', rc:['abroad'], rb:'BE-03~1',
    note:'You use citizenship to break a tie when both families need aid equally. The family abroad takes priority once its need becomes more urgent.',
  },
  {
    id:'principle-and-income-beyond-essentials', kind:'scope check',
    l:'EC-09/Repair/need-endpoint-scope', lc:['essentials'], lb:'EC-09~1',
    r:'EC-09/Clarify/1', rc:agree, rb:'EC-09~1',
    note:'Your broad answer emphasizes essentials, and in this case you would add support after basic needs are met. Your answer can reflect an exception for specific family needs.',
  },
  {
    id:'privacy-and-preventive-search', kind:'scope check',
    l:'S3.b/Cases/1', lc:disagree, lb:'S3.b~1',
    r:'S3.b/Cases/2', rc:agree, rb:'S3.b~1',
    note:'You draw the line between a routine investigation and a credible warning of an imminent attack.',
  },
  {
    id:'faith-and-social-effects', kind:'scope check',
    l:'C3a.a/Common/2', lc:agree, lb:'C3a.a~2',
    r:'C3a.a/Explore/1', rc:agree, rb:'C3a.a~2',
    note:'Your religious beliefs influence which laws you support, and practical effects come first in your judgment about family laws. Both reasons can matter in different roles.',
  },
  {
    id:'current-and-ultimate-family-ownership', kind:'scope check',
    l:'EC-01/D07c/today-working', lc:agree, lb:'EC-01~2',
    r:'EC-01/Common/2', rc:disagree, rb:'EC-01~2',
    note:'You permit an owner-operated business today and favor limiting it in the economy you ultimately want.',
  },
  {
    id:'state-obligation-under-abuse', kind:'scope check',
    l:'NEW/duty-own-government', lc:['all','unjust'], lb:'S1.b~1',
    r:'NEW/duty-abusive-government', rc:['protective','lost'], rb:'S1.b~2',
    note:'You distinguish a duty toward your own government from duties under a government that represses its critics. Abuse changes what obedience it can claim in your answers.',
  },
  {
    id:'defending-an-ally-and-backing-its-war', kind:'scope check',
    l:'W2a.c/Common/1', lc:['combat','noncombat'], lb:'W2a.c~1',
    r:'NEW/ally-starts-war', rc:['talks','nothing','end-treaty'], rb:'W2a.c~1',
    note:'You authorize military aid to an attacked ally and withhold it when the ally initiates the war.',
  },
]

const promptSets: Record<NonNullable<Edition['notes']>, Prompt[]> = { 'cases-2': applicationPrompts, 'cases-3': [] }

/** Review prompts that go with an edition's private notes. */
export function promptsForEdition(edition?: string): Prompt[] {
  const notes = editionOf(edition).notes
  return notes ? promptSets[notes] : []
}
