"""Every profile's complete test, in words, from the tables and the code the scorer runs. Writes profile-rules.json.

    python3 scripts/cases-3/profile_rules.py            write the file
    python3 scripts/cases-3/profile_rules.py --check    fail if the committed file differs, or if anything is left out

Three inputs are kept by hand, because no table holds them: the sources of each profile, the doubts, and the smallest example
found by search for each full match. All three are in profile-notes.json, and a test scores every example."""
import importlib
import json
import os
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path[:0] = [str(HERE), str(ROOT)]
OUT = HERE / 'profile-rules.json'

read = lambda p: json.loads((ROOT / p).read_text(encoding='utf-8'))
BANK = read('d8_runtime/cases-3-bank.json')['questions']
CATALOG = read('src/lib/d8/cases-3-catalog.json')
TABLES = read('src/app/d8/reconcile-cases-3.json')
READINGS = read('src/app/d8/readings-cases-3.json')
NOTES = read('scripts/cases-3/profile-notes.json')
REVIEW = read('scripts/cases-3/check-review.json')['checks']
KINDS = read('scripts/cases-3/belief-kinds.json')
MODE = read('scripts/cases-3/settings.json')['defining']
plain = lambda s: ' '.join((s or '').replace('**', '').split())
name = lambda p: CATALOG['names'][p].rsplit(' (', 1)[0] if CATALOG['names'][p].endswith(')') else CATALOG['names'][p]


def question(slot):
    q = BANK[slot]
    return ' '.join(x for x in (plain(q['lead']), plain(q['stem'])) if x)


def label(slot, code=None):
    return plain(BANK[slot]['stem']) if code is None else plain(BANK[slot]['options'][code]).rstrip('.')


def asked(slot, codes):
    return {'question': question(slot), 'answers': [label(slot, c.rstrip('!')) + (' (and no other box)' if c.endswith('!') else '') for c in codes]}


ways = lambda side: [[asked(s, c) for s, c in line] for line in side]


def belief(rule, source):
    row = {'belief': plain(rule['claim']), 'strength': {'full': 'full', 'partial': 'partial'}.get(rule['quality'], 'not tested') + (', provisional' if rule['tentative'] else ''),
           'supported_by': ways(rule['support']), 'opposed_by': ways(rule['oppose'])}
    if rule.get('cases'):
        row['averaged_over'] = {'how': 'The belief takes the average direction of these answers, and not one answer alone.', 'questions': [question(s) for s in rule['cases'] if s in BANK]}
    row['source'] = source
    return row


# What the older files call a grade before the last checks, said once at the top of the file and not in every check.
GENERAL = [
    'The steps run in this order. First the older general test and the older checks, which can raise a profile to a qualified match or take a match away. Then the rules on defining beliefs. Last the step across profiles, which only ever lowers a result.',
    'Each belief is supported, opposed, both, or open. “Not sure”, a skip, and a question never shown all leave it open. None of them counts against a profile.',
'Each defining belief is marked irreducible or application. Nobody who rejects an irreducible belief holds the view. An application is a case or a consequence that most holders accept.',
    'A full match needs every irreducible belief supported and none opposed. It must also rest on at least three separate answers among the irreducible beliefs, the applications, and the answers that set a holder apart. One open irreducible belief makes the profile a qualified match at most, and the card names it. One opposed irreducible belief leaves shared beliefs at most. So does leaving as many of them open as are supported, or leaving one open while disagreeing with an application.',
    'Disagreeing with an application lowers a full match to qualified, and the card names it. Leaving one open costs nothing, as long as three other answers support the view. Where the survey asks fewer than three questions about a view, it stops at a qualified match.',
    'The older general test for a tradition: at least half of the defining evidence is settled and at least 65 percent of it is in favor, at least a quarter of the common beliefs are supported, at least half of the settled common evidence is in favor, and answers beyond the defining ones come from at least two more questions. For a full match, 85 percent of the defining evidence and 65 percent of the common evidence must be in favor.',
    'The older general test for every other kind: at least 60 percent of the defining evidence is settled and at least 75 percent of it is in favor. A profile with very few beliefs may pass with half settled if all of it is in favor.',
    'Shares weigh each belief. A belief marked “partial” counts for less than one marked “full”.',
    'The step across profiles applies the rule-outs, the limits, the answers that set a holder apart, the floor of three answers, and the pairs that contradict each other. When two profiles contradict each other and the answers support both, neither is a full match.',
]


