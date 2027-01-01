"""What counts as an answer. Nothing here is saved or shown."""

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
    'NEW/bribe-abroad': ['harm'],
    'NEW/districts-pair/a': ['no_party'],
    'NEW/districts-pair/b': ['no_party'],
    'NEW/kennedy': ['else'],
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


class Ticks(list):
    """The boxes ticked that say something. An empty box says something only when `real`: at least one real box is ticked, and neither
    “something else” nor a box that excludes the others. `whole`: no ticked box was left out of this list."""
    whole = real = False


def quiet(a, exclusive=None):
    """Only the answers that take a position. A skip, “not sure”, neutral and “something else” are all no answer."""
    out = {}
    for slot, value in a.items():
        none = (*(NO_POSITION if slot not in DEFINITE_OTHER else ('n',)), *MORE_NO_POSITION.get(slot, ()))
        if isinstance(value, list):
            kept = Ticks(v for v in value if v not in none)
            kept.whole = len(kept) == len(value)
            kept.real = kept.whole and not set(kept) & set((exclusive or {}).get(slot, ()))
            if kept:
                out[slot] = kept
        elif value not in none and value not in ('skip', 'unsure'):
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
