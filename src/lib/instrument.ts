// Polyaxis v2.0 constructs: 11 core axes and 7 style facets. Relative to
// v1: C10 Moral Epistemology was split into C10 Moral Objectivity and
// C11 Value Structure; F4 Decision Authority was split into F4 Democratic
// Constraint, F5 Epistemic Authority, and F6 Democratic Mediation; and
// Force & Peace moved from the core-tier F5 slot to F7. Because the F5
// id changed meaning, v1 and v2 results are not comparable; stored
// results carry bank_version to keep the eras separate.
export const AXES = {
  C1: { id: "C1", name: "Economic Coordination", pole_negative: "State-Directed", pole_positive: "Market-Directed" },
  C2: { id: "C2", name: "Distribution & Property", pole_negative: "Redistributionist", pole_positive: "Property-Rights" },
  C3: { id: "C3", name: "Liberty & Public Order", pole_negative: "Security/Order", pole_positive: "Civil Liberties" },
  C4: { id: "C4", name: "Territorial Authority", pole_negative: "Centralized", pole_positive: "Localized" },
  C5: { id: "C5", name: "Cultural Continuity", pole_negative: "Traditionalist", pole_positive: "Progressivist" },
  C6: { id: "C6", name: "Scope of Obligation", pole_negative: "Particularist", pole_positive: "Universalist" },
  C7: { id: "C7", name: "Sovereignty Scope", pole_negative: "Sovereigntist", pole_positive: "Integrationist" },
  C8: { id: "C8", name: "Technology Orientation", pole_negative: "Tech-Cautious", pole_positive: "Tech-Accelerative" },
  C9: { id: "C9", name: "Ecological Moral Standing", pole_negative: "Anthropocentric", pole_positive: "Ecocentric" },
  C10: { id: "C10", name: "Moral Objectivity", pole_negative: "Moral Objectivist", pole_positive: "Moral Contextualist" },
  C11: { id: "C11", name: "Value Structure", pole_negative: "Moral Monist", pole_positive: "Value Pluralist" },
  F1: { id: "F1", name: "Change Strategy", pole_negative: "Gradualist", pole_positive: "Transformative", is_facet: true },
  F2: { id: "F2", name: "Institutional Confidence", pole_negative: "Trusting", pole_positive: "Skeptical", is_facet: true },
  F3: { id: "F3", name: "Justice Style", pole_negative: "Retributive", pole_positive: "Restorative", is_facet: true },
  F4: { id: "F4", name: "Democratic Constraint", pole_negative: "Majoritarian", pole_positive: "Constitutionalist", is_facet: true },
  F5: { id: "F5", name: "Epistemic Authority", pole_negative: "Popular/Elected Judgment", pole_positive: "Expert Delegation", is_facet: true },
  F6: { id: "F6", name: "Democratic Mediation", pole_negative: "Direct Democracy", pole_positive: "Representative Deliberation", is_facet: true },
  F7: { id: "F7", name: "Force & Peace", pole_negative: "Dove", pole_positive: "Hawk", is_facet: true }
} as const

export type AxisId = keyof typeof AXES


export type FlavorArchetype = {
  id: string
  name: string
  description: string
  color: string
  rationale: string
  interpretation: string
  sources: (keyof typeof import('./archetype-sources').references)[]
  components: { axis: AxisId; direction: 1 | -1 | 0; weight: number }[]
}

