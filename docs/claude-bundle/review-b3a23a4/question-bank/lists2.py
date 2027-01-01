AG='agree scale'
# stacked conditions or hard reading: (slot, problem, rewrite, control)
HARD=[
('SO-08/D08/authority','Two stipulated conditions before the question, then an abstract purpose.','A man robbed a store. The judge can give him two years in prison or three. Either would be fair for what he did, and either would do as much to prevent crime. Should the judge give him three, to show that the law must be respected? Yes, as a rule / Only for some crimes / No','ladder, same codes'),
('W1.a/D07k/vital-veto','Highest reading grade in the bank; "national veto", "international majority voting".','The United States has agreed to follow votes of a trade organization. A vote goes against it on something vital, such as food supplies. It should still be able to say no.',AG),
('W1.a/D07/veto-principle','29-word sentence with a trailing condition that reverses it.','The United States joined an organization and promised to follow its rules. It should still be free to refuse any rule it dislikes.',AG),
('W1.a/D07j/consent','Two conditions.','(See the abstraction list.)',AG),
('S1.b/P87/duty','"Apart from independent reasons" has to be undone before answering.','(Owner section.)','plain choices'),
('W2b.c/P87/purposes','Two conditions, both stated as successes.','Suppose talks have failed and the US military is sure to win. For what should it use force abroad? Nothing / Only defending against an attack / Rare cases, such as stopping a mass killing / Any important US interest / Another view','ladder, same codes'),
('S5b.f/D07k/challenge','Double condition; "independent way to challenge".','(See the abstraction list.)',AG),
('BE-18/D08/threat','Counterfactual plus "itself".','Suppose immigration stopped today. The immigrants who already live here would stay. Would that threaten what makes the country American? Yes / Only in some cases / No','ladder, same codes'),
('EN-03/Repair/species-standing','Stacked "even when … no benefit to people or individual animals".','A rare beetle lives on one island. People don\'t need it, and no other animal does. It would still be wrong to let it die out.',AG),
('EN-09/D08/prosperity','"Material living standards", plus an "even if" about other countries.','Poorer countries should keep trying to get richer, even if rich countries already have enough.',AG),
('BE-04/Clarify/1','Nearly the same as BE-04/Common/2, with a trailing condition.','People in another country have enough food, clean water and shelter, but little more. We still have a duty to help them live better.',AG),
('BE-04/Common/2','Abstract "unjust treatment".','A foreign government bars one ethnic group from good jobs, though no one goes hungry. We have a duty to help end that.',AG),
('W2b.b/Repair/after-refusal-with-partners','27 words; "refuses approval" does not say of what.','A government abroad is killing thousands of its own people. The United Nations Security Council votes no on using force. The United States may still act together with other willing countries.',AG),
('W2b.b/Clarify/1','Same.','Same lead. The United States may still act alone.',AG),
('S3.b/Cases/2','28 words; three negatives to untangle.','Police have solid evidence that someone in a neighborhood is about to attack. They don\'t know who. They should be allowed to read everyone\'s private messages there.',AG),
('S5b.e/Clarify/1','"Unless an authorized extension has taken effect".','Emergency powers should end after thirty days unless someone with the right to do so has extended them.',AG),
('S1.a/D07k/limits','"Persistently ignores binding constitutional limits".','A president keeps breaking the constitution, and no one can stop him. People no longer have a duty to obey his government.',AG),
('CU-10/Common/1','"Occupy privileged positions".','People who have had more advantages in life have a special duty to help the poor.',AG),
('CU-03/Common/1/Care','30 words.','Two elderly sisters share a home and look after each other. They should be able to sign up for the same legal protections as a married couple.',AG),
('BE-03/Clarify/1','Abstract "protecting the interests".','Our country could protect its own people by doing something that would kill innocent people in another country. That can be right.',AG),
('SO-12/D07j/action','Two conditions in one sentence.','The law treats women and men the same, but a local custom keeps women out of good jobs. People should work together to change the custom.',AG),
('EC-24/Clarify/1','Gated, but "exercises power specifically on behalf of workers as a group".','While the economy is being changed, I would accept a government that rules for workers and not for everyone equally.',AG),
('EC-23/Common/1','Asks for a theory of history in one sentence.','Think of a big change, such as the end of slavery in the United States. Which usually matters more in changes like that? How people make a living and who owns what / Who holds power and what people believe / Both about equally / It depends on the event','ladder, same codes'),
]
# dangling references: (slot, missing thing, was it next to its parent?, fix)
DANG=[
('EN-09/D08/habitat','"An expansion" of what?','No. Its topic is economic growth, last seen hundreds of questions earlier.','Name a mine (species-gain finding).'),
('W2b.b/Repair/after-refusal-with-partners','"refuses approval" of what? "the mass killing" which one?','No. W2b.b/Common/1 sets the case about 110 questions earlier.','Two-step card with W2b.b/Clarify/1, or the rewrite in the list above.'),
('EC-10/D07g/priority','"If the two goals conflict": which two? They are named only afterwards.','No.','"Suppose a plan would give more people a chance to get ahead but widen the gap between rich and poor. I would support it."'),
('CU-04/D07k/public-reasons','"Even without religious reasons": nothing nearby mentioned any.','No.','Gate after CU-04/Common/1.'),
('W2a.c/Repair/recommended-response','"Given the information provided": only one sentence is provided.','No.','Delete the phrase. Ask directly after W2a.c/Common/1.'),
('G4a.a/D07e/authority','"the goals themselves": goals as opposed to what?','No. Depends on G4a.a/Common/1 and G4b.a/Common/1.','"On at least one subject, such as health or the climate, experts and not voters or politicians should decide what the country tries to achieve."'),
('EC-16/D07g/transition','"a transition away from capitalism": whose, and when?','No.','Gate after PH-04.'),
('EC-16/D07g/endpoint','Same.','No. Another question (P1a) sits between the two.','Gate after PH-04.'),
('EN-08/D07/main-approach','"In general" contrasts with two cases asked long before.','No.','Replace (wild-land finding).'),
('SO-08/D07b/other-severity','"that burglary".','Yes.','None.'),
('W2b.c/Common/2/Detail','"Under those same conditions".','Yes.','None.'),
('BE-11/Clarify/1/Detail','"that resident".','Yes.','None.'),
('BE-11/Common/1/Conditions','"this resident", after a question about "lawful residents".','Yes.','"Which extra requirements should they meet?"'),
('SO-06/Common/1/Conditions','"that designation".','Yes.','None.'),
('EN-09/Clarify/1','"your answer about how much wealthy countries produce".','Yes.','None.'),
('CU-09/Repair/Family and four more','"the person": set up only in the lead.','Yes, all five share the lead.','None; a grid makes it clearer.'),
]
TR2=dict(lead='You said the economic system should be replaced. Now think of the time after that is done.',stem='What should happen to income tax?',options=['Keep it, with much higher rates on high incomes','Keep it, with the same rate for everyone','End it, because incomes would be close to equal','End it, because public businesses would pay for everything','Something else'],control='single choice')
TR3=dict(lead='A surgeon earns $2 million this year. Think only about the second million.',stem='How much of it should go to federal income tax?',options=['None','About a quarter','About a third','About half','Three quarters or more'],control='ladder')