def tidy(text):
    """Join what the older code asks in three places, and drop its double negatives."""
    text = text.replace('not: a defining belief is opposed and not: two defining beliefs are opposed', 'no defining belief is opposed')
    text = text.replace('not (a defining belief is opposed) and not: two defining beliefs are opposed', 'no defining belief is opposed')
    for a, b in (('not: it is held as research only and ', ''), (' and not: it is held as research only', ''), ('not: it counts as a match so far', 'it is not a match so far'), ('not: a defining belief is opposed', 'no defining belief is opposed'),
                 ('not: there is a reservation', 'there is no reservation'), ('not: there is a flag and ', ''), (' and not: there is a flag', ''), ('not: a required belief is missing', 'no required belief is missing'),
                 ("its grade is one of ('full', 'qualified')", 'it is a full or qualified match so far'), ("its label is none of ('specific finding', 'shared outlook')", 'it is not a finding'),
                 ('not: the person', 'it is not so that the person'), ('not (the person', '(it is not so that the person')):
        text = text.replace(a, b)
    return text


def families(p, role):
    """Rules on one belief count once, so they are one entry with several readings."""
    out = {}
    for rule_id, rule in CATALOG['rules'][p].items():
        usual = rule.get('kind') == 'application'
        if (rule['role'] == role and not usual) or (usual and role == 'Core'):
            out.setdefault(rule['family'], []).append((rule_id, rule))
    return out


