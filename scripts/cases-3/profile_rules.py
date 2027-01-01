"""Every profile's complete test, in words, from the two tables that the scorer and the matching step read. Writes profile-rules.json.

    python3 scripts/cases-3/profile_rules.py            write the file
    python3 scripts/cases-3/profile_rules.py --check    fail if the committed file differs

Kept by hand in profile-notes.json, because no table holds them: the sources of each profile and the doubts. `fewest`, the smallest
full match, is found by holders.py, and a test scores every one. `review_ids` are the cards of the approved reviews."""
import json
import re
import sys
from pathlib import Path

from build_scorer import written

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = HERE / 'profile-rules.json'
read = lambda p: json.loads((ROOT / p).read_text(encoding='utf-8'))
BANK = read('d8_runtime/cases-3-bank.json')['questions']
SOURCE, SCORER = written(), read('d8_runtime/_cases3/tables.json')['profiles']
TABLES = read('src/app/d8/reconcile-cases-3.json')
KINDS = read('src/app/d8/readings-cases-3.json')['kinds']
NOTES = read('scripts/cases-3/profile-notes.json')
SETTINGS = read('scripts/cases-3/settings.json')
MODE = SETTINGS['defining']
QUARTER = {'all': 'a quarter of them supported', 'asked': 'a quarter supported of those the person was asked about (every question of at least one supporting line was shown, answered or not)',
           'settled': 'a quarter supported of those the answers settle'}[SETTINGS['common_quarter_of']]
plain = lambda s: ' '.join((s or '').replace('**', '').split())
name = lambda p: re.sub(r' \([A-Z]{2}\)$', '', SOURCE[p]['name'])

GENERAL = [
    {'rule': 'Each belief is supported, opposed, both, or open. “Not sure”, a neutral answer, “something else”, a skip and a question never shown all leave it open. None of them counts against a profile.'},
    {'rule': 'An empty box counts as a no only where a rule here says “left empty”. The person must have ticked at least one real box, and not “something else”.', 'review_ids': ['C1', 'C2', 'C3', 'C4', 'C5', 'C6']},
    {'rule': 'Each defining belief is irreducible or an application. Nobody who rejects an irreducible belief holds the view. An application is a case or a consequence that most holders accept.'},
    {'rule': 'A full match needs every irreducible belief supported and none opposed. It must rest on at least three separate answers among the irreducible beliefs, the applications, and the answers that set a holder apart.'},
    {'rule': 'One irreducible belief left open gives a qualified match, and the card names it. At least as many open as supported gives none. Nor does one left open beside an application that is opposed, or one that the profile cannot be matched without.'},
    {'rule': 'Opposing an application, or answering both ways on it, gives a qualified match, and the card names it. So does holding a belief that contradicts the view. Leaving an application open costs nothing.', 'review_ids': ['M1']},
    {'rule': 'Below a match: shared beliefs if more irreducible beliefs are supported than opposed, otherwise not a match. An opposed irreducible belief always ends a match.', 'review_ids': ['END-1', 'PAGE-3', 'PAGE-6']},
    {'rule': f'A tradition also needs its common beliefs: {QUARTER}, at least 60 percent of the settled ones in favor, and support from two questions beyond those on its defining beliefs. A belief marked “partial” weighs half.'},
    {'rule': 'Then one step looks across profiles and only lowers results: rule-outs, limits, the answers that set a holder apart, the floor of three answers, and the pairs that contradict each other. When two profiles contradict each other and the answers support both, neither is a full match.'},
]


def question(slot):
    return ' '.join(x for x in (plain(BANK[slot]['lead']), plain(BANK[slot]['stem'])) if x)


def asked(slot, codes, other_than=False):
    label = lambda c: plain(BANK[slot]['options'][c.strip('~!')]).rstrip('.') + (' (left empty)' if c[0] == '~' else ' (and no other box)' if c[-1] == '!' else '')
    return {'question': question(slot), 'any_answer_but' if other_than else 'answers': [label(c) for c in codes]}


def belief(p, rule):
    b, t = SOURCE[p]['beliefs'][rule], SCORER[p]['beliefs'][rule]
    cites = '; '.join(f"{c['author']}, {c['title']}" + (' (supports part of it)' if c.get('part') else '') for c in b.get('cites', []))
    row = {'id': rule, 'belief': plain(b['claim']), 'strength': b['strength'] + (', provisional' if b.get('provisional') else ''),
           **{k: [[asked(*x) for x in line] for line in t[side]] for side, k in (('support', 'supported_by'), ('oppose', 'opposed_by'))},
           'source': cites and f'Checked against: {cites}.' or 'No passage recorded for this belief.'}
    if 'kind' in b:
        row.update(kind=b['kind'], kind_why=b['why'])
    if b.get('never_open'):
        row['left_open'] = 'No match, not even a qualified one.'
    if b.get('review'):
        row['review_ids'] = b['review']
    return row


def held(table, p):
    return [{'answers': [asked(x['slot'], x['codes']) for x in r['all']], 'shown': r['note'], **({'review_ids': [r['review']]} if r.get('review') else {})} for r in TABLES[table].get(p, [])]


