# Copied by scripts/cases-3/build_scorer.py. Edit the original there.
"""What the hand-written checks read when a cases-3 question has new answers.

The published rules read cases-3 answers as they are. The hand-written checks were written for the answers of the 08.9
bank, so they read this view. Each entry says which older answer a check should see, or None when it should see an
answer it does not know, which then counts for nothing. Nothing here is saved or shown, and no rule reads it.
"""

AGREE, DISAGREE, NEITHER = 'a', 'd', 'n'

# Answers that take no position: neutral, "something else", "another …", "it depends", "no preference". The scorer reads
# each as a skipped question, so none can support or oppose anything. In a checklist only that box is left out.
# "Allow it. No preference" on the ownership grid is not here: card W-owners says it counts as allowing.
NO_POSITION = ('n', 'other', 'another')
# In these questions the answer coded "other" says something definite, such as "only with conditions" or "another authority".
DEFINITE_OTHER = ('BE-09/Common/1', 'BE-09/Common/2', 'C3b.a/Clarify/1', 'EC-15/Common/1', 'EC-15/Common/2',
                  'EC-15/Common/3', 'EN-02/Common/2', 'EN-09/Common/1',
                  'S1.c/D08/state', 'S5a.d/Common/1', 'S5b.c/D08/royal')
MORE_NO_POSITION = {
    'BE-05/D07b/main-loyalty': ['none'],
    'C4b.a/Common/1': ['depends'],
    'C8.a/Common/1': ['depends'],
    'C8.a/Explore/1': ['depends'],
    'CU-03/Common/1': ['5'],
    'CU-06/Clarify/2': ['depends'],
    'EC-01/D08b/majority': ['open'],
    'EC-02/Cases/1': ['varies'],
    'EC-02/Cases/2': ['varies'],
    'EC-02/Common/1': ['varies'],
    'EC-02/D08b/title': ['varies'],
    'EC-04/Common/1': ['5'],
    'EC-06/Common/1': ['5'],
    'EC-06/Common/1/Rent': ['4'],
    'EC-09/Clarify/2': ['4'],
    'EC-09/Common/1': ['5'],
    'EC-09/D07b/main-basis': ['mixed'],
    'EC-11/D08b/health': ['varies'],
    'EC-11/D08b/school': ['varies'],
    'EC-22/Common/1': ['open'],
    'EC-23/Common/1': ['varies'],
    'EC-25/Common/1': ['varies'],
    'EN-04/Clarify/1': ['5'],
    'EN-09/D08/habitat': ['depends'],
    'EN-12/Common/1': ['neutral'],
    'EN-12/Common/2': ['neutral'],
    'EN-12/D07/hiring-ai-routine': ['neutral'],
    'EN-12/D07/sunlight-reflection-use': ['permitted'],
    'EN-12/Repair/hiring-ai-research': ['neutral'],
    'EN-12/Repair/hiring-ai-trials': ['neutral'],
    'EN-12/Repair/sunlight-reflection-research': ['permitted'],
    'EN-12/Repair/sunlight-reflection-trials': ['permitted'],
    'NEW/districts-pair/a': ['no_party'],
    'NEW/districts-pair/b': ['no_party'],
    'NEW/permit-pollution': ['something_else'],
    'PH-01/Clarify/1': ['other_account'],
    'PH-03/Clarify/1': ['no_rule'],
    'PH-03/Common/1': ['no_rule'],
    'PH-03/Common/2': ['no_rule'],
    'PH-03/D07/replacement-path': ['no_rule'],
    'PH-07/Common/1': ['mixed'],
    'S1.f/Common/1': ['different'],
    'SO-01/Common/1': ['different'],
    'SO-05/Common/1': ['none'],
    'W1.a/D08/delegated': ['depends'],
}


def quiet(a):
    out = {}
    for slot, value in a.items():
        none = (*(NO_POSITION if slot not in DEFINITE_OTHER else ('n',)), *MORE_NO_POSITION.get(slot, ()))
        if isinstance(value, list):
            kept = [v for v in value if v not in none]
            # On import limits, "defense and some other reason" is not defense alone, and some rules ask for defense alone.
            value = (value if slot == 'EC-18/Common/1' else kept) if kept else 'skip'
        elif value in none:
            value = 'skip'
        # No answer, "not sure", a skip and an answer without a position are one and the same from here on.
        if value not in ('skip', 'unsure'):
            out[slot] = value
    return out


