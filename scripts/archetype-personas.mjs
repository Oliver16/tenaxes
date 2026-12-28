// Stated leanings run from -4 to +4 in survey axis order. Specific decisions
// are raw answers in [-2,2] to the item IDs below. No matcher imports.
export const decisions=[7,21,35,49,63,77,91,105,119,133,147,161,175,189,203,217,231,245,312,321,327,339,341,349]
export const people=[
['Nora','Union steward who favors universal benefits, private shops, negotiated reforms and a strong parliament.','social_democrat',[-1,-4,2,-1,1,2,1,1,1,-1,2,-3,-1,1,2,0,3,-1],[2,1,1,2,1,1,0,2,1,2,-1,2,2,1,-1,1,-1,2,1,2,0,-1,2,1]],
['Dev','Small business owner who opposes subsidies, warrantless searches and wars abroad, but accepts utility regulation.','libertarian_capitalist',[4,3,4,2,0,1,-1,2,-1,-1,2,0,2,0,3,-1,0,-2],[1,-2,0,-1,0,0,1,0,2,2,1,1,2,1,-2,2,1,2,2,1,2,-1,1,2]],
['June','Churchgoing town councilor who values family traditions, local control and gradual change. Welcomes refugee families.','traditional_conservative localist_communitarian', [1,1,0,3,-3,-1,-1,-1,1,-3,1,-4,-1,0,1,-1,2,-1],[2,-1,2,-1,2,1,2,2,1,2,0,2,2,1,1,1,0,1,1,1,1,0,1,1]],
['Luis','Worker cooperative organizer who wants employee ownership and neighborhood assemblies, distrusts centralized planning and supports civil liberties.','libertarian_socialist anarchist',[0,-4,3,4,2,2,0,0,2,0,2,2,2,2,1,-2,-3,-2],[1,2,0,0,-1,0,1,1,1,2,-1,0,1,1,0,2,2,2,2,2,-1,-2,2,2]],
['Priya','Clinician who trusts independent regulators, wants pilot programs and mixes private enterprise with a public safety net.','technocratic_centrist',[0,0,1,-1,1,1,2,2,0,0,1,-3,-2,1,1,4,3,0],[2,-1,2,2,1,0,0,2,2,2,-1,2,2,1,-1,-1,-2,1,0,1,0,-1,2,1]],
['Tom','Defense planner who favors national autonomy, military deterrence and professional command while protecting domestic privacy.','security_realist',[1,1,2,-1,-1,-2,-3,1,0,-1,0,-1,-1,-1,1,2,2,4],[1,-1,1,1,2,1,2,1,2,2,1,1,2,2,0,1,-1,1,2,0,2,1,0,-2]],
['Eva','Peace volunteer who works with refugees, opposes retaliation and wants alternatives to prison.','principled_dove restorative_libertarian',[-1,-2,2,0,1,4,2,0,1,-2,2,-1,0,3,2,0,1,-4],[1,1,1,2,0,-2,-1,2,0,2,-1,1,2,0,-1,1,0,2,1,2,-1,-2,2,2]],
['Sam','Habitat advocate who wants a radical reduction in consumption, opposes risky technology and favors citizen assemblies.','deep_ecologist',[0,-1,1,2,0,1,1,-3,4,0,2,4,1,1,0,-1,-3,-2],[1,1,0,0,0,1,0,2,-2,2,-1,-1,2,1,1,1,2,2,1,1,-2,-1,2,2]],
['Mei','Clean energy investor who wants strong property rights, carbon markets and innovation to conserve biodiversity.','eco_capitalist techno_optimist',[3,2,1,0,1,0,1,3,3,0,1,-1,0,0,1,2,1,0],[1,-1,1,1,0,0,0,1,2,2,0,1,2,1,0,0,-1,1,1,1,-2,-1,1,1]],
['Ben','Former prosecutor who prioritizes public order and retribution but supports treatment for drug offenses.','punitive_authoritarian',[0,1,-3,-2,-1,-1,-1,0,0,-2,-1,-1,0,-4,-1,-1,0,1],[1,-1,2,1,2,1,1,2,1,2,1,1,2,2,1,2,0,1,-2,0,1,2,1,0]],
['Rae','Campaigner for binding referendums and popular control who distrusts both courts and expert boards.','democratic_populist',[0,0,1,2,0,0,0,0,0,0,0,2,3,0,-3,-4,-4,0],[0,0,1,-1,1,1,2,1,1,2,-1,0,1,1,2,2,2,2,0,0,0,0,1,1]],
['Amal','International human rights lawyer who backs binding treaties, free speech and collective armed intervention to stop atrocities.','liberal_internationalist cosmopolitan_liberal',[1,-1,3,0,2,4,4,1,1,-2,2,0,-1,1,3,1,2,2],[1,0,1,2,-1,-2,-2,2,1,2,-1,1,2,1,-2,1,-1,2,2,2,-1,-2,2,1]],
['Iris','Prison mediator committed to personal autonomy, victim-led restitution and decentralized justice.','restorative_libertarian',[0,0,4,2,1,1,0,0,0,0,2,0,1,4,2,0,-1,-1],[1,0,0,1,0,0,0,1,1,2,-1,1,2,-1,-1,1,1,2,2,1,0,-2,2,2]],
['Cal','Industrial planner who wants national ownership and redistribution but favors slow change and technical expertise.','state_socialist',[-4,-3,0,-4,0,1,0,2,-1,0,0,-1,-1,0,0,3,1,0],[2,1,2,2,1,1,1,1,2,2,0,2,2,2,1,-1,-1,1,0,1,2,-1,1,0]],
['Alex','Civil libertarian with a strong religious conscience who accepts genuinely conflicting moral values.','moral_pluralist',[0,0,4,1,0,1,0,0,0,-4,4,0,0,0,3,0,1,0],[0,0,0,1,0,0,0,1,0,2,-2,1,2,1,-2,1,0,1,2,1,0,-1,1,1]],
['Robin','Undecided voter with few general commitments and case-by-case preferences.','none',[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[1,0,1,0,1,0,0,1,1,2,0,1,1,1,0,0,0,1,0,0,0,0,1,0]]
]

// Cross-pressured cases are exploratory. There is no assigned correct label.
export const mixed=[
['Ellis','Union electrician who wants a welfare state, owns guns, attends church and dislikes foreign wars.',null,[-1,-3,2,1,-3,-1,-2,2,-1,-2,1,-1,2,0,1,-1,0,-2],[2,1,1,0,2,2,2,1,2,2,0,1,2,2,1,2,1,2,2,0,2,1,1,2]],
['Dana','Rural conservationist who favors private enterprise, protects local habitats and distrusts large public agencies.',null,[2,2,1,3,-1,-2,-1,-1,3,-1,2,-1,3,1,1,-1,-1,-1],[1,-2,1,-1,1,2,1,2,-1,2,-1,1,1,1,1,2,1,2,2,1,-2,0,1,1]],
['Casey','Suburban parent who wants low taxes, gay marriage, strong border controls and stricter sentencing, but supports drug treatment.',null,[2,2,-1,1,2,-2,-1,1,0,0,1,-1,1,-2,1,0,1,1],[1,-2,2,1,2,1,1,2,2,2,0,1,2,2,0,1,0,1,1,0,1,1,2,0]],
['Jules','Public school teacher who trusts science, worries about surveillance and opposes both disruptive change and traditional gender roles.',null,[0,-1,2,0,3,1,0,-1,1,1,2,-2,-1,1,1,2,1,0],[2,0,1,2,1,1,0,2,1,2,-1,2,2,1,0,2,0,2,2,1,0,-1,2,1]],
['Lee','Civil liberties advocate who wants a strong military, distrusts both parties and supports universal health care.',null,[-1,-2,3,0,1,0,-1,1,0,-1,2,0,3,0,3,0,0,3],[2,0,0,1,1,0,1,1,1,2,0,1,2,1,-2,2,1,1,2,1,1,0,1,-1]],
['Morgan','Pragmatic city voter with moderate preferences for public transit, business growth, due process and gradual reform.',null,[1,-1,1,1,1,0,0,1,1,0,1,-2,0,1,1,1,1,0],[2,0,1,1,1,1,0,1,2,2,-1,2,2,1,0,1,0,1,1,1,1,0,1,1]]
]
