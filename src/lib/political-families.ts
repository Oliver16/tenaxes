import type { AxisId, FlavorArchetype } from './instrument'

// Each block starts with a family, concept references, shared traits,
// contextual traits and a summary. A variant overrides inherited directions.
// The first two family traits and first variant trait are required.
const catalog = `Market liberalism|lib lib2 law|C1+ C2+ F4+ C4+ F2+|F6+ C11+|Markets and private property organize most economic activity.
Libertarian Capitalist|C3+ F7- C6+ C8+|Personal freedom extends to private exchange and restraint abroad.
Classical Liberal|C6+ C3+ F1- C7+|Equal legal rights and gradual reform protect a commercial society.
Entrepreneurial Liberal|C8+ C3+ F1+ C9-|Entrepreneurs should be free to experiment even when innovation disrupts established industries.
Fiscal Conservative|F1- C5- C6- C7-|Stable rules and private ownership take priority over large public interventions.
Green Market Liberal|C9+ C8+ F1- C7+|Private investment and clean technology can protect ecosystems.
Socially Liberal Fiscal Conservative|C5+ C7- F3- C8+|Market economics and personal choice coexist with stricter penalties for wrongdoing.

Social liberalism|liberal global dem|C3+ C5+ C6+ C11+ F4+|F6+ F3+|Personal freedom includes the freedom to depart from inherited norms.
Welfare Liberal|C2- C1- F1- F2-|Social guarantees give people practical freedom to choose how they live.
Liberal Internationalist|C7+ F7+ F2- F5+|Democratic partners should defend individual rights together, including by force when necessary.
Market Social Liberal|C1+ C2+ C8+ F1-|Open competition can coexist with expansive personal freedoms and cultural change.
Grassroots Liberal|F6- C4+ F2+ F5-|Local votes give excluded groups a direct say in changing public institutions.
Civil Rights Reformer|C4- C2- F1- F2-|National standards can protect personal freedoms where local customs exclude people.
Digital Liberal|C8+ C1+ F2+ C4+|Technological experimentation should expand individual autonomy and challenge gatekeepers.

Social democracy|sd sd2 law|C2- F1- C1- F6+ C6+|F4+ F2-|Durable reforms can spread economic security more widely.
Parliamentary Social Democrat|C3+ C7+ F7- C5+|An elected legislature can expand social insurance while safeguarding personal freedoms.
Labor Traditionalist|C5- C6- C7- C4+|Economic protections should sustain families and established working communities.
Green Social Democrat|C9+ C7+ C5+ F5+|Environmental reforms should share the costs of transition across society.
Decentralized Social Democrat|C4+ C3+ F5- C11+|Local governments should shape how social guarantees work in practice.
Social Investment Reformer|C8+ F5+ C4- C5+|Public investment and technical expertise should broaden access to new opportunities.
Social Market Reformer|C1+ C3+ C7+ C11+|Competition can finance a dependable social floor under democratic rules.

Socialism|soc left sd2|C1- C2- C6+ C5+ F3+|C7+ C11+|Public coordination and redistribution should reduce the power of concentrated wealth.
Revolutionary Socialist|F1+ F2+ F5- C4-|Entrenched ownership calls for a decisive shift toward popular control of production.
Democratic Socialist|F6+ C3+ F4+ F1-|Elected institutions and civil freedoms should guide changes in ownership.
State Socialist|C4- F5+ F2- C8+|A national planning apparatus should coordinate production and investment.
Municipal Socialist|C4+ F6- F5- C3+|Communities should control essential services through local democratic decisions.
Eco-Socialist|C9+ F1+ C8- F7-|Ecological limits call for a fundamental change in what gets produced and why.
Peace Socialist|F7- C3+ F4+ F1-|Public provision and nonviolence reinforce one another.

Decentralized egalitarianism|soc an local dem|C2- C4+ F6- F5- F2+|C11+ F1+|Shared prosperity depends on distributing power as well as resources.
Libertarian Socialist|C3+ F7- C6+ C5+|Worker self-management combines economic equality with personal autonomy.
Cooperative Localist|C6- C5- C1- F1-|Community enterprises and gradual reform protect local livelihoods.
Participatory Welfare Democrat|C6+ F3+ C5+ F4+|Residents should design inclusive local benefits under common legal guarantees.
Green Municipalist|C9+ C8- C3+ C6+|Local democratic control can protect both ecological and material needs.
Agrarian Egalitarian|C5- C7- C6- C9+|Regional self-rule and economic protections should sustain rural traditions.
Digital Cooperative Advocate|C8+ C3+ C7+ C6+|New technology can help communities share information and economic power.

Transformative progressivism|prog2 progress greens|C5+ F1+ C2- C6+ F2+|C3+ F3+|Deep changes to inherited institutions can remove persistent barriers to equality.
Popular Progressive|F6- F5- F4- C4+|Direct popular decisions can break institutional resistance to reform.
Rights-Based Progressive|F4+ C4- C11+ F6+|Enforceable national rights should drive structural change.
Green Progressive|C9+ C7+ F7- C8-|Climate action and social inclusion call for a joint transition.
Innovation Progressive|C8+ F5+ C1- C7+|Publicly directed innovation can transform unequal institutions.
Anti-Establishment Left|C1- F5- C4- F6-|Popular control of investment can challenge entrenched economic power.
Peace Progressive|F7- C7+ C11+ F4+|Nonviolent action and cross-border solidarity should transform exclusionary systems.

Traditional conservatism|cons trad comm|C5- F1- C6- C10- F6+|F2- C4+|Inherited institutions deserve a presumption of continuity.
Constitutional Conservative|F4+ C3+ C11+ C7-|Limits on majority power safeguard inherited freedoms.
Free Enterprise Conservative|C1+ C2+ F4+ C7-|Private ownership and stable traditions reinforce each other.
Social Conservative|F3- C11- C3- F4-|Public norms and legal accountability should sustain a shared moral order.
Paternalistic Conservative|C2- C1- C3- C4-|Public protection against hardship can preserve social stability.
Conservation Conservative|C9+ C8- C7- C2+|Care for inherited landscapes is a duty to future generations.
Prudential Conservative|F7- C7- C11+ C8-|Restraint in foreign affairs and careful adoption of technology protect continuity.

National sovereignty|nat trad pop|C7- C6- C5- F5- C3-|F2+ C10-|Domestic self-rule and obligations to fellow citizens come first.
Populist Nationalist|F6- F4- F1+ C4-|Direct popular mandates should reclaim authority from established elites.
National Conservative|F1- F6+ C2+ F4+|Stable national institutions and property rights safeguard a shared inheritance.
Economic Nationalist|C1- C4- C2- C8+|National investment should build domestic capacity and protect local livelihoods.
Defense Nationalist|F7+ C4- F6+ F3-|National defense and public order require a coordinated state.
Noninterventionist Nationalist|F7- C4+ C1+ F1-|Independence means avoiding military entanglements and preserving domestic discretion.
Market Nationalist|C1+ C2+ C8+ F4-|Domestic enterprise should flourish under rules set by national voters.

Constitutional democracy|law dem state|F4+ F6+ C3+ C11+ F1-|F2- C6+|Representatives govern within durable limits on their power.
Federal Constitutionalist|C4+ F5- C5- C7-|Dividing authority geographically provides another check on power.
Constitutional Liberal|C5+ C7+ F3+ F5+|Rights protections should adapt to changing social conditions.
Property Rights Constitutionalist|C2+ C1+ C4+ F5-|Constitutional safeguards should protect both personal and economic freedom.
Social Constitutionalist|C2- C4- C1- C5+|Equal citizenship requires enforceable social guarantees.
Security Constitutionalist|F7+ C7- F5+ C4-|A capable defense must operate under legislative oversight and civil rights.
Institutional Watchdog|F2+ F5- C4+ C8-|Independent scrutiny and elected oversight keep public institutions accountable.

Community politics|local comm state|C4+ C6- F6- F5- C5-|F1- C11+|Communities should have the authority to care for their own members.
Localist Communitarian|C1- C2- C8- F3+|Local provision and repair of harm help maintain community ties.
Communitarian Conservationist|C9+ C8- C7- C2+|Residents and landowners share responsibility for local ecosystems.
Local Market Advocate|C1+ C2+ F2+ C7-|Local business and accountable government should shape regional prosperity.
Community Justice Advocate|F3+ C3+ F4+ F7-|Community participation should repair harm while protecting personal dignity.
Local Sovereigntist|C7- F2+ F4- C3-|Local majorities should control community rules without outside intervention.
Civic Decentralist|C3+ F4+ F2+ C8+|Local institutions can experiment while residents retain strong civil rights.

Ecological solidarity|greens env climate|C9+ C6+ C7+ C2- F7-|C11+ C5+|Nature and people beyond national borders deserve moral consideration.
Deep Ecologist|F1+ C8- C4+ F6-|Protecting living systems requires structural change and less reliance on technical fixes.
Green Reformist|F1- F2- F6+ F5+|Treaties and gradual legislation can protect ecosystems.
Green Industrial Planner|C1- C4- C8+ F5+|Coordinated investment can replace environmentally damaging infrastructure.
Green Civil Libertarian|C3+ F4+ C4+ F3+|Ecological responsibility must leave room for dissent and local freedom.
Environmental Democrat|F6- F5- F2+ C4+|People affected by ecological decisions should have direct control over them.
Precautionary Environmentalist|C8- F1- F5+ F4+|Long-term ecological risks deserve careful review before new technologies spread.

Ecological stewardship|env eco local|C9+ C4+ C6- C11+ F1-|F6- F5-|Stewardship of land and water starts with local decisions.
Conservation Entrepreneur|C1+ C2+ C8+ C3+|Local enterprise can profit by restoring the environment.
Ecological Traditionalist|C5- C10- C8- C7-|Inherited land practices deserve protection from disruptive development.
Ecological Localist|C3+ F2+ C5+ F3+|Community organizing can protect ecosystems and personal autonomy together.
Ecological Sovereigntist|C7- C1- F2+ C8-|Domestic control over resource policy gives communities room to conserve.
Conservation Egalitarian|C2- C1- C5+ F7-|Local conservation and access to resources should advance together.
Science-Based Conservationist|F5+ C8+ F2- F6+ C7+|Local stewardship benefits from professional management and elected oversight.

Expert-led reform|cent dem digital|F5+ F1- F2- F6+ C4-|C7+ F4+|Professional expertise and incremental evaluation should guide policy.
Technocratic Centrist|C1= C2= C11+ C8+|Pilot programs and mixed economic tools take priority over ideological commitments.
Public Sector Modernizer|C1- C8+ C2- C5+|Specialist agencies should modernize public services and expand access.
Market Technocrat|C1+ C2+ C8+ C3+|Technical regulation can keep market institutions productive and predictable.
Precautionary Technocrat|C8- C9+ C3+ C6+|Independent review should limit emerging risks to human rights and nature.
Security Technocrat|F7+ C3- C7- F3-|National security planning should rely on experienced professional institutions.
Institutional Progressive|C5+ C6+ C2- C3+|Legislation and skilled administration can gradually remove unequal treatment.

Popular democracy|pop dem state|F5- F6- F4- F2+ C4+|F1+ C7-|Voters should have direct power over decisions normally left to officials.
Democratic Populist|C3+ C6+ C11+ F3+|Popular control depends on free organization and participation across groups.
Economic Populist|C2- C1- C6- C3+|Voters should reclaim economic decisions from wealthy interests.
Anti-Establishment Right|C5- C6- C2+ C3-|Popular mandates should challenge institutions that have displaced traditional norms.
Tax Revolt Populist|C2+ C1+ C3+ C8+|Direct voting should restrain taxes and protect independent enterprise.
Environmental Populist|C9+ C8- C1- C6-|Local voters should control development and resource extraction.
Peace Populist|F7- C3+ C6+ C2-|Citizens should restrain military commitments and redirect resources toward social needs.

Civil libertarianism|lib law global|C3+ F4+ C11+ F2+ C4+|C6+ F3+|Civil freedoms and enforceable rights protect dissent from concentrated power.
Civil Liberties Defense Advocate|F7+ C2- C7- F6+|A strong defense can coexist with skepticism of state power and economic protections.
Restorative Libertarian|F7- F6- C2- C5+|Personal liberty and repairing harm should guide justice at home and restraint abroad.
Libertarian Conservative|C5- C2+ C1+ F1-|Traditional communities should flourish through voluntary association and free exchange.
Civil Liberties Internationalist|C7+ F7- C5+ F6+|International rights protections should defend individuals against state coercion.
Technology Libertarian|C8+ C1+ C2+ F1+|Freedom to innovate should extend to independent creators and businesses.
Conscience Liberal|C10- C5+ F1- F7-|Firm personal convictions can coexist with freedom for others to live differently.

International cooperation|intl cos liberal|C7+ C6+ F6+ F4+ C3+|C11+ F2-|Shared institutions should protect equal standing across borders.
Cosmopolitan Liberal|C5+ F3+ C8+ C2-|Cultural openness and inclusive social protections extend across borders.
Collective Security Internationalist|F7+ F5+ C4- F1-|Alliances and common rules need credible collective defense.
Peace Internationalist|F7- C2- F3+ C5+|Negotiation and material solidarity should reduce the need for force.
International Market Liberal|C1+ C2+ C8+ F1-|Common rules can protect voluntary exchange across national borders.
Climate Internationalist|C9+ F5+ C8- C2-|International institutions should distribute the costs of environmental protection fairly.
Multilateral Reformer|F1+ F2+ C5+ C2-|Global institutions need structural reform to deliver on equal rights.

Public development|stateS cent state|C1- C4- C8+ F5+ F6+|F2- F1+|National public investment can build productive capacity and shared infrastructure.
Industrial Modernizer|C9- C6- C7- C2+|Domestic industrial growth and human living standards take priority over ecological limits.
Green Development Advocate|C9+ C7+ C6+ C2-|National infrastructure investment can combine climate action and broad access.
Public Innovation Democrat|C3+ F4+ C5+ C11+|A capable innovation state needs strong civil and constitutional safeguards.
Defense Industrialist|F7+ C7- C6- C3-|Public investment should secure national independence and defense capacity.
Public Welfare Planner|C2- C6+ F3+ F1-|National coordination should steadily expand basic living standards.
Development Traditionalist|C5- C6- C10- F1-|Modern infrastructure should support the continuity of families and inherited institutions.

Equal citizenship|global law cos|C6+ F4+ C3+ C11+ C4-|F6+ F3+|Equal civic standing calls for common legal protections.
Civic Nationalist|C7- F5- C5- F1-|National self-rule should protect the same rights for every citizen.
Equal Opportunity Liberal|C1+ C5+ C8+ F1-|Universal legal protections should open access to economic competition.
Social Rights Advocate|C2- C1- C5+ F2+|Material security is part of equal participation in civic life.
Nonviolent Humanist|F7- C2- C10- C7+|Human dignity places firm limits on force and exclusion.
Pluralist Democrat|F6- F5- C5+ F2+|Enforceable rights make direct participation safer for different communities.
Civic Institutional Reformist|F2- F1- C5+ F5+|Existing public institutions can be improved to deliver consistent treatment.

Social solidarity|comm local cons|C5- C6- C2- C10- F1-|F6+ F3+|Economic protection should sustain families and community obligations.
Christian Democratic Tradition|C11+ F4+ C4+ C3+|Moral commitments, pluralism and local responsibility shape a social safety net. This label makes no inference about religion.
Traditional Labor Advocate|C1- C7- F5- F2+|Domestic workers and their communities deserve protection from unaccountable economic power.
Social Solidarity Conservative|C3- C4- F2- F5+|A stable national government should protect traditional institutions against economic hardship.
Community Mutualist|C4+ F6- F5- C1+|Local associations and enterprise should share responsibility for economic security.
Peace Traditionalist|F7- C3+ F4+ C8-|Freedom of conscience and nonviolence support continuity in community life.
Rural Solidarity Advocate|C9+ C4+ C8- C7-|Regional livelihoods and inherited landscapes should survive economic disruption.

Pragmatic reform|dem law cent|F1- F6+ C1= C2= C11+|F4+ F2-|Gradual legislation and mixed economic tools allow competing goals to coexist.
Pragmatic Centrist|C3+ C8+ C5+ F5+|Practical experimentation and individual freedom guide incremental policy change.
Moderate Conservative|C5- C6- C4+ C10-|Cultural continuity can coexist with a flexible approach to economic policy.
Moderate Internationalist|C7+ C6+ F7- C3+|Cooperation and restraint abroad complement incremental compromise at home.
Moderate Localist|C4+ F5- C3+ F2+|Elected regional officials should test reforms under public scrutiny.
Moderate Environmentalist|C9+ C8- C6+ F5+|A measured transition should protect nature while keeping economic options open.
Defense Moderate|F7+ C7- C3+ F5+|Military readiness can coexist with domestic liberty and pragmatic government.`

