"""Score the cases-3 profiles from one table (tables.json, built from scripts/cases-3/profiles.json).

A belief is supported when every answer on one of its support lines is given, and opposed in the same way. Its rules:
1. A profile needs all its irreducible beliefs supported and none opposed. One left open gives a qualified match, as long as
   more are supported than open and no usual case is opposed.
2. A tradition also needs enough of the common beliefs that usually go with it.
3. Below a match: shared beliefs if more defining beliefs are supported than opposed, otherwise not a match.
Three separate answers, usual cases opposed, limits, rule-outs and contradictory pairs are read after this, across all profiles
(src/app/d8/reconcile.ts)."""
from collections import defaultdict
import json
import os
from pathlib import Path

from .answers import offered, quiet

TABLES = json.loads(Path(__file__).with_name('tables.json').read_text(encoding='utf-8'))
MODES = ('minimum-three-defining', 'by-kind', 'irreducible-plus-evidence')
# settings.json chooses. A run that compares them can name another in CASES3_MODE, and the matching step reads the same name.
MODE = os.environ.get('CASES3_MODE') or TABLES['mode']
if MODE not in MODES:
    raise ValueError(f'Unknown CASES3_MODE: {MODE}')
# What a tradition needs of its common beliefs: a quarter supported, 60 percent of the settled ones in favor, and answers to two
# questions beyond those on its defining beliefs. A partial belief weighs half.
SUPPORTED, IN_FAVOR, BEYOND = .25, .60, 2
WEIGHT = {'full': 1.0, 'partial': .5}


def holds(answers, slot, codes, other_than=False):
    """`code!` is that box and no other. `~code` is that box left empty. `other_than` is true for no answer as well."""
    value = answers.get(slot)
    if other_than:
        return not holds(answers, slot, codes)
    if not isinstance(value, list):
        return value in codes
    return bool(set(value) & set(codes)) or value.whole and len(value) == 1 and value[0] + '!' in codes \
        or value.real and any(c[0] == '~' and c[1:] not in value for c in codes)


def read(belief, answers):
    """1 supported, -1 opposed, 0 both, None open, and the questions that say so on each side."""
    hits = [[line for line in belief[side] if all(holds(answers, *t) for t in line)] for side in ('support', 'oppose')]
    value = None if not any(hits) else 0 if all(hits) else 1 if hits[0] else -1
    return value, [sorted({t[0] for line in lines for t in line if len(t) == 2}) for lines in hits]


def blank():
    return dict(Core=None, Typical=None, conflicts=[], evidence=[])


def enough_in_common(beliefs, found):
    """Does a tradition have enough of its common beliefs? A question that already speaks for a defining belief is not counted twice."""
    used = {s for k, b in beliefs.items() if b['role'] == 'defining' for side in found[k][1] for s in side}
    common = [(WEIGHT[b['strength']], *found[k]) for k, b in beliefs.items() if b['role'] == 'common']
    supported = sum(w for w, value, _ in common if value == 1)
    votes = [(w, value, set(sides[0] + sides[1]) - used) for w, value, sides in common if value is not None]
    votes = [v for v in votes if v[2]]
    load = defaultdict(float)
    for w, _, slots in votes:
        for s in slots:
            load[s] += w / len(slots)
    total = favor = 0
    for w, value, slots in votes:
        mass = sum(w / len(slots) / max(1, load[s]) for s in sorted(slots))
        total += mass
        favor += mass * (value + 1) / 2
    beyond = {s for _, value, slots in votes if value == 1 for s in slots}
    return bool(total) and supported >= SUPPORTED * len(common) and favor >= IN_FAVOR * total - 1e-9 and len(beyond) >= BEYOND


def finding(rows, answers):
    """A finding reads single answers and describes them. It is never a match."""
    row = dict(**blank(), fields={}, kind='finding', superseded=[], missing=[], publishable=False, display='conditions', policy='')
    met = [all(holds(answers, *t) for t in line) for line in rows]
    for line, yes in zip(rows, met):
        for slot, _ in line:
            row['fields'].setdefault(TABLES['headings'][slot], blank())['evidence'].append(dict(slot=slot, condition=slot, met=yes))
    row['signals'] = [slot for line, yes in zip(rows, met) if yes for slot, _ in line]
    row['grade'] = row['baseline'] = 'scoped' if any(met) else 'hidden'
    row.update(possible=len(rows), observed=sum(any(s in answers for s, _ in line) for line in rows))
    return row