export const FLAVOR_ARCHETYPES: FlavorArchetype[] = [
  {
    id: "revolutionary_socialist", name: "Revolutionary Socialist", color: "#D32F2F",
    description: "Wants structural change to reduce economic inequality.",
    rationale: "Public coordination and distrust of incumbent institutions can support a break with capitalism. The survey cannot establish collective ownership or revolutionary tactics.",
    interpretation: "Worker-led transformation combines centralized production, a break with inherited norms, cross-border class solidarity and popular control.",
    sources: ["soc","left","dem"],
    components: [
      { axis: "C2", direction: -1, weight: 1 },
      { axis: "F1", direction: 1, weight: 1 },
      { axis: "C1", direction: -1, weight: 0.5 },
      { axis: "F2", direction: 1, weight: 0.5 },
      { axis: "C4", direction: -1, weight: 0.25 },
      { axis: "C5", direction: 1, weight: 0.25 },
      { axis: "C6", direction: 1, weight: 0.25 },
      { axis: "F5", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "social_democrat", name: "Social Democrat", color: "#E91E63",
    description: "Pursues economic equality through gradual democratic reform.",
    rationale: "Public provision, representative government and broad social guarantees support this welfare-state variant. Market exchange remains compatible with it.",
    interpretation: "International social democracy adds civil freedoms, international cooperation, rights protections and military restraint.",
    sources: ["soc","sd","dem","sd2","law"],
    components: [
      { axis: "C2", direction: -1, weight: 1 },
      { axis: "F1", direction: -1, weight: 1 },
      { axis: "C1", direction: -1, weight: 0.5 },
      { axis: "F6", direction: 1, weight: 0.5 },
      { axis: "C6", direction: 1, weight: 0.5 },
      { axis: "C3", direction: 1, weight: 0.25 },
      { axis: "C7", direction: 1, weight: 0.25 },
      { axis: "F4", direction: 1, weight: 0.25 },
      { axis: "F7", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "libertarian_capitalist", name: "Libertarian Capitalist", color: "#FFC107",
    description: "Pairs free markets and strong property rights with personal liberty.",
    rationale: "Constitutional restraints and dispersed power can limit coercion. Neither entails a particular cultural outlook.",
    interpretation: "The nonaggression tradition extends equal liberty across groups, resists intervention abroad and scrutinizes state institutions.",
    sources: ["lib","law","state","lib2"],
    components: [
      { axis: "C1", direction: 1, weight: 1 },
      { axis: "C2", direction: 1, weight: 1 },
      { axis: "C3", direction: 1, weight: 1 },
      { axis: "F4", direction: 1, weight: 0.5 },
      { axis: "C4", direction: 1, weight: 0.5 },
      { axis: "C6", direction: 1, weight: 0.25 },
      { axis: "F7", direction: -1, weight: 0.25 },
      { axis: "F2", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "authoritarian_capitalist", name: "Authoritarian Capitalist", color: "#FF9800",
    description: "Combines market activity with political control.",
    rationale: "Private property and concentrated state power reinforce this market-oriented subtype. The survey cannot identify an authoritarian regime.",
    interpretation: "The developmental-state version favors national autonomy, expert administration, institutional confidence and domestic priorities.",
    sources: ["auth","nat","cent"],
    components: [
      { axis: "C1", direction: 1, weight: 1 },
      { axis: "C3", direction: -1, weight: 1 },
      { axis: "C2", direction: 1, weight: 0.5 },
      { axis: "C4", direction: -1, weight: 0.5 },
      { axis: "C7", direction: -1, weight: 0.25 },
      { axis: "F5", direction: 1, weight: 0.25 },
      { axis: "F2", direction: -1, weight: 0.25 },
      { axis: "C6", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "state_socialist", name: "State Socialist", color: "#B71C1C",
    description: "Favors centralized economic planning for egalitarian ends.",
    rationale: "Expert administration supports the planning model. Civil liberties remain open.",
    interpretation: "The public modernization version pursues broad provision and technical development through trusted public bodies and representative institutions.",
    sources: ["soc","stateS","sd2","dem"],
    components: [
      { axis: "C1", direction: -1, weight: 1 },
      { axis: "C2", direction: -1, weight: 1 },
      { axis: "C4", direction: -1, weight: 1 },
      { axis: "F5", direction: 1, weight: 0.5 },
      { axis: "C6", direction: 1, weight: 0.25 },
      { axis: "C8", direction: 1, weight: 0.25 },
      { axis: "F2", direction: -1, weight: 0.25 },
      { axis: "F6", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "establishment_progressive", name: "Establishment Progressive", color: "#2196F3",
    description: "Works through established institutions for gradual social reform.",
    rationale: "Economic fairness, equal treatment, legislation and expert administration reflect the reformist strand modeled here. Progressive movements differ on these means.",
    interpretation: "A rights-oriented reform agenda adds civil liberties, minority protection, criminal justice reform and international cooperation.",
    sources: ["progress","dem","cent","prog2","liberal"],
    components: [
      { axis: "C5", direction: 1, weight: 1 },
      { axis: "F2", direction: -1, weight: 1 },
      { axis: "F1", direction: -1, weight: 1 },
      { axis: "C2", direction: -1, weight: 0.5 },
      { axis: "C6", direction: 1, weight: 0.5 },
      { axis: "F6", direction: 1, weight: 0.5 },
      { axis: "F5", direction: 1, weight: 0.5 },
      { axis: "C3", direction: 1, weight: 0.25 },
      { axis: "F4", direction: 1, weight: 0.25 },
      { axis: "F3", direction: 1, weight: 0.25 },
      { axis: "C7", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "radical_progressive", name: "Radical Progressive", color: "#9C27B0",
    description: "Wants fundamental change in social norms and institutions.",
    rationale: "Redistribution, universal inclusion and opposition to existing institutions support this egalitarian variant. Rapid change alone has no cultural direction.",
    interpretation: "The green justice strand links civil freedoms, repair over punishment, peace and ecological protection.",
    sources: ["progress","soc","cos","prog2","greens"],
    components: [
      { axis: "C5", direction: 1, weight: 1 },
      { axis: "F1", direction: 1, weight: 1 },
      { axis: "C2", direction: -1, weight: 0.5 },
      { axis: "C6", direction: 1, weight: 0.5 },
      { axis: "F2", direction: 1, weight: 0.5 },
      { axis: "C3", direction: 1, weight: 0.25 },
      { axis: "F3", direction: 1, weight: 0.25 },
      { axis: "F7", direction: -1, weight: 0.25 },
      { axis: "C9", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "traditional_conservative", name: "Traditional Conservative", color: "#3F51B5",
    description: "Protects inherited practices and prefers incremental change.",
    rationale: "Special duties and confidence in established institutions can reinforce continuity. No market or military position is assumed.",
    interpretation: "An inherited constitutional order emphasizes local institutions, national independence, enduring standards and representative government.",
    sources: ["cons","comm","trad","dem"],
    components: [
      { axis: "C5", direction: -1, weight: 1 },
      { axis: "F1", direction: -1, weight: 1 },
      { axis: "C6", direction: -1, weight: 0.5 },
      { axis: "F2", direction: -1, weight: 0.5 },
      { axis: "C4", direction: 1, weight: 0.25 },
      { axis: "C7", direction: -1, weight: 0.25 },
      { axis: "C10", direction: -1, weight: 0.25 },
      { axis: "F6", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "reactionary", name: "Reactionary", color: "#1A237E",
    description: "Seeks sweeping change to restore an older social order.",
    rationale: "Distrust of current institutions and ties to inherited communities support restoration. The survey cannot tell which past order someone favors.",
    interpretation: "The order-centered restoration variant pairs national independence with fixed, unified moral authority and public order.",
    sources: ["reaction","cons","trad","moral"],
    components: [
      { axis: "C5", direction: -1, weight: 1 },
      { axis: "F1", direction: 1, weight: 1 },
      { axis: "F2", direction: 1, weight: 0.5 },
      { axis: "C6", direction: -1, weight: 0.5 },
      { axis: "C7", direction: -1, weight: 0.25 },
      { axis: "C10", direction: -1, weight: 0.25 },
      { axis: "C11", direction: -1, weight: 0.25 },
      { axis: "C3", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "populist_nationalist", name: "Populist Nationalist", color: "#FF5722",
    description: "Places national self-rule and duties to compatriots above elites.",
    rationale: "Majority rule, popular control and direct voting support this version of popular sovereignty. Nationalism alone does not imply them.",
    interpretation: "The law-and-order strand defends inherited customs through stronger national enforcement.",
    sources: ["pop","nat","dem","trad"],
    components: [
      { axis: "C7", direction: -1, weight: 1 },
      { axis: "C6", direction: -1, weight: 1 },
      { axis: "F2", direction: 1, weight: 1 },
      { axis: "F4", direction: -1, weight: 0.5 },
      { axis: "F5", direction: -1, weight: 0.5 },
      { axis: "F6", direction: -1, weight: 0.5 },
      { axis: "C5", direction: -1, weight: 0.25 },
      { axis: "C3", direction: -1, weight: 0.25 },
      { axis: "C4", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "cosmopolitan_liberal", name: "Cosmopolitan Liberal", color: "#00BCD4",
    description: "Extends individual freedoms and equal concern across borders.",
    rationale: "Rights against majorities and room for competing values support a pluralist liberal variant. Foreign intervention is left open.",
    interpretation: "Inclusive liberal democracy favors cultural openness, representative government and justice focused on reintegration.",
    sources: ["cos","law","moral","liberal","global","rest"],
    components: [
      { axis: "C6", direction: 1, weight: 1 },
      { axis: "C7", direction: 1, weight: 1 },
      { axis: "C3", direction: 1, weight: 1 },
      { axis: "F4", direction: 1, weight: 0.5 },
      { axis: "C11", direction: 1, weight: 0.5 },
      { axis: "C5", direction: 1, weight: 0.25 },
      { axis: "F6", direction: 1, weight: 0.25 },
      { axis: "F3", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "civic_nationalist", name: "Civic Nationalist", color: "#607D8B",
    description: "Pairs national self-government with equal civic standing.",
    rationale: "Civil freedoms and constitutional rights support inclusive membership. Universal treatment only approximates civic equality. Citizenship criteria are unmeasured.",
    interpretation: "A constitutional civic nation relies on representatives, trust in shared institutions and room for different ways of life.",
    sources: ["nat","law","dem","moral"],
    components: [
      { axis: "C7", direction: -1, weight: 1 },
      { axis: "C6", direction: 1, weight: 1 },
      { axis: "F4", direction: 1, weight: 0.5 },
      { axis: "C3", direction: 1, weight: 0.5 },
      { axis: "F6", direction: 1, weight: 0.25 },
      { axis: "F2", direction: -1, weight: 0.25 },
      { axis: "C11", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "techno_optimist", name: "Techno-Optimist", color: "#4CAF50",
    description: "Favors rapid innovation led by markets.",
    rationale: "Transformative change reinforces this entrepreneurial variant. Other kinds of optimism can coexist with public planning.",
    interpretation: "The entrepreneurial abundance variant highlights private investment, freedom to experiment, distrust of gatekeepers and human material gains.",
    sources: ["techopt","tech","lib"],
    components: [
      { axis: "C8", direction: 1, weight: 1 },
      { axis: "C1", direction: 1, weight: 1 },
      { axis: "F1", direction: 1, weight: 0.5 },
      { axis: "C2", direction: 1, weight: 0.25 },
      { axis: "C3", direction: 1, weight: 0.25 },
      { axis: "F2", direction: 1, weight: 0.25 },
      { axis: "C9", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "techno_skeptic", name: "Techno-Skeptic", color: "#795548",
    description: "Prefers cautious, incremental adoption of technology.",
    rationale: "Public oversight supports this democratic precautionary variant. The pacing measure is broader than technology. No cultural or economic position is assumed.",
    interpretation: "Rights-based precaution emphasizes privacy, legal safeguards, equal protection and ecological risks.",
    sources: ["tech","dem","digital","env","law"],
    components: [
      { axis: "C8", direction: -1, weight: 1 },
      { axis: "F1", direction: -1, weight: 1 },
      { axis: "F5", direction: -1, weight: 0.5 },
      { axis: "C3", direction: 1, weight: 0.25 },
      { axis: "F4", direction: 1, weight: 0.25 },
      { axis: "C6", direction: 1, weight: 0.25 },
      { axis: "C9", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "deep_ecologist", name: "Deep Ecologist", color: "#1B5E20",
    description: "Seeks fundamental change to protect nature for its own sake.",
    rationale: "Precaution can support protection from technological risks. Ecological commitments need not entail rejection of innovation.",
    interpretation: "Participatory green politics connects local action and direct participation with wider solidarity, nonviolence and redistribution.",
    sources: ["env","tech","greens","state"],
    components: [
      { axis: "C9", direction: 1, weight: 1 },
      { axis: "F1", direction: 1, weight: 1 },
      { axis: "C8", direction: -1, weight: 0.5 },
      { axis: "C4", direction: 1, weight: 0.25 },
      { axis: "F6", direction: -1, weight: 0.25 },
      { axis: "C6", direction: 1, weight: 0.25 },
      { axis: "F7", direction: -1, weight: 0.25 },
      { axis: "C2", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "green_reformist", name: "Green Reformist", color: "#66BB6A",
    description: "Pursues environmental protection through incremental reform.",
    rationale: "Trust in institutions and international cooperation support negotiated reform. Nature scores only approximate policy preferences.",
    interpretation: "The negotiated transition variant uses representative institutions and scientific advice to share ecological costs fairly.",
    sources: ["env","climate","intl","greens","cent"],
    components: [
      { axis: "C9", direction: 1, weight: 1 },
      { axis: "F1", direction: -1, weight: 1 },
      { axis: "F2", direction: -1, weight: 0.5 },
      { axis: "C7", direction: 1, weight: 0.5 },
      { axis: "C6", direction: 1, weight: 0.25 },
      { axis: "F6", direction: 1, weight: 0.25 },
      { axis: "F5", direction: 1, weight: 0.25 },
      { axis: "C2", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "eco_sovereigntist", name: "Eco-Sovereigntist", color: "#2E7D32",
    description: "Pairs ecological protection with national control over environmental decisions.",
    rationale: "Special duties to a national community can reinforce stewardship. National and local authority can coexist.",
    interpretation: "Local stewardship within a sovereign nation favors regional control, inherited practices, caution and community judgment.",
    sources: ["climate","nat","env","local","cons","tech"],
    components: [
      { axis: "C9", direction: 1, weight: 1 },
      { axis: "C7", direction: -1, weight: 1 },
      { axis: "C6", direction: -1, weight: 0.5 },
      { axis: "C4", direction: 1, weight: 0.25 },
      { axis: "C5", direction: -1, weight: 0.25 },
      { axis: "C8", direction: -1, weight: 0.25 },
      { axis: "F5", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "communitarian_conservationist", name: "Communitarian Conservationist", color: "#33691E",
    description: "Grounds conservation in local stewardship and duties to a community.",
    rationale: "Inherited practices can sustain stewardship. Cultural traditionalism is only a secondary indicator.",
    interpretation: "Community stewardship emphasizes resident participation, lay judgment, precaution and gradual change.",
    sources: ["env","local","comm","state","greens","cons"],
    components: [
      { axis: "C9", direction: 1, weight: 1 },
      { axis: "C6", direction: -1, weight: 1 },
      { axis: "C4", direction: 1, weight: 1 },
      { axis: "C5", direction: -1, weight: 0.5 },
      { axis: "F6", direction: -1, weight: 0.25 },
      { axis: "F5", direction: -1, weight: 0.25 },
      { axis: "C8", direction: -1, weight: 0.25 },
      { axis: "F1", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "eco_capitalist", name: "Eco-Capitalist", color: "#00897B",
    description: "Favors market solutions that protect nature.",
    rationale: "Innovation and property rights support this green enterprise variant. Green growth alone need not imply intrinsic value for nature.",
    interpretation: "The green growth variant favors cross-border standards, phased reform and expert guidance.",
    sources: ["eco","env","lib","climate","cent"],
    components: [
      { axis: "C9", direction: 1, weight: 1 },
      { axis: "C1", direction: 1, weight: 1 },
      { axis: "C8", direction: 1, weight: 0.5 },
      { axis: "C2", direction: 1, weight: 0.5 },
      { axis: "C7", direction: 1, weight: 0.25 },
      { axis: "F1", direction: -1, weight: 0.25 },
      { axis: "F5", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "anthropocentric_developer", name: "Anthropocentric Developer", color: "#FF9800",
    description: "Prioritizes human benefits and technological development.",
    rationale: "Human-centered conservation is possible. Development can be private or public, with a public investment model used here.",
    interpretation: "Public infrastructure modernization uses national coordination and expert-led structural investment for widely shared human gains.",
    sources: ["env","tech","stateS","cent","cos"],
    components: [
      { axis: "C9", direction: -1, weight: 1 },
      { axis: "C8", direction: 1, weight: 1 },
      { axis: "C1", direction: -1, weight: 0.25 },
      { axis: "C4", direction: -1, weight: 0.25 },
      { axis: "F5", direction: 1, weight: 0.25 },
      { axis: "F1", direction: 1, weight: 0.25 },
      { axis: "C6", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "punitive_authoritarian", name: "Punitive Authoritarian", color: "#37474F",
    description: "Prioritizes public order and punishment over liberty and repair.",
    rationale: "Central enforcement reinforces this version. Retribution alone says little about how power is distributed.",
    interpretation: "The majoritarian law-and-order variant defends customary community obligations through voter-led enforcement with fewer judicial restraints.",
    sources: ["pun","state","pop"],
    components: [
      { axis: "C3", direction: -1, weight: 1 },
      { axis: "F3", direction: -1, weight: 1 },
      { axis: "C4", direction: -1, weight: 0.5 },
      { axis: "C5", direction: -1, weight: 0.25 },
      { axis: "C6", direction: -1, weight: 0.25 },
      { axis: "F4", direction: -1, weight: 0.25 },
      { axis: "F5", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "restorative_libertarian", name: "Restorative Libertarian", color: "#8BC34A",
    description: "Combines personal liberty with repairing harm through justice.",
    rationale: "Limits on coercive majorities support the liberty component. Restorative justice implies no economic program.",
    interpretation: "Community-led repair combines local participation, respect for different values and a wider preference for nonviolence.",
    sources: ["rest","lib","law","rest2","moral","pac"],
    components: [
      { axis: "C3", direction: 1, weight: 1 },
      { axis: "F3", direction: 1, weight: 1 },
      { axis: "F4", direction: 1, weight: 0.5 },
      { axis: "C4", direction: 1, weight: 0.25 },
      { axis: "F6", direction: -1, weight: 0.25 },
      { axis: "C11", direction: 1, weight: 0.25 },
      { axis: "F7", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "localist_communitarian", name: "Localist Communitarian", color: "#8D6E63",
    description: "Places local authority and community obligations first.",
    rationale: "Direct participation and inherited practices can sustain local self-rule. Neither is essential to community membership.",
    interpretation: "This version favors ordinary residents over specialists, gradual change and different local ways of life.",
    sources: ["local","state","comm","dem","moral"],
    components: [
      { axis: "C4", direction: 1, weight: 1 },
      { axis: "C6", direction: -1, weight: 1 },
      { axis: "F6", direction: -1, weight: 0.5 },
      { axis: "C5", direction: -1, weight: 0.5 },
      { axis: "F5", direction: -1, weight: 0.25 },
      { axis: "F1", direction: -1, weight: 0.25 },
      { axis: "C11", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "centralist_universalist", name: "Centralist Universalist", color: "#5C6BC0",
    description: "Uses common national standards to secure equal treatment.",
    rationale: "Constitutional protections support uniform rights. Economic planning and policing are separate choices.",
    interpretation: "The equal-citizenship version uses social guarantees and civil rights administered through national legislation and professional expertise.",
    sources: ["state","law","cos","global","sd2","cent"],
    components: [
      { axis: "C4", direction: -1, weight: 1 },
      { axis: "C6", direction: 1, weight: 1 },
      { axis: "F4", direction: 1, weight: 0.5 },
      { axis: "C2", direction: -1, weight: 0.25 },
      { axis: "C3", direction: 1, weight: 0.25 },
      { axis: "F6", direction: 1, weight: 0.25 },
      { axis: "F5", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "moral_absolutist", name: "Moral Absolutist", color: "#7E57C2",
    description: "Sees one objective moral framework as binding.",
    rationale: "Equal application supports this universal-rule variant. Objectivity alone does not establish one overriding value or exceptionless rules.",
    interpretation: "The nonviolence version treats conscience, rights and refusal of force as binding, extending restraint to punishment.",
    sources: ["obj","moral","pac","global","law"],
    components: [
      { axis: "C10", direction: -1, weight: 1 },
      { axis: "C11", direction: -1, weight: 1 },
      { axis: "C6", direction: 1, weight: 0.5 },
      { axis: "C3", direction: 1, weight: 0.25 },
      { axis: "F4", direction: 1, weight: 0.25 },
      { axis: "F7", direction: -1, weight: 0.25 },
      { axis: "F3", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "moral_pluralist", name: "Moral Pluralist", color: "#AB47BC",
    description: "Protects freedom to live by several potentially competing values.",
    rationale: "This is a civil-liberties interpretation of political pluralism. Minority protections reinforce it. Objective moral beliefs remain compatible.",
    interpretation: "Pluralist federalism accepts cultural change and equal standing through elected institutions with room for local variation.",
    sources: ["moral","law","obj","dem","state"],
    components: [
      { axis: "C11", direction: 1, weight: 1 },
      { axis: "C3", direction: 1, weight: 1 },
      { axis: "F4", direction: 1, weight: 0.5 },
      { axis: "C5", direction: 1, weight: 0.25 },
      { axis: "C6", direction: 1, weight: 0.25 },
      { axis: "F6", direction: 1, weight: 0.25 },
      { axis: "C4", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "anti_establishment_left", name: "Anti-Establishment Left", color: "#C62828",
    description: "Challenges established power in pursuit of greater economic equality.",
    rationale: "Structural reform, public coordination and popular control support this economic left variant. Anti-elite sentiment alone has no economic direction.",
    interpretation: "The participatory left adds direct democracy, inclusive solidarity and civil liberties.",
    sources: ["soc","pop","dem","prog2"],
    components: [
      { axis: "C2", direction: -1, weight: 1 },
      { axis: "F2", direction: 1, weight: 1 },
      { axis: "F1", direction: 1, weight: 0.5 },
      { axis: "C1", direction: -1, weight: 0.5 },
      { axis: "F5", direction: -1, weight: 0.5 },
      { axis: "F6", direction: -1, weight: 0.25 },
      { axis: "C6", direction: 1, weight: 0.25 },
      { axis: "C3", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "anti_establishment_right", name: "Anti-Establishment Right", color: "#BF360C",
    description: "Challenges established power in defense of traditional norms.",
    rationale: "A disruptive style, national control, special duties and popular authority support this cultural right variant. Market policy is open.",
    interpretation: "The local populist strand favors direct majority votes and decentralized power.",
    sources: ["cons","pop","nat","state"],
    components: [
      { axis: "C5", direction: -1, weight: 1 },
      { axis: "F2", direction: 1, weight: 1 },
      { axis: "F1", direction: 1, weight: 0.5 },
      { axis: "C7", direction: -1, weight: 0.5 },
      { axis: "C6", direction: -1, weight: 0.5 },
      { axis: "F5", direction: -1, weight: 0.5 },
      { axis: "F6", direction: -1, weight: 0.25 },
      { axis: "F4", direction: -1, weight: 0.25 },
      { axis: "C4", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "technocratic_centrist", name: "Technocratic Centrist", color: "#78909C",
    description: "Prefers expert-led incremental change and moderate economic positions.",
    rationale: "Institutional trust and representative oversight support this variant. Economic moderation requires measured middle scores on both economic axes.",
    interpretation: "The international policy-management version favors coordinated national standards, technical modernization and international institutions.",
    sources: ["cent","dem","digital","intl"],
    components: [
      { axis: "F5", direction: 1, weight: 1 },
      { axis: "F1", direction: -1, weight: 1 },
      { axis: "C1", direction: 0, weight: 1 },
      { axis: "C2", direction: 0, weight: 1 },
      { axis: "F2", direction: -1, weight: 0.5 },
      { axis: "F6", direction: 1, weight: 0.5 },
      { axis: "C4", direction: -1, weight: 0.25 },
      { axis: "C8", direction: 1, weight: 0.25 },
      { axis: "C7", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "anarchist", name: "Anarchist / Anti-Statist", color: "#212121",
    description: "Resists concentrated authority in favor of individual freedom and self-rule.",
    rationale: "Direct democracy, structural change and popular control fit a participatory strand. The survey cannot establish opposition to every state.",
    interpretation: "The nonviolent experimental strand tolerates competing values, resists military power and welcomes new social arrangements.",
    sources: ["an","dem","pac","moral"],
    components: [
      { axis: "C3", direction: 1, weight: 1 },
      { axis: "C4", direction: 1, weight: 1 },
      { axis: "F2", direction: 1, weight: 1 },
      { axis: "F6", direction: -1, weight: 0.5 },
      { axis: "F1", direction: 1, weight: 0.5 },
      { axis: "F5", direction: -1, weight: 0.5 },
      { axis: "C11", direction: 1, weight: 0.25 },
      { axis: "F7", direction: -1, weight: 0.25 },
      { axis: "C5", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "statist", name: "Statist / Centralist", color: "#455A64",
    description: "Prioritizes central authority and public order.",
    rationale: "Institutional trust, economic coordination and expert administration support a state-led model. The distribution of wealth is open.",
    interpretation: "A national administrative state pursues domestic priorities and autonomy through representative institutions.",
    sources: ["state","stateS","cent","nat","dem"],
    components: [
      { axis: "C4", direction: -1, weight: 1 },
      { axis: "C3", direction: -1, weight: 1 },
      { axis: "F2", direction: -1, weight: 0.5 },
      { axis: "C1", direction: -1, weight: 0.5 },
      { axis: "F5", direction: 1, weight: 0.5 },
      { axis: "C7", direction: -1, weight: 0.25 },
      { axis: "C6", direction: -1, weight: 0.25 },
      { axis: "F6", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "moral_traditionalist", name: "Moral Traditionalist", color: "#4E342E",
    description: "Grounds inherited social norms in objective moral standards.",
    rationale: "A single moral framework and special obligations may reinforce traditional authority. Punishment is a separate choice.",
    interpretation: "The gradualist strand preserves inherited norms through national self-rule, local institutions and representative government.",
    sources: ["cons","obj","comm","moral","trad"],
    components: [
      { axis: "C5", direction: -1, weight: 1 },
      { axis: "C10", direction: -1, weight: 1 },
      { axis: "C11", direction: -1, weight: 0.5 },
      { axis: "C6", direction: -1, weight: 0.5 },
      { axis: "C7", direction: -1, weight: 0.25 },
      { axis: "C4", direction: 1, weight: 0.25 },
      { axis: "F1", direction: -1, weight: 0.25 },
      { axis: "F6", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "libertarian_socialist", name: "Libertarian Socialist", color: "#AD1457",
    description: "Combines economic equality with civil liberty and decentralized power.",
    rationale: "Direct participation, resistance to authority and structural change support self-management. Markets remain open because central planning is a poor proxy for worker control.",
    interpretation: "Internationalist self-management links equal solidarity and diverse communities with anti-militarism and social experimentation.",
    sources: ["soc","an","dem","sd2","moral"],
    components: [
      { axis: "C2", direction: -1, weight: 1 },
      { axis: "C3", direction: 1, weight: 1 },
      { axis: "C4", direction: 1, weight: 1 },
      { axis: "F6", direction: -1, weight: 0.5 },
      { axis: "F2", direction: 1, weight: 0.5 },
      { axis: "F1", direction: 1, weight: 0.5 },
      { axis: "C6", direction: 1, weight: 0.25 },
      { axis: "C11", direction: 1, weight: 0.25 },
      { axis: "F7", direction: -1, weight: 0.25 },
      { axis: "C5", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "democratic_populist", name: "Democratic Populist", color: "#D84315",
    description: "Gives citizens and direct majorities priority over experts and constitutional vetoes.",
    rationale: "Anti-elite attitudes strengthen this participatory variant. No national or economic agenda is assumed.",
    interpretation: "The participatory reform version seeks structural devolution and freedom to organize.",
    sources: ["pop","dem","law","state"],
    components: [
      { axis: "F6", direction: -1, weight: 1 },
      { axis: "F5", direction: -1, weight: 1 },
      { axis: "F4", direction: -1, weight: 1 },
      { axis: "F2", direction: 1, weight: 0.5 },
      { axis: "C4", direction: 1, weight: 0.25 },
      { axis: "F1", direction: 1, weight: 0.25 },
      { axis: "C3", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "representative_constitutionalist", name: "Representative Constitutionalist", color: "#3949AB",
    description: "Prefers elected representatives constrained by constitutional limits.",
    rationale: "Civil liberty and gradual institutional change support this rights-protecting version. Trust in particular officials is unnecessary.",
    interpretation: "The federal version combines competing viewpoints, equal citizenship, trust in institutions and distributed power.",
    sources: ["law","dem","state","moral"],
    components: [
      { axis: "F6", direction: 1, weight: 1 },
      { axis: "F4", direction: 1, weight: 1 },
      { axis: "C3", direction: 1, weight: 0.5 },
      { axis: "F1", direction: -1, weight: 0.5 },
      { axis: "C11", direction: 1, weight: 0.25 },
      { axis: "C6", direction: 1, weight: 0.25 },
      { axis: "F2", direction: -1, weight: 0.25 },
      { axis: "C4", direction: 1, weight: 0.25 }
    ]
  },
  {
    id: "security_realist", name: "Security Realist", color: "#7F0000",
    description: "Favors national autonomy and readiness to use force for security.",
    rationale: "Special national duties reinforce a deterrence-oriented reading. Realists can favor restraint. Domestic policing is independent.",
    interpretation: "The institutional deterrence variant centralizes defense planning, relies on specialists and elected oversight, and favors continuity.",
    sources: ["war","nat","cent","dem"],
    components: [
      { axis: "F7", direction: 1, weight: 1 },
      { axis: "C7", direction: -1, weight: 1 },
      { axis: "C6", direction: -1, weight: 0.5 },
      { axis: "C4", direction: -1, weight: 0.25 },
      { axis: "F5", direction: 1, weight: 0.25 },
      { axis: "F6", direction: 1, weight: 0.25 },
      { axis: "F1", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "principled_dove", name: "Principled Dove", color: "#0288D1",
    description: "Favors military restraint out of concern for people across borders.",
    rationale: "International cooperation supports this universalist approach to peace. The survey cannot establish absolute pacifism.",
    interpretation: "The peace and justice strand extends restraint to punishment, protects conscience and minority rights, and addresses material inequality.",
    sources: ["peace","cos","intl","pac","global","law"],
    components: [
      { axis: "F7", direction: -1, weight: 1 },
      { axis: "C6", direction: 1, weight: 1 },
      { axis: "C7", direction: 1, weight: 0.5 },
      { axis: "F3", direction: 1, weight: 0.25 },
      { axis: "C3", direction: 1, weight: 0.25 },
      { axis: "F4", direction: 1, weight: 0.25 },
      { axis: "C2", direction: -1, weight: 0.25 }
    ]
  },
  {
    id: "liberal_internationalist", name: "Liberal Internationalist", color: "#00695C",
    description: "Backs common institutions and universal rights with a willingness to use force.",
    rationale: "Civil freedoms and legal limits support this collective-security variant. The force scale cannot distinguish unilateral from multilateral action.",
    interpretation: "The multilateral governance variant supports representative democracy, professional diplomacy, institutional trust and cultural openness.",
    sources: ["intl","cos","law","liberal","cent"],
    components: [
      { axis: "C7", direction: 1, weight: 1 },
      { axis: "C6", direction: 1, weight: 1 },
      { axis: "F7", direction: 1, weight: 1 },
      { axis: "C3", direction: 1, weight: 0.5 },
      { axis: "F4", direction: 1, weight: 0.5 },
      { axis: "F6", direction: 1, weight: 0.25 },
      { axis: "F5", direction: 1, weight: 0.25 },
      { axis: "F2", direction: -1, weight: 0.25 },
      { axis: "C5", direction: 1, weight: 0.25 }
    ]
  }
]