def record(p, words):
    defining, added = [], words['rebuilt'].ADDED.get(p, {})
    sources = [f"{s['author']}, {s['title']}" + (f" ({s['year']})" if s.get('year') else '') for s in NOTES['sources'][p]]
    for rows in families(p, 'Core').values():
        rule_id, rule = rows[0]
        mine = added.get(rule_id)
        if mine:
            s = mine['source']
            source = f"{mine['passage']}. " + ('From the approved description.' if isinstance(s, str) else f"From {s['author']}, {s['title']}.")
        elif p in words['rebuilt'].RULES:
            source = 'From ' + '; '.join(f"{s['author']}, {s['title']}" for s in words['rebuilt'].RULES[p][rule_id][4]) + '.'
        elif rule.get('cites'):
            source = 'Inherited from edition 08.9 and later checked against: ' + '; '.join(f"{c['author']}, {c['title']}" + (' (supports part of it)' if c.get('part') else '') for c in rule['cites']) + '.'
        else:
            source = 'Inherited from edition 08.9 with no passage recorded. The profile as a whole rests on: ' + '; '.join(sources) + '.'
        one = belief(rule, source)
        firm = [i for i, _ in rows if KINDS[i]['kind'] == 'irreducible']
        one['kind'], one['kind_why'] = ('irreducible', KINDS[firm[0]]['why']) if firm else ('application', KINDS[rule_id]['why'])
        one['status'] = mine['status'] if mine else 'rebuilt' if p in words['rebuilt'].RULES else 'inherited'
        if len(rows) > 1:
            one['also_read_as'] = [belief(r, 'The same belief, counted once.') for _, r in rows[1:]]
        defining.append(one)
    role = lambda r: [belief(x, 'Cited in the catalog: ' + '; '.join(c['title'] for c in x['cites']) if x.get('cites') else 'No source recorded.') for _, x in [y for f in families(p, r).values() for y in f]]
    required = []
    for need in TABLES['confirm'].get(p, []):
        required.append({'answers': [asked(x['slot'], x['codes']) for x in need['all']], 'why': need['note'], 'this_answer': 'Counts toward the three answers a full match rests on.',
                         'a_different_answer': 'Qualified match.', 'no_answer': 'No effect. The same for “not sure”, a neutral answer, a skip, or a box left empty.'})
    for group in TABLES['deciding'].get(p, []):
        required.append({'any_one_of': [asked(x['slot'], x['codes']) for x in group], 'this_answer': 'Counts toward the three answers a full match rests on.', 'a_different_answer': 'Qualified match.', 'no_answer': 'Qualified match.'})
    held = lambda table: [{'answers': [asked(x['slot'], x['codes']) for x in r['all']], 'shown': r['note']} for r in TABLES[table].get(p, [])]
    special = [dict(x, when=tidy(x['when'])) for x in words['checks'](p)]
    special += words['signature'](p)
    for rule_id, stand in words['stand_ins'](p):
        special.append({'when': 'the question made for this belief is answered', 'effect': f'The belief “{plain(CATALOG["rules"][p][rule_id]["claim"])}” is read from that question alone: “{question(stand)}” Without it, related answers stand in.', 'where': 'the table of dedicated questions'})
    special += words['display'](p)
    fewest = NOTES['fewest'].get(p)
    finding = p in TABLES['findings'] or p == 'AUTH.RAC'
    firm, cases = ([d['belief'].rstrip('.') for d in defining if d['kind'] == k] for k in ('irreducible', 'application'))
    asks = {x['question'] for d in defining for e in (d, *d.get('also_read_as', [])) for way in e['supported_by'] for x in way} | {x['question'] for r in required for x in r.get('answers', r.get('any_one_of'))}
    count = 'its one defining belief' if len(firm) == 1 else f'all {len(firm)} defining beliefs'
    text = 'This is a finding and never a match. ' if finding else ''
    if firm:
        text += f"{'It is shown only with' if finding else 'A full match needs'} {count} supported and none opposed: {'; '.join(firm)}. "
    if firm and not finding:
        text += ('It must also rest on at least three separate answers. ' if len(asks) > 2 else f'It would also have to rest on three separate answers, and the survey asks only {len(asks)} questions about it. So it stops at a qualified match until there are more. ')
        if cases:
            text += f"These usual beliefs count toward the three, and disagreeing with one leaves a qualified match: {'; '.join(cases)}. "
        if TABLES['confirm'].get(p):
            text += 'So do the answers listed under answers_that_set_it_apart. '
        if TABLES['deciding'].get(p):
            text += 'One of its deciding questions must be answered in its favor. '
    kind = READINGS['kinds'].get(p)
    if kind == 'Political tradition' and p not in words['rebuilt'].RULES and firm:
        text += 'As a tradition it must also have enough common beliefs on its side: a quarter of them supported, at least 65 percent of the settled ones in favor, and two or more of its questions. '
    if TABLES['limits'].get(p) or TABLES['blocks'].get(p):
        counts = [f"{n} {word if n == 1 else word + 's'}" for n, word in ((len(TABLES['limits'].get(p, [])), 'limit'), (len(TABLES['blocks'].get(p, [])), 'rule-out')) if n]
        text += f"None of its {' or '.join(counts)} may apply. "
    return {'id': p, 'name': name(p), 'kind': 'Finding' if finding else kind, 'counts': {'defining_beliefs': len(defining), 'irreducible': len(firm), 'usual_cases': len(cases), 'questions_that_can_count': len(asks), 'separate_answers_in_the_smallest_full_match': fewest and len(fewest)}, 'defining': defining, 'typical': role('Typical'), 'contradictory': role('Contradictory'),
            'answers_that_set_it_apart': required, 'limits': held('limits'), 'rule_outs': held('blocks'), 'special': special,
            'full_match_in_words': text.strip(), 'fewest_answers': {'count': fewest and len(fewest), 'example': fewest and [asked(s, v if isinstance(v, list) else [v]) for s, v in fewest.items()]},
            'contradicts': sorted({name(y if x == p else x) for x, y, *_ in TABLES['incompatible'] if p in (x, y)}), 'never_shown_together': sorted(name(y if x == p else x) for x, y in TABLES['impossible'] if p in (x, y)), 'mixes': [{'with': name(y if x == p else x), 'note': n} for x, y, n in TABLES['mixes'] if p in (x, y)],
            'doubts': NOTES['doubts'].get(p, []) + found_doubts(defining, special, p in words['rebuilt'].RULES)}


def moved():
    """(file, line at the review) -> the line now: the same code, nearest to where it was."""
    out = {}
    for x in REVIEW.values():
        for f, line, code in x['at']:
            if line and (ROOT / 'd8_runtime/_cases3' / f).exists():
                text = (ROOT / 'd8_runtime/_cases3' / f).read_text(encoding='utf-8').split('\n')
                same = [n for n, t in enumerate(text, 1) if t.strip() == code]
                out[f, line] = min(same, key=lambda n: abs(n - line)) if same else line
    return out