def score(profile, answers):
    beliefs = profile['beliefs']
    found = {k: read(b, answers) for k, b in beliefs.items()}
    needed = lambda b: b['role'] == 'defining' and (MODE == MODES[0] or b['kind'] == 'irreducible')
    row = dict(**blank(), fields={heading: blank() for heading in profile['headings']}, kind='profile', superseded=[], missing=[])
    for k, b in beliefs.items():
        contrary = b['role'] == 'contrary'
        role = 'Contradictory' if contrary else 'Core' if needed(b) else 'Typical'
        # Holding a contrary belief goes against the view. Rejecting one is no evidence for it.
        for sign, slots in ((-100.0, found[k][1][0]),) if contrary else zip((100.0, -100.0), found[k][1]):
            for slot in slots:
                item = dict(claim=k, slot=slot, role=role, weight=0 if contrary else round(WEIGHT[b['strength']] / len(slots), 4), value=sign / 2 if answers[slot] in ('a', 'd') else sign)   # plain agreement is half of strong
                if b['role'] == 'defining' and not needed(b):
                    item['usual'] = True
                field = row['fields'][TABLES['headings'][slot]]
                row['evidence'].append(item)
                field['evidence'].append(item)
                if sign < 0 and k not in field['conflicts']:
                    field['conflicts'].append(k)
            if sign < 0 and slots:
                row['conflicts'].append(k)
    for part in (row, *row['fields'].values()):
        for role in ('Core', 'Typical'):
            items = [e for e in part['evidence'] if e['role'] == role]
            if items:
                part[role] = round(sum(e['value'] * e['weight'] for e in items) / sum(e['weight'] for e in items), 1)
    # Beliefs of one family are one belief read in two ways.
    core = defaultdict(list)
    for k, b in beliefs.items():
        if needed(b):
            core[b.get('family', k)].append(k)
    yes, no, both, left = [], [], [], []
    for names in core.values():
        seen = {found[k][0] for k in names} - {None}
        (left if not seen else yes if seen == {1} else no if seen == {-1} else both).append(names[0])
    against = [k for k, b in beliefs.items() if b['role'] == 'defining' and not needed(b) and found[k][0] in (0, -1)
               or b['role'] == 'contrary' and found[k][0] == 1]
    match = len(yes) > len(left) and not no and not both and not (left and against and MODE == MODES[2])
    if match and (not profile.get('tradition') or enough_in_common(beliefs, found)):
        grade, policy = 'qualified' if left else 'full', ''
    else:
        grade = 'shared' if len(yes) > len(no) else 'hidden'
        policy = ('' if grade == 'hidden' else 'Your answers support what defines this tradition, but too few of the beliefs that usually go with it.' if match
                  else 'Your answers support part of what defines this view and go against another part.' if no or both
                  else 'Your answers support part of what defines this view, but leave too much of it open for a match.')
    row.update(grade=grade, baseline=grade, policy=policy, unsettled=left + both + no, opposed=no + both, against=against,
               split=dict(support=[k for k, b in beliefs.items() if needed(b) and found[k][1][0]], oppose=[k for k, b in beliefs.items() if needed(b) and found[k][1][1]]),
               possible=len(core), observed=len(core) - len(left), eligible=grade in ('full', 'qualified'), publishable=grade == 'full',
               review=bool(policy or row['conflicts']), display='balance' if grade == 'full' else 'position' if yes or no or both else 'insufficient')
    return row


def evaluate89(given):
    """Called `evaluate89` because every edition's entry point has that name."""
    answers = quiet(offered(given, TABLES['when'], TABLES['sources']), TABLES['exclusive'])
    return {name: finding(p['finding'], answers) if 'finding' in p else score(p, answers) for name, p in TABLES['profiles'].items()}
