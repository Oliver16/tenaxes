import type { Answer, Answers } from '@/lib/d8/bank'
import { editionOf } from '@/lib/d8/edition'
import { once, results } from '@/lib/d8/cases-3'
import type { Edition } from '@/lib/d8/editions'

type Interpret = (answer: Answer) => string | undefined
type Rule = { title: string; interpret: Interpret; topic?: string }
type Rules = Record<string, Rule>

function choice(title: string, byCode: Record<string, string>, topic?: string): Rule {
  return { title, topic, interpret: answer => typeof answer === 'string' ? byCode[answer] : undefined }
}

function stance(title: string, agreeing: string, disagreeing: string, topic?: string): Rule {
  return choice(title, { a: agreeing, sa: agreeing, d: disagreeing, sd: disagreeing }, topic)
}

function duty(title: string, obligation: string): Rule {
  return stance(title, `You make ${obligation} an obligation of government.`,
    `You allow ${obligation} without making it a standing obligation of government.`)
}

const fallbackThemes: Record<string, string> = { another: 'a further factor', other: 'a further factor' }
const list = new Intl.ListFormat('en')

function themes(title: string, category: Record<string, string>, topic?: string): Rule {
  return { title, topic, interpret: answer => {
    if (!Array.isArray(answer)) return
    const picked = [...new Set(answer.map(code => category[code] ?? fallbackThemes[code]).filter(Boolean))]
    if (!picked.length) return
    return `Your answer gives weight to ${list.format(picked)}.`
  }}
}

const sectors = { energy: 'energy infrastructure', food: 'food supply', health: 'health services', industry: 'industrial capacity', finance: 'financial markets', digital: 'digital infrastructure' }
const decisionMakers = { investors: 'ownership capital', workers: 'collective employee consent', public: 'public oversight', working: 'owner-operators', community: 'local consent', management: 'executive control', varies: 'case-by-case authority' }
const habitatCost = { income: 'household affordability', effect: 'certainty of conservation gains', distribution: 'how the costs are shared', alternatives: 'the cost of other means' }
const independence = { vote: 'local consent', national: 'national consent', rights: 'minority protections', history: 'repairing denied self-rule', capacity: 'whether independence can work in practice' }
const publicOffice = { oath: 'legal allegiance', disclosure: 'transparency about affiliation', approval: 'religious endorsement', support: 'direct electoral backing' }
const conflictingTies = { threat: 'national security', harm: 'harm to people close to you', promise: 'personal commitments', severity: 'the seriousness of the competing duties' }
const gunExceptions = { danger: 'personal safety needs', work: 'occupational use', sport: 'recreational use', rural: 'delays in obtaining police protection' }
const gunLicense = { check: 'screening', training: 'competence', renew: 'continued oversight', reason: 'a demonstrated need', none: 'access without further conditions' }
const executiveOverride = { emergency: 'formal emergency status', security: 'an immediate threat', vote: 'direct public approval', review: 'review by another institution' }
const compensation = {
  explicit: 'You allow the city to use race itself when deciding who is owed repair.',
  neutral_rule: 'You tie payment to evidence of exclusion regardless of the applicant’s race.',
  none: 'You decline payment as a remedy for this past exclusion.',
  other: 'You leave the city’s eligibility rule open for a different approach.',
}