MOVED = moved()
everywhere = lambda profile, start='': [{'review_id': k, 'when': x['when'], 'effect': x['effect'], 'where': '; '.join(f for f, _, _ in x['at'])} for k, x in REVIEW.items() if profile in x['profiles'] and k.startswith(start)]


def found_doubts(defining, special, rebuilt):
    """What a reader could hold against a test, as far as the tables themselves show it."""
    out = []
    old = [d['belief'] for d in defining if 'with no passage recorded' in d['source']]
    if old:
        out.append(f"Defining beliefs from edition 08.9 with no source passage on record: {len(old)} of {len(defining)}.")
    for d in defining:
        if d['supported_by'] and not d['opposed_by']:
            out.append(f"No answer can oppose “{d['belief'].rstrip('.')}”. Someone who rejects it is shown it as open.")
    pairs = []
    key = lambda x: (x['question'], tuple(x['answers']))
    for i, a in enumerate(defining):
        for b in defining[i + 1:]:
            one = {key(w[0]) for w in a['supported_by'] if len(w) == 1}
            two = {key(w[0]) for w in b['supported_by'] if len(w) == 1}
            hit = [x[0] for x in sorted(one) for y in sorted(two) if x[0] == y[0] and set(x[1]) & set(y[1])]
            if hit:
                pairs.append(f"One answer can support both “{a['belief']}” and “{b['belief']}”. The question is “{hit[0][-160:]}”")
    out += pairs
    dead = sum('this survey no longer' in s['when'] or 'can no longer see' in s['when'] for s in special)
    if dead:
        out.append(f"Older checks that name an answer or a question this survey no longer has: {dead}. That part of each can never apply.")
    raised = sum(s['effect'].startswith(('Held at, or raised to', 'Raised to')) for s in special)
    if raised and not rebuilt:
        out.append(f"{raised} older {'check' if raised == 1 else 'checks'} can give a qualified match by a route of {'its' if raised == 1 else 'their'} own, without counting the defining beliefs.")
    return out


label_of = lambda text: text if len(text) < 140 else '…' + text[-120:]