def offered(a, when, sources):
    """The answers without the follow-ups that the survey closed for this person. A follow-up whose opening question is not
    in the answers at all is kept, because then nobody can tell."""
    def meets(slot, codes):
        value = a.get(slot)
        given = value if isinstance(value, list) else [] if value in ('skip', 'unsure') else [value]
        return not set(given) & set(codes[1:]) if codes[0] == '$unless' else bool(set(given) & set(codes))

    while True:
        shut = [s for s in a if s in when and all(t in a for group in when[s] for t, _ in group)
                and not any(all(meets(t, codes) for t, codes in group) for group in when[s])]
        if not shut:
            break
        a = {s: v for s, v in a.items() if s not in shut}
    for slot, source in sources.items():
        if isinstance(a.get(slot), list):
            kept = [c for c in a[slot] if source.get(c) not in a or a[source[c]] in ('a', 'sa')]
            a = {**a, slot: kept or 'skip'}
    return a


# slot -> {new answer: older answer}. An answer that is not listed stands for itself.
SAME_SLOT = {
    # W-owners: checks ask only whether the law allows this owner.
    **{f'EC-01/Common/{n}': {'ban': DISAGREE, 'allow_not': AGREE, 'allow': AGREE, 'glad': AGREE} for n in range(1, 6)},
    'S5a.a/Common/1': {'restricted': 'open'},  # 608: never opposition. Matching limits it to qualified.
    'S5a.b/Common/1': {'hard_to_beat': 'tilted'},  # 610: "a small edge" is known to no check
    'EC-22/Common/1': {'none_needed': None},
    'EC-06/D07e/exclusive': {'nothing': DISAGREE, 'equal_share': AGREE, 'fee': NEITHER, 'no_sole': NEITHER, 'other': NEITHER},
    'EC-10/D07g/priority': {'chances': AGREE, 'gap': DISAGREE, 'neither': NEITHER, 'other': NEITHER},
    'EC-24/Clarify/1': {'workers_state': AGREE, 'elected': DISAGREE, 'no_state': DISAGREE, 'other': NEITHER},
    'EC-26/Common/1': {'retain_reduced': 'retain'},
    'PH-04/Common/1': {'as_is': 'keep'},
    'PH-04/Common/2': {'as_is': 'keep'},
    'BE-14/Common/1': {'english_only': 'protect'},  # 296: only this answer protects the language by rule
    'CU-04/D07e/marriage': {'married': AGREE, 'same': DISAGREE, 'single': NEITHER, 'no_break': NEITHER, 'other': NEITHER},
    'G1.b.voice/Common/1': {'equal': AGREE, 'weighted': AGREE, 'none': DISAGREE, 'other': NEITHER},
    'G3.a/Explore/1': {'entrenched': AGREE, 'no_rule': DISAGREE, 'ordinary': NEITHER, 'other': NEITHER},
    'G5.a/D07i/regular': {'final': AGREE, 'revisable': AGREE, 'advisory': DISAGREE, 'no_vote': DISAGREE, 'other': NEITHER},
    'O5.c/Common/1': {'decides': 'voluntary'},
    'SO-03/Clarify/1': {'draft': 'military', 'combat': 'military', 'spaces': 'military'},  # 419: a named exception
    'SO-08/D08/authority': {'serious_only': 'some'},
    'S3.b/Common/1': {'evidence': 'suspicion', 'evidence_or_threat': 'suspicion'},
    'S3.b/Clarify/1': {'evidence': 'suspicion', 'evidence_or_threat': 'suspicion'},
    'S3.e/Repair/sanction-range': {'jail_six_months': 'six_months', 'longer_jail': 'six_months', 'jail_30_days': 'short_jail'},
    'W2b.c/P87/purposes': {'us_only': 'defense', 'allies': 'defense'},
}
# Questions whose older form was an agree scale or another list: computed below.
COMPUTED = ('EC-10/Common/3', 'S1.c/Common/1', 'SO-12/Common/1', 'S1.e/D07i/public-duty')
# An older question that a new one replaces. A check finds its answer under either name.
REPLACED = {
    'EC-11/Common/1': 'NEW/guaranteed-services',
    'BE-13/Clarify/1': 'NEW/american-claim',
    'EC-16/Common/1': 'NEW/tax-base',
}