const rules: Rules = {
  'EC-01/D07c/today-working': stance('Family firms under current conditions',
    'You allow family members who run a firm to hold ownership now, independently of your long-run model.',
    'You would limit even owner-operated family ownership under current conditions.'),
  'EC-02/Cases/1': themes('Consent needed to relocate a factory', decisionMakers),
  'EC-02/Cases/2': themes('Consent needed to replace jobs with machines', decisionMakers),
  'EC-02/Common/1/closure': themes('Consent needed to close a factory', decisionMakers),
  'EC-02/Common/1/leadership': themes('Consent needed to choose executives', decisionMakers),
  'EC-03/Common/1/Conditions': themes('Where private investors decide independently', sectors),
  'EC-03/Common/2/Conditions': themes('Where public incentives steer investment', sectors),
  'EC-04/D07c/bailout': stance('Public funds for a private rescue',
    'You leave room for public rescue of a failing private firm. The ambulance case asks what cost would make that rescue unacceptable.',
    'You oppose using public funds for private rescue on the stated terms. The result speaks to firm rescue specifically.'),
  'EC-05/D07g/private-power': stance('Employer power and freedom to leave',
    'You count a lack of competing employers as a limit on effective freedom even with a legal right to quit.',
    'You do not count concentrated hiring alone as a limit on workers’ freedom in this case.'),
  'EC-08/Clarify/1': themes('Who coordinates production during change', {
    plan: 'central coordination', association: 'negotiation among affected groups', market: 'decentralized price signals', none: 'keeping the current system',
  }),
  'EC-08/Common/2/Conditions': themes('Where production targets should apply', sectors),
  'EC-08/Common/3/Conditions': themes('Where producers should negotiate with communities', sectors),
  'EC-09/Clarify/1': stance('Need above a minimum income',
    'Need can justify extra income for you even after both households can meet basic needs.',
    'In this comparison you do not extend needs-based income beyond basic needs alone.'),
  'EC-12/Common/1/Conditions': themes('What qualifies someone for cash assistance', {
    need: 'present circumstances', contributions: 'earned eligibility', work: 'job search', combinations: 'a combination of eligibility tests',
  }),
  'EC-13/Clarify/1/Conditions': themes('What determines who should regulate', {
    risk: 'public risk', technical: 'technical competence', local: 'local discretion', rights: 'equal treatment',
  }),
  'EC-13/D07g/proprietors': stance('Small ownership and healthy competition',
    'Preserving independent ownership can justify intervention for you even when competition is working.',
    'Healthy competition alone does not justify shielding small firms from larger firms in your answer.'),
  'EC-14/D07g/innovation': stance('Public funding for cleaner technology',
    'You see publicly financed innovation as a way to reduce environmental harm.',
    'You do not favor government funding for this environmental objective on the terms given.'),
  'EC-15/Common/1/Conditions': themes('Grounds for blocking a merger', {
    price: 'affordability', entry: 'market openness', work: 'worker bargaining power', service: 'consumer choice and quality',
  }),
  'EC-15/Common/2/Conditions': themes('Conditions for breaking up a firm', {
    abuse: 'evidence of misuse', failed: 'the order of remedies', court: 'judicial approval', benefit: 'consumer outcomes',
  }),
  'EC-15/Common/3/Preference': stance('Public ownership as a monopoly remedy',
    'You favor public ownership when dominance is durable and rivals cannot enter.',
    'You do not favor public ownership simply because the firm is protected from competition.'),
  'EC-15/Common/3/Conditions': themes('Conditions for public takeover', {
    essential: 'reliance on an essential service', failed: 'using other remedies first', pay: 'compensation for owners', vote: 'a democratic mandate',
  }),
  'EC-16/Clarify/1/Duty': duty('A standing land-value tax', 'taxation of land value apart from improvements'),
  'EC-18/Common/1/Conditions': themes('Terms of open trade', {
    labor: 'labor protections', environment: 'environmental safeguards', access: 'reciprocity', subsidy: 'competition on equal terms', safety: 'consumer protection',
  }),
  'EC-23/Common/1/Conditions': themes('Scope of economic explanations', {
    war: 'international conflict', laws: 'institutional change', revolution: 'breaks with existing systems', culture: 'changes in social practice', none: 'non-economic explanations in these domains',
  }),
  'EC-25/Common/1/Conditions': themes('When local producers should dominate supply', {
    food: 'food supply', tools: 'toolmaking', medicine: 'production of medicines', clothes: 'everyday clothing', none: 'no preference for local dominance in these sectors',
  }),
  'EN-01/Cases/1': stance('Household funding at 0.5% of income',
    'You would personally bear the lower household cost for permanent habitat protection in this case.',
    'You would decline this habitat protection at the lower stated price.'),
  'EN-01/Cases/2': stance('Household funding at 2% of income',
    'Your support for permanent habitat protection extends to the higher household cost in this case.',
    'This case lies outside your support at the higher household cost.'),
  'EN-01/Common/1/Conditions': themes('Limits on household conservation spending', habitatCost),
  'EN-01/Explore/1/Conditions': themes('Factors that change your conservation limit', habitatCost),
  'EN-02/Common/2/Conditions': themes('Limits on emissions fees', {
    amount: 'an emissions threshold', pollutant: 'the type of pollutant', harm: 'demonstrating damage', cap: 'limiting the financial burden',
  }),
  'EN-02/Common/3/Conditions': themes('Access to court over pollution', {
    damage: 'the size of the injury', link: 'evidence of causation', alternative: 'trying a settlement first',
  }),
  'EN-04/Clarify/1/Conditions': themes('Conditions on replacing a wetland', {
    other_site: 'avoidable damage', restore: 'whether the loss can be offset', species: 'species-specific harm', scale: 'cumulative habitat loss',
  }),
  'EN-11/Explore/1': themes('Stages allowed with uncertain pesticide risk', {
    research: 'controlled study', trial: 'limited field exposure', general: 'broad deployment', none: 'holding all listed stages until the risk is better understood',
  }),
  'EN-12/Common/1/Conditions': themes('Conditions on a nuclear plant', {
    cost: 'affordability', waste: 'long-term waste management', safety: 'operational safety', site: 'where burdens fall', need: 'competing energy options', local: 'community consent',
  }),
  'EN-12/Common/2/Conditions': themes('Conditions on genetically modified crops', {
    food: 'human health', spread: 'ecological containment', chemicals: 'environmental inputs', patent: 'control of seed access', yield: 'productivity',
  }),
  'PH-05/Clarify/1': choice('The first change to leadership rules', {
    source: 'Your priority is changing who confers power on a leader.',
    access: 'Your priority is changing who can gain access to leadership.',
    removal: 'Your priority is changing how power can be withdrawn.',
    other_part: 'You locate the priority outside the three listed parts of leadership selection.',
  }),
  'BE-01/D07g/ethnicity': stance('Ethnic and religious ties in conflict',
    'You usually give priority to the ethnic tie when these two obligations conflict.',
    'You reject a default priority for the ethnic tie in this conflict. This leaves room for case-by-case judgment.'),
  'BE-03/Cases/1': choice('Aid when need is equal', {
    citizen: 'Shared citizenship breaks a tie for you when needs are equal.',
    abroad: 'You would favor overseas aid even when immediate need is equal.',
    lottery: 'You give each family an equal chance when need is equal.',
    other: 'You leave the tie to a criterion outside citizenship, location or a lottery.',
  }),
  'BE-03/Cases/2': choice('Aid when the family abroad is in greater need', {
    citizen: 'Shared citizenship can outweigh greater immediate need abroad in this case.',
    abroad: 'Greater immediate need outweighs shared citizenship for you in this case.',
    lottery: 'You give both families the same chance despite the difference in urgency.',
    other: 'You would decide by a criterion outside the listed ways of balancing need and citizenship.',
  }),
  'BE-06/Common/1/Conditions': themes('Basis for a claim to independence', independence),
  'BE-06/Explore/1/Conditions': themes('Further tests for a right to independence', independence),
  'BE-07/Clarify/1': choice('How far permanent admissions should fall', {
    small: 'You favor a modest adjustment while retaining most admissions.',
    medium: 'You favor a sizable cut while retaining at least half of current admissions.',
    large: 'You would keep permanent admission open at less than half its current level.',
    deep: 'You favor a deep cut without closing permanent admission entirely.',
    near: 'You favor restricting permanent admissions to a small fraction of the current level.',
    halt: 'You would close permanent admissions. The next question distinguishes a pause from an open-ended policy.',
  }),
  'BE-07/Clarify/2': choice('Duration of a halt on permanent admissions', {
    a: 'Your proposed halt is a temporary measure.',
    b: 'Your proposed halt has no preset end. Its duration is a distinct choice from the size of the cut.',
  }),
  'BE-09/Common/1/Conditions': themes('Limits on skills-based immigration preference', {
    proof: 'demonstrated shortages', region: 'local labor demand', offer: 'a specific vacancy', time: 'sunset review',
  }),
  'BE-09/Common/2/Conditions': themes('Limits on cultural familiarity as a selection rule', {
    job: 'role relevance', test: 'a transparent common standard', appeal: 'a way to challenge the decision',
  }),
  'BE-10/Common/1/Conditions': themes('When there is a duty to admit a refugee', {
    safe: 'protection elsewhere', ties: 'family connection', risk: 'urgency', capacity: 'the receiving country’s capacity', role: 'responsibility for causing the danger',
  }),
  'BE-11/Clarify/1/Detail': stance('Job loss as a reason for mandatory deportation',
    'You treat job loss by itself as enough to create an obligation to deport in this case.',
    'You leave room for the resident to stay or for officials to exercise discretion after job loss.'),
  'BE-11/Common/1/Conditions': themes('Eligibility for benefits after residence', {
    contribute: 'prior financial participation', time: 'time in the country', permanent: 'legal status', income: 'financial need', work: 'employment history',
  }),
  'BE-11/Common/2/Conditions': themes('Additional conditions on naturalization', {
    language: 'language competence', civic: 'civic knowledge', oath: 'political allegiance', record: 'prior conduct', income: 'economic independence', time: 'length of residence',
  }),
  'BE-16/D07b/principle': themes('Proposed bases of unequal moral worth', {
    race: 'ancestry', sex: 'sex', nation: 'national membership', religion: 'religious membership', conduct: 'conduct', ability: 'ability or achievement',
  }),
  'C3a.a/Explore/1': stance('Practical effects as the basis for family law',
    'You can justify family rules mainly through their social effects, apart from any religious basis.',
    'You do not give practical social effects first place in this judgment.'),
  'C3b.a/Clarify/1': choice('Who prevails when civil and religious authorities disagree', {
    civil: 'You give civil authority the final say once negotiation fails.',
    religious: 'You give religious authority the final say once negotiation fails.',
    shared: 'You require mutual assent even if this prevents a binding decision.',
    other: 'You delegate the deadlock to an independent decision maker.',
  }, 'C3b.a'),
  'C4a.c/Common/1/Conditions': themes('Conditions on a faith-linked candidacy', publicOffice),
  'C4a.c/Clarify/1/Conditions': themes('Conditions on a faith-linked officeholder', publicOffice),
  'C4b.a/Cases/1': choice('Eligibility for repair of exclusion from training', compensation),
  'C4b.a/Cases/2': choice('Eligibility for repair of exclusion from housing', compensation),
  'C4b.a/Common/1/Conditions': themes('Where race may enter a compensation rule', {
    housing: 'access to housing', school: 'educational opportunity', jobs: 'earnings and employment', voting: 'political participation',
  }),
  'C8.a/Common/1/Conditions': themes('What decides between duty to country and faith', conflictingTies),
  'C8.a/Explore/1/Conditions': themes('When duties to country and faith conflict', conflictingTies),
  'C8.b/Clarify/1': stance('National renewal and governing institutions',
    'Your version of national renewal requires a change to the basic system of government.',
    'You do not see a change to the basic system of government as necessary for national renewal.'),
  'CU-04/D07g/birth': stance('Benefits after acquiring citizenship',
    'You treat naturalized and birth citizenship as equivalent for access to government benefits.',
    'You do not endorse equal benefit eligibility on citizenship alone in this comparison.'),
  'CU-06/Clarify/2/Conditions': themes('Care obligations you would legally enforce', {
    aid: 'emergency aid to others', support: 'responsibility for dependents', religious: 'religious duties', waste: 'resource stewardship',
  }),
  'O5.d/Common/1': themes('Other priorities in sentencing', {
    rehabilitation: 'helping someone change', prevention: 'reducing future harm', accountability: 'answering for the act', denunciation: 'public condemnation', none: 'the goals excluded from this list or a different goal',
  }),
  'SO-01/Clarify/1': choice('The legal limit on abortion on request', {
    six: 'You place the cutoff during the earliest weeks.',
    twelve: 'You place the cutoff in the earlier part of pregnancy.',
    eighteen: 'You use a fixed cutoff extending beyond the first twelve weeks.',
    twentyfour: 'You use a fixed cutoff extending beyond eighteen weeks.',
    later: 'You allow abortion on request past twenty-four weeks under a later fixed cutoff.',
    viability: 'You use a case-specific threshold instead of a fixed number of weeks.',
    other: 'You would use a standard outside the listed week ranges and viability option.',
  }),
  'SO-02/Repair/Safeguards': themes('Safeguards for assisted dying', {
    second: 'independent clinical review', capacity: 'decision-making capacity', waiting: 'time for reconsideration', written: 'a record of consent', alternatives: 'awareness of other care', none: 'access without added procedural requirements',
  }),
  'SO-08/Explore/1': choice('Penalty for peaceful refusal to leave', {
    milder: 'You favor leniency compared with the specified fine.',
    same: 'You accept the specified financial penalty for peaceful refusal.',
    harsher: 'You favor more than the specified financial penalty for peaceful refusal.',
    other: 'You would change the type of penalty without specifying greater or lesser severity.',
  }, 'S3.e'),
  'SO-08/D07b/other-severity': choice('Severity of punishment for burglary', {
    milder: 'You would reduce severity from the stated twelve-month custodial benchmark.',
    same: 'You use the stated custodial benchmark as an appropriate level of severity.',
    harsher: 'You want a greater penalty than the stated custodial benchmark.',
  }, 'SO-08'),
  'SO-09/Common/1/Conditions': themes('Exceptions for owning a handgun at home', gunExceptions),
  'SO-09/Clarify/1/Conditions': themes('Exceptions for carrying a handgun in public', gunExceptions),
  'SO-09/Repair/HomeLicense': themes('Terms of a home handgun license', gunLicense),
  'SO-09/Repair/CarryLicense': themes('Terms of a public handgun carry license', gunLicense),
  'G4a.a/Clarify/1': themes('Who has veto power over shared policy goals', {
    voters: 'direct electoral consent', representatives: 'representative approval', experts: 'expert concurrence', none: 'a decision without a unilateral veto',
  }),
  'G6.c/Clarify/1': themes('What a national majority cannot overrule', {
    rights: 'constitutional rights', legislature: 'representative checks', veto: 'an independent veto',
  }),
  'S1.d.body/Common/1/Detail': stance('Mandatory medical intervention for a competent adult',
    'You would require doctors to intervene when an informed adult refuses the transfusion.',
    'You would not make intervention compulsory here. This leaves the permission question separate.'),
  'S1.d.labor/Common/1/Detail': stance('Compulsory work in a flood emergency',
    'You would make compelled relief work a duty of government under the stated emergency.',
    'You do not make compulsion a duty here, even in the stated emergency.'),
  'S1.e/Common/1/Priority': themes('Which kinds of freedom prevail in a conflict', {
    interference: 'freedom from interference', opportunity: 'the usable ability to exercise a right', independence: 'freedom from arbitrary power', depends: 'context rather than a fixed ranking',
  }),
  'S1.f/Clarify/1': choice('Road funding and the limits of government', {
    within: 'You justify tax-funded roads inside the protective role already given to government.',
    exception: 'You treat roads as a specific exception to an otherwise narrower role.',
    revise: 'The road case leads you to reconsider the general limit on government.',
    withdraw: 'You would reconsider allowing road taxes to preserve the general limit.',
    unresolved: 'You retain the limit and the proposed road tax, leaving their relationship open.',
  }),
  'S1.f/Common/4/Duty': duty('Public roads as a duty', 'collecting taxes to fund roads'),
  'S1.f/Explore/1/Duty': duty('Private-school math standards as a duty', 'setting minimum math standards'),
  'S1.f/Explore/2/Duty': duty('Mandatory pension contributions as a duty', 'requiring public pension contributions from workers with private savings'),
  'S3.b/Cases/1': stance('Broad message searches in routine policing',
    'You allow blanket searches in a routine case without individual grounds for suspicion.',
    'Ordinary investigative benefit is insufficient for you to allow this blanket search.'),
  'S3.b/Cases/2': stance('Broad message searches after a credible warning',
    'The imminent threat can justify a blanket search for you in this case.',
    'You maintain a limit on blanket searches even with a credible warning of imminent attack.'),
  'S3.c/Common/1/Conditions': themes('Grounds for formal exceptions to laws', {
    emergency: 'physical safety', hardship: 'severe personal burden', error: 'correcting an error', public: 'a compelling collective benefit',
  }),
  'S3.d/Explore/1': stance('Physical force to enforce a contract',
    'You allow private physical restraint to enforce this agreement without fraud.',
    'You draw a line at physical restraint for an ordinary breach of contract.'),
  'S3.e/Common/2': choice('Jail for peaceful refusal of a police order', {
    favor: 'You accept a custodial penalty in this case even though nobody was harmed.',
    reject: 'You draw a limit on custody in this case of peaceful refusal.',
  }),
  'S4.c/Common/1/Conditions': themes('Grounds for restricting a harmless lifestyle choice', {
    custom: 'local tradition', faith: 'religious norms', morals: 'prevailing public morality', visibility: 'whether the conduct is visible to others',
  }),
  'S5a.c/Clarify/1': stance('Disqualifying an election winner for their beliefs',
    'You allow an independent authority to overrule electoral choice for this reason alone.',
    'You keep political disagreement separate from grounds for invalidating an election result.'),
  'S5b.a/Common/1/Conditions': themes('When a president could override the legislature', executiveOverride),
  'S5b.a/Common/2/Conditions': themes('When a president could override a final court ruling', executiveOverride),
  'S5b.e/Clarify/1': stance('Automatic end of emergency powers',
    'You require a separate act of authorization for powers to remain in force past the deadline.',
    'You do not require an automatic end at the deadline on these terms.'),
  'S5b.f/Common/1/Conditions': themes('Grounds for appealing a permit decision', {
    error: 'accuracy', law: 'legality', bias: 'impartiality', process: 'procedural fairness', new: 'reconsideration in light of new facts',
  }),
  'T1': choice('Rescuing jobs at the cost of ambulance coverage', {
    make_loan: 'Preserving jobs takes precedence over the temporary loss of ambulance coverage in this recovery scenario.',
    keep_ambulances: 'You protect ambulance coverage when a viable firm rescue would require reducing that service.',
  }, 'EC-14'),
  'T2': choice('Current tenants and future housing supply', {
    cap_rents: 'You put immediate housing stability ahead of the projected loss of future supply in this case.',
    leave_rents_uncapped: 'You protect future supply in this case despite the immediate pressure on tenants.',
  }, 'EC-10'),
  'T5': choice('Admitting evidence obtained in an illegal search', {
    admit_evidence: 'The risk of acquittal outweighs the remedy of excluding unlawfully obtained evidence in this case.',
    exclude_evidence: 'You enforce the search restriction through exclusion even where that may lead to acquittal.',
  }, 'S3.b'),
  'T7': choice('Overriding a family’s medical refusal to save a child', {
    order_transfusion: 'You prioritize the child’s survival over the family’s religious refusal in this case.',
    respect_family_decision: 'You give the family’s decision priority here even with the child’s life at stake.',
  }, 'S1.d.body'),
  'T8': choice('Route limits on a peaceful march', {
    original_route: 'You let the group choose the location even when a similarly visible route would reduce the disruption.',
    alternate_route: 'You allow the march while moving it to an equally visible route. Your limit concerns the route.',
  }, 'S2.c'),
  'T9': choice('Court protection for a religious minority', {
    overturn_rule: 'You would enforce religious freedom against the local majority in this case.',
    uphold_rule: 'You would let the local majority’s vote stand in this case despite the religious exclusion.',
  }, 'G6.c'),
  'T10': choice('Local refusal and wider benefits from cleaner power', {
    build_power_line: 'You let substantial benefits outside the town override local refusal in this case.',
    respect_town_vote: 'You give residents the final decision even when a larger public would benefit from construction.',
  }, 'G1.c'),
  'T11': choice('Confidentiality and exposing unlawful conduct', {
    disclose_records: 'Exposing the agency’s conduct outweighs legal confidentiality after formal review has failed.',
    withhold_records: 'You preserve legal confidentiality even after a formal review fails to expose wrongdoing.',
  }, 'S1.b'),
  'T12': choice('Allocating a scarce medical school place', {
    better_academic_record: 'You use stronger academic performance to break the tie despite the local need for a doctor.',
    serve_county: 'You give projected public service greater weight than the academic gap between qualified applicants.',
  }, 'EC-09'),
  'T13': choice('Hiring when loyalty and qualifications diverge', {
    hire_brother: 'You give a family obligation enough weight to outweigh the qualification gap in this hire.',
    hire_stranger: 'The qualification gap outweighs the family obligation when you make this hire.',
  }, 'BE-02'),
  'T14': choice('Farmworker visas and existing wages', {
    increase_visas: 'You accept the projected wage loss in this case given the benefits to incoming workers and farms.',
    keep_current_limit: 'You reject the expansion given the projected wage loss despite its benefits to migrants and farms.',
  }, 'BE-07'),
  'W2a.c/Clarify/1': stance('Sending troops when a defensive ally is losing',
    'Your commitment to an attacked ally can extend to fighting after other aid proves insufficient.',
    'You stop short of sending troops when indirect assistance to an attacked ally falls short.'),
  'W2b.b/Clarify/1': stance('Stopping mass killing without UN approval',
    'You allow unilateral protection of civilians after the international authorization route fails.',
    'You do not grant unilateral authorization under the stated conditions, despite the protection objective.', 'W2b.b'),
  'W2b.c/Common/2/Detail': stance('A duty to use force under the stated conditions',
    'Your position makes intervention an obligation in this case, beyond permitting it.',
    'Your position does not require intervention even where you would permit it.'),
  'W2b.c/D07g/negotiation': stance('Trying negotiations before force',
    'You usually put talks first. This establishes a preferred sequence and leaves exceptions open.',
    'You do not adopt trying talks first as a general preference on the terms given.'),
  'NEW/repair-neighborhood': choice('Who receives repair for discriminatory underpayment', {
    none: 'You do not seek payment as the remedy for this past harm.',
    living: 'You limit payment to surviving people who directly experienced the harm.',
    descendants: 'You recognize a claim that can pass from the affected owners to their children.',
    community: 'You extend the remedy to the present-day community beyond affected families.',
    underpaid: 'You define eligibility by demonstrable financial harm across racial groups.',
    other: 'You would apply a standard outside the listed approaches to compensation.',
  }, 'C4b.a'),
  'NEW/flood-town': choice('Flood protection and habitat preservation', {
    wall: 'You put keeping every household in place first, accepting downstream habitat loss.',
    wetland: 'You protect the wetland and accept that some households will continue to face flood risk.',
    buyout: 'You preserve the floodplain and remove the risk to households there through funded relocation.',
    none: 'You decline the listed ways of balancing housing, relocation and the wetland.',
  }, 'EN-01'),
  'NEW/home-buyers': choice('Limits on investor-owned homes', {
    none: 'You leave investment firms free to compete in this housing market.',
    tax: 'You favor a financial disincentive while preserving investor access to the market.',
    cap: 'You limit concentrated ownership directly while allowing some investment.',
    ban: 'You exclude large firms from buying family homes in the stated market.',
    other: 'You prefer a different approach to investor purchases.',
  }, 'EC-01'),
  'NEW/last-store': choice('Small business protection when a chain is cheaper', {
    allow: 'You leave entry open when protecting the local store would have a cost to competition.',
    'tax-break': 'You protect the local store through support while leaving the new entrant free to open.',
    'size-cap': 'You permit competition subject to a limit on the entrant’s scale.',
    refuse: 'You accept foregoing the lower prices to protect the existing local store in this case.',
    other: 'You prefer a different balance between retail competition and preserving the local store.',
  }, 'EC-25'),
  'NEW/face-cameras': choice('Scope of facial recognition in public', {
    yes: 'You accept surveillance of bystanders for ordinary wanted-person detection in this case.',
    erase: 'Your permission depends on quick deletion of information about bystanders.',
    targeted: 'You reserve the technology for a time-limited search for a dangerous person.',
    no: 'You do not give this proposed blanket technology a public-safety exception.',
  }, 'S3.b'),
  'NEW/loan-program': choice('Rights after an automated loan denial', {
    none: 'You leave the bank’s existing discretion in place even when the decision is hard to explain.',
    disclosure: 'You require notice of automation without requiring the lender to reopen the decision.',
    review: 'You add a human path for reconsideration.',
    explanation: 'You make a checkable explanation a condition of using this technology.',
    other: 'You would add a different protection or form of review.',
  }, 'S5b.f'),
  'NEW/top-tax': choice('Tax on the second million dollars of income', {
    zero: 'You set no federal income tax on this additional million.',
    quarter: 'You keep the public share to about a quarter of this additional income.',
    third: 'You set the public share around a third of this additional income.',
    half: 'You split this additional income roughly equally between taxpayer and federal revenue.',
    'three-quarters': 'You assign at least three quarters of this additional income to federal revenue.',
  }, 'EC-16'),
  'NEW/ally-starts-war': choice('How far an alliance extends when the ally starts a war', {
    troops: 'You extend the commitment to direct combat even when the ally started the war.',
    weapons: 'You extend the commitment to arms but stop short of sending troops in this case.',
    talks: 'You keep a diplomatic role while withholding military assistance.',
    nothing: 'You would take no action in this case without choosing to end the alliance.',
    'end-treaty': 'Starting this war is enough for you to terminate the alliance itself.',
  }, 'W2a.c'),
  'NEW/duty-own-government': choice('Moral duty under your own government', {
    all: 'You recognize a general duty toward the government where you live, including when compliance is private.',
    unjust: 'You recognize a duty under your own government subject to an exception for serious injustice.',
    'not-earned': 'You deny a present duty under your own government while leaving the possibility open for other governments.',
    impossible: 'You view a general moral duty to obey as something no government can earn.',
    other: 'You use conditions outside the listed views of what your own government may claim.',
  }, 'S1.b'),
  'NEW/duty-abusive-government': choice('Moral duty under an abusive government', {
    all: 'You retain a duty to obey ordinary laws even after the government jails critics and cancels elections.',
    protective: 'You retain obligations grounded in protecting others when the government itself is abusive.',
    lost: 'You treat rights violations as capable of extinguishing an otherwise possible duty.',
    none: 'Your answer denies a general right to obedience for any government.',
    other: 'You would draw another line around ordinary laws under an abusive government.',
  }, 'S1.b'),
}