def record(p):
    finding = p in TABLES['findings']
    both = lambda pairs: sorted(name(y if x == p else x) for x, y, *_ in pairs if p in (x, y))
    sources = [f"{s['author']}, {s['title']}" + (f" ({s['year']})" if s.get('year') else '') for s in NOTES['sources'][p]]
    row = {'id': p, 'name': name(p), 'kind': 'Finding' if finding else KINDS.get(p), 'sources': sources}
    if 'finding' in SOURCE[p]:
        row.update(shown_by_any_of=[[asked(*x) for x in line] for line in SCORER[p]['finding']], rule_outs=held('blocks', p), review_ids=SOURCE[p]['review'],
                   full_match_in_words='This is a finding and never a match. Any one of its answers shows it, unless a rule-out applies.', doubts=NOTES['doubts'].get(p, []))
        return row
    if SOURCE[p].get('review'):
        row['review_ids'] = SOURCE[p]['review']
    rules = SOURCE[p]['beliefs']
    families = {}
    for rule, b in rules.items():
        if b['role'] == 'defining':
            families.setdefault(b.get('family', rule), []).append(rule)
    defining = []
    for ids in families.values():
        one = belief(p, ids[0])
        if len(ids) > 1:
            one['also_read_as'] = [belief(p, r) for r in ids[1:]]   # one belief, counted once
        defining.append(one)
    apart = [{'answers': [asked(x['slot'], x['codes']) for x in need['all']], 'why': need['note'], 'a_different_answer': 'Qualified match.', 'no_answer': 'No effect.',
              **({'review_ids': [need['review']]} if need.get('review') else {})} for need in TABLES['confirm'].get(p, [])]
    apart += [{'any_one_of': [asked(x['slot'], x['codes']) for x in group], 'a_different_answer': 'Qualified match.', 'no_answer': 'Qualified match.'} for group in TABLES['deciding'].get(p, [])]
    counts = {t[0] for ids in families.values() for r in ids for line in SCORER[p]['beliefs'][r]['support'] for t in line if len(t) == 2}
    counts |= {x['slot'] for need in TABLES['confirm'].get(p, []) for x in need['all']} | {x['slot'] for g in TABLES['deciding'].get(p, []) for x in g}
    firm, cases = ([d['belief'].rstrip('.') for d in defining if d['kind'] == k] for k in ('irreducible', 'application'))
    what = 'its one irreducible belief' if len(firm) == 1 else f'all {len(firm)} irreducible beliefs'
    text = f"{'This is a finding and never a match. It is shown only with' if finding else 'A full match needs'} {what} supported and none opposed: {'; '.join(firm)}. "
    if not finding:
        text += 'It must also rest on at least three separate answers. '
        if cases:
            text += f"These usual beliefs count toward the three, and opposing one leaves a qualified match: {'; '.join(cases)}. "
        if SOURCE[p].get('tradition'):
            text += 'As a tradition it must also have enough of its common beliefs supported. '
        if TABLES['deciding'].get(p):
            text += 'Each of its deciding questions must be answered in its favor. '
    tail = [f"{n} {word if n == 1 else word + 's'}" for n, word in ((len(TABLES['limits'].get(p, [])), 'limit'), (len(TABLES['blocks'].get(p, [])), 'rule-out')) if n]
    text += f"None of its {' or '.join(tail)} may apply." if tail else ''
    fewest = NOTES['fewest'].get(p)
    doubts = list(NOTES['doubts'].get(p, []))
    bare = [d['belief'] for d in defining if d['source'].startswith('No passage')]
    if bare:
        doubts.append(f'Defining beliefs with no source passage on record: {len(bare)} of {len(defining)}.')
    doubts += [f"No answer can oppose “{d['belief'].rstrip('.')}”. Someone who rejects it is shown it as open." for d in defining if not d['opposed_by']]
    row.update(
        counts={'defining_beliefs': len(defining), 'irreducible': len(firm), 'usual_cases': len(cases), 'questions_that_can_count': len(counts), 'separate_answers_in_the_smallest_full_match': fewest and len(fewest)},
        full_match_in_words=text.strip(), defining=defining, typical=[belief(p, r) for r, b in rules.items() if b['role'] == 'common'], contradictory=[belief(p, r) for r, b in rules.items() if b['role'] == 'contrary'],
        answers_that_set_it_apart=apart, limits=held('limits', p), rule_outs=held('blocks', p),
        special=[{'when': f'“{question("BE-13/Common/1")}” is “{plain(BANK["BE-13/Common/1"]["options"]["irrelevant"])}”', 'effect': 'Not a match.', 'review_ids': ['PAGE-1']}] if p == 'CULT.06'
        else [{'when': 'always', 'effect': '“A vote settles it” and “it takes legal effect” count as one belief.', 'review_ids': ['DD-2']}] if p == 'AUTH.DD' else [],
        fewest_answers={'count': fewest and len(fewest), 'example': fewest and [asked(s, v if isinstance(v, list) else [v]) for s, v in fewest.items()]},
        contradicts=both(TABLES['incompatible']), never_shown_together=both(TABLES['impossible']), mixes=[{'with': name(y if x == p else x), 'note': n} for x, y, n in TABLES['mixes'] if p in (x, y)], doubts=doubts)
    return row


if __name__ == '__main__':
    assert MODE == 'irreducible-plus-evidence', 'The sentences on what a full match needs are written for that mode'
    assert not SETTINGS['common_for_all'], 'No sentence here says that every profile is held to the 60 percent'
    rows = [record(p) for p in SOURCE]
    text = json.dumps({'note': 'Written by scripts/cases-3/profile_rules.py. Do not edit.', 'general': GENERAL, 'profiles': rows}, ensure_ascii=False, indent=1) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            sys.exit('profile-rules.json is out of date. Run scripts/cases-3/profile_rules.py')
        print('ok')
    else:
        OUT.write_text(text, encoding='utf-8')
        print(len(text))