def build():
    from checks_in_words import Words, branches, checks
    model, older, rebuilt = (importlib.import_module('d8_runtime._cases3.' + m) for m in ('_model', 'older', 'rebuilt'))
    words = Words(BANK, model.TABLES, older.Answers, label)
    direct = {**{r: k for r, (k, _) in model.TABLES['repair07.direct'].items()}}

    def display(p):
        out = [{'when': 'more defining beliefs are opposed than supported', 'effect': 'Not a match.', 'where': 'the page, before the step across profiles'}] if p != 'AUTH.RAC' else []
        if p == 'CULT.06':
            out.append({'when': f'“{label("BE-13/Common/1")}” is “{label("BE-13/Common/1", "irrelevant")}”', 'effect': 'Not a match.', 'where': 'the page, before the step across profiles'})
        if p == 'ECON.03':
            out.append({'when': 'it is at shared beliefs and no defining belief is opposed', 'effect': 'The card lists the defining beliefs that are still open.', 'where': 'the page, before the step across profiles'})
        if p == 'AUTH.POP':
            out.append({'when': 'all three defining beliefs are supported and none is opposed', 'effect': 'Full match. An older check held it at a finding.', 'where': 'the last check of the scorer'})
        if p in rebuilt.RULES:
            out.append({'when': 'always', 'effect': 'This profile is scored from its beliefs alone. No older check applies.', 'where': 'the last check of the scorer'})
        elif p != 'AUTH.RAC':
            out += [{'when': 'an irreducible belief is opposed', 'effect': 'At most shared beliefs.', 'where': 'the last check of the scorer'},
                    {'when': 'an irreducible belief is unsettled', 'effect': 'At most a qualified match. The card names the belief and the question that would settle it.', 'where': 'the step across profiles'},
                    {'when': 'no more irreducible beliefs are supported than are open, or one is open and a usual case is opposed', 'effect': 'No match, whatever an older route gives. At most shared beliefs.', 'where': 'the last check of the scorer', 'review_ids': ['END-2']}]
        return out
    def signature(p):
        out = []
        if p in rebuilt.RULES:
            return out
        for rule_id in model.TABLES['candidate.required'].get(p, []):
            r = CATALOG['rules'][p].get(rule_id)
            if r:
                out.append({'when': f'“{plain(r["claim"])}” is not supported', 'effect': 'Not a match in the older general test.', 'where': 'the table of required beliefs'})
        if p in model.TABLES['candidate.signatures']:
            groups = [[i if i in CATALOG['rules'][p] else p + '.' + i for i in part.split('/')] for part in model.TABLES['candidate.signatures'][p].split()]
            named = [' or '.join(f'“{plain(CATALOG["rules"][p][i]["claim"])}”' for i in g if i in CATALOG['rules'][p]) for g in groups]
            out.append({'when': 'fewer than half of these beliefs, which set the tradition apart, are supported: ' + '; '.join(x for x in named if x), 'effect': 'Not a match in the older general test.', 'where': 'the table of distinctive beliefs'})
        return out
    os.environ.pop('CASES3_MODE', None)
    help_ = {'signature': signature, 'rebuilt': rebuilt, 'checks': lambda p: [] if p in rebuilt.RULES else checks(words, p), 'display': display,
             'stand_ins': lambda p: [(r, k) for r, k in direct.items() if r in CATALOG['rules'][p] and k in BANK]}
    rows = [record(p, help_) for p in CATALOG['names']]
    # Nothing hidden: every rule of the scorer is in a record, and so is every branch of its code that names the profile.
    for p, row in zip(CATALOG['names'], rows):
        listed = sum(1 + len(d.get('also_read_as', [])) for d in row['defining']) + len(row['typical']) + len(row['contradictory'])
        assert listed == len(CATALOG['rules'][p]), p
        if p in rebuilt.RULES:
            continue
        at = {(x['where'].split(':')[0], int(x['where'].split(':')[1])) for x in row['special'] if ':' in x['where']}
        left = [b for b in sorted(branches(p)) if not any(f == b[0] and b[1] <= line <= b[2] for f, line in at)]
        for f, first, _ in left:
            said = NOTES['branches'].get(f'{p} {f}')
            row['special'].append({**(said or {'when': 'not read by this script', 'effect': 'There is a branch for this profile that the script did not put into words.'}), 'where': f'{f}:{first}'})
        for x in row['special']:
            said = NOTES['branches'].get(f"{p} {x['where'].split(':')[0]}")
            if said and (p == 'AUTH.RAC' or 'cannot put' in x['effect'] + x['when']):
                x.update(said)
        # An id for each older check: profile, file, and its place among the checks of that file.
        seen = {}
        for x in row['special']:
            f, _, line = x['where'].partition('.py:')
            if line:
                seen[f] = seen.get(f, 0) + 1
                x['id'] = f'{p}/{f}/{seen[f]}'
        # The review of these checks has ids of its own. Each is on the entry for the same lines, and what the reader of the code
        # does not see, such as averages and swapped beliefs, is added in the review's own words.
        joined = set()
        for name_, x in REVIEW.items():
            if p not in x['profiles'] and x['profiles']:
                continue
            for f, line, _ in x['at']:
                now = MOVED.get((f, line)) if line else None
                near = [e for e in row['special'] if now and 'id' in e and e['where'].startswith(f + ':') and now - 1 <= int(e['where'].split(':')[1]) <= now + 3]
                for e in near[:1] or []:
                    e.setdefault('review_ids', []).append(name_) if name_ not in e.get('review_ids', []) else None
                    joined.add(name_)
            if name_ not in joined and p in x['profiles']:
                row['special'].append({'when': x['when'], 'effect': x['effect'], 'where': '; '.join(f'{f}:{MOVED.get((f, l), l)}' if l else f for f, l, _ in x['at']), 'review_ids': [name_]})
    return rows


if __name__ == '__main__':
    assert MODE == 'irreducible-plus-evidence', 'The sentences on what a full match needs are written for that mode'
    text = json.dumps({'note': 'Written by scripts/cases-3/profile_rules.py from the scorer. Do not edit.', 'general': GENERAL, 'checks_on_every_profile': everywhere('ALL'), 'checks_that_no_longer_run': everywhere('SOC.03', 'PRR-') + everywhere('OUT.09', 'RAD-'), 'profiles': build()}, ensure_ascii=False, indent=1) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            sys.exit('profile-rules.json is out of date. Run scripts/cases-3/profile_rules.py')
        print('ok')
    else:
        OUT.write_text(text, encoding='utf-8')
        print(len(text))