const rules3 = once((): Rules => ({ ...Object.fromEntries(Object.entries(rules).filter(([slot]) => !results().cut.has(slot))), ...results().notes }))
const noteSets: Record<NonNullable<Edition['notes']>, Rules> = { 'cases-2': rules, get 'cases-3'() { return rules3() } }

export type ApplicationReading = { slot: string; topic: string; title: string; text: string }

export function applicationReadings(answers: Answers, edition?: string): ApplicationReading[] {
  const notes = editionOf(edition).notes
  if (!notes) return []
  return Object.entries(noteSets[notes]).flatMap(([slot, rule]) => {
    const answer = answers[slot]
    const text = answer === undefined ? undefined : rule.interpret(answer)
    return text ? [{slot, topic: rule.topic ?? slot.split('/')[0], title: rule.title, text}] : []
  })
}

/** The topic each note belongs to. */
const topicsOf = (set: Rules): Record<string, string> => Object.fromEntries(
  Object.entries(set).map(([slot, rule]) => [slot, rule.topic ?? slot.split('/')[0]]),
)
export const applicationTopics = topicsOf(rules)
const topics3 = once(() => topicsOf(rules3()))
const topicSets: Record<NonNullable<Edition['notes']>, Record<string, string>> = { 'cases-2': applicationTopics, get 'cases-3'() { return topics3() } }
/** An edition without notes has always been reported under the topics of the first set, so it keeps them. */
export const noteTopicsFor = (edition?: string) => topicSets[editionOf(edition).notes ?? 'cases-2']