def older(a):
    """The answers as the hand-written checks read them."""
    out = {}
    for slot, value in a.items():
        table = SAME_SLOT.get(slot)
        if table and isinstance(value, list):
            value = list(dict.fromkeys(table.get(v, v) for v in value))
        elif table and value in table:
            value = table[value] or 'new:' + value
        out[slot] = value
    agree = lambda slot: a.get(slot) in ('a', 'sa')
    disagree = lambda slot: a.get(slot) in ('d', 'sd')

    def put(slot, value):
        out.pop(slot, None)
        if value is not None:
            out[slot] = value

    # 69: leaving the school gap alone rejects open chances only for someone who would leave differences alone.
    gap = a.get('EC-10/Common/3')
    if gap is not None:
        put('EC-10/Common/3', AGREE if gap in ('equalize', 'adequate') else gap if gap in ('skip', 'unsure')
            else DISAGREE if gap == 'local' and a.get('EC-10/D07b/main-aim') == 'none' else NEITHER)
    # 534 and 536: whether there is a government now comes first, and its answer decides.
    size = {'more': 'compulsory', 'same': 'compulsory', 'less': 'coexist', 'minimal': 'coexist'}.get(a.get('S1.c/Common/1'))
    state = a.get('S1.c/D08/state')
    put('S1.c/Common/1', 'voluntary' if state == 'no' else size or ('coexist' if state == 'yes' else a.get('S1.c/Common/1')))
    # 453: "fine for a couple who both want it" counts as calling the rule unjust only beside the answer on custom.
    advice = a.get('SO-12/Common/1')
    if advice is not None:
        put('SO-12/Common/1', advice if advice in ('skip', 'unsure') else AGREE if advice == 'wrong'
            or advice == 'choice' and agree('SO-12/D07i/custom') else DISAGREE if advice == 'good' else NEITHER)
    # 550 with the tenant's lawyer: one case is some support. Only rejecting both counts against.
    duty = ('S1.e/D07i/public-duty', 'NEW/tenant-lawyer')
    if any(a.get(s) is not None for s in duty):
        put(duty[0], AGREE if any(map(agree, duty)) else DISAGREE if all(map(disagree, duty)) else NEITHER)
    # 76: routine care and school are the main services the older "government" tick stood for.
    services = a.get('NEW/guaranteed-services')
    if isinstance(services, list):
        services = ['public'] if {'routine', 'school'} <= set(services) else ['none'] if 'no_guarantee' in services else ['other']
    # 293: each person stands for the factors the card names.
    claim = {'ancestry_person': ['ancestry'], 'culture_person': ['culture', 'values'], 'civic_person': ['citizenship', 'values']}.get(a.get('NEW/american-claim'))
    tax = {'rise_all': '1', 'rise_exempt': '1', 'flat': '2', 'fall': '3', 'other': '4', 'none': '5'}.get(a.get('NEW/tax-base'))
    for old, value in (('EC-11/Common/1', services), ('BE-13/Clarify/1', claim), ('EC-16/Common/1', tax)):
        put(old, value)
        put(REPLACED[old], value)
    # 367: rejecting one tax break is not rejecting support for marriage.
    if a.get('CU-04/Common/1') == 'support' and a.get('CU-04/D07e/marriage') == 'same':
        put('CU-04/D07e/marriage', None)
    # 14 and 15: the questions on today's public firms and co-ops now read the place each should have.
    for old, slot in (('EC-01/D07c/today-public', 'EC-01/D08b/public'), ('EC-01/D07c/today-coop', 'EC-01/D08b/coop')):
        place = a.get(slot)
        put(old, None if place is None else AGREE if place in ('regular', 'exception') else DISAGREE if place == 'ban' else NEITHER)
    # 101: now a checklist. One box alone is the old single answer. Several together are the old "only under conditions".
    trade = a.get('EC-18/Common/1')
    if isinstance(trade, list):
        put('EC-18/Common/1', trade[0] if len(trade) == 1 and trade[0] in ('open', 'strategic', 'managed') else 'conditional')
    # W-owners: the retired checklist of welcome owners is now the rows marked "glad".
    rows = {'investor': 1, 'working': 2, 'worker_coop': 3, 'public': 4, 'community': 5}
    glad = [kind for kind, n in rows.items() if a.get(f'EC-01/Common/{n}') == 'glad']
    glad += [kind for kind, slot in (('consumer_coop', 'NEW/owners-customers'), ('common', 'NEW/owners-common')) if a.get(slot) == 'glad']
    put('EC-01/Common/1/Preference', glad or None)
    # 598 and 599: a long jail term for a peaceful refusal carries the severity that two questions used to show.
    put('S3.e/Common/2', 'favor' if out.get('S3.e/Repair/sanction-range') == 'six_months' else None)
    return out


from ._model import TABLES
WHEN = TABLES['cases3.when']
SOURCES = TABLES['cases3.sources']


class Answers(dict):
    """Cases-3 answers, with the view that hand-written checks read."""

    def __init__(self, answers):
        super().__init__(quiet(offered(answers, WHEN, SOURCES)))
        # An older answer of "neither" is no answer either, so no check can read it as half a step toward a view.
        self.old = {slot: value for slot, value in older(self).items() if value not in (NEITHER, 'skip', 'unsure')}