const palette = ['#5142B6','#00796B','#A33358','#31549D','#76511B']
export type Attribution={origin:'family'|'variant';replaces?:{direction:number;weight:number}}
export type PoliticalProfile = FlavorArchetype & {family:string;attribution:Partial<Record<AxisId,Attribution>>}

export const POLITICAL_PROFILES: PoliticalProfile[] = catalog.split('\n\n').flatMap((block,i)=>{
  const [header,...lines]=block.split('\n')
  const [family,refs,base,context,rationale]=header.split('|')
  return lines.map(line=>{
    const [name,variant,description]=line.split('|')
    const components = new Map<AxisId,FlavorArchetype['components'][number]>()
    const attribution:PoliticalProfile['attribution']={}
    function add(tokens:string,required:number,other:number,origin:Attribution['origin']){
      tokens.split(' ').forEach((token,index)=>{
        const axis=token.slice(0,-1) as AxisId
        const sign=token.slice(-1)
        const direction=sign==='+'?1:sign==='-'?-1:0
        const weight=direction===0||index<required?1:other
        const prior=components.get(axis)
        attribution[axis]=prior?{origin,replaces:{direction:prior.direction,weight:prior.weight}}:{origin}
        components.set(axis,{axis,direction,weight})
      })
    }
    add(base,2,.5,'family')
    add(context,0,.25,'family')
    add(variant,1,.5,'variant')
    return {
      id:'profile_'+name.toLowerCase().replace(/[^a-z]+/g,'_'), family,name,description,attribution,
      color:palette[i%palette.length],rationale,
      interpretation:'This is one Polyaxis interpretation of '+family.toLowerCase()+'. The readings explain the concepts. The specific combination and weights are editorial choices.',
      sources:refs.split(' ') as FlavorArchetype['sources'],
      components:[...components.values()].sort((a,b)=>b.weight-a.weight)
    }
  })
})
