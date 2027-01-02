"""What the admin pages should show, worked out from the sources and the build's own checks. matching-map.test.mjs compares
src/lib/admin/matching-map.ts with this, so the two cannot drift apart. It prints JSON and changes nothing.

    python3 scripts/cases-3/admin_facts.py"""
import itertools
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from apply_drafts import belief_value, question_value  # noqa: E402
import build_scorer as b  # noqa: E402

HERE, ROOT, load = b.HERE, b.ROOT, b.load
source, bank, cards, across = b.written(), load(ROOT / 'd8_runtime/cases-3-bank.json')['questions'], load(ROOT / 'src/app/d8/cases-3-cards.json'), load(b.ACROSS)
raw, shared = load(HERE / 'profiles.json'), load(HERE / 'beliefs.json')
lines = lambda rows, where: [b.parse(x, bank, where) for x in rows]
# The issue stances and their findings are read from their own source, and never share a belief.
stances = load(HERE / 'stances.json')
profiles, reads, holds, denies = {}, {s: set() for s in bank}, {}, {}
for p, x in {**source, **stances}.items():
    beliefs = {k: {**v, **{side: lines(v[side], k) for side in ('support', 'oppose')}} for k, v in x.get('beliefs', {}).items()}
    firm = [v for v in beliefs.values() if v['role'] == 'defining']
    behind = {t[0] for v in firm for line in v['support'] for t in line if len(t) == 2} or {t[0] for line in lines(x.get('finding', []), p) for t in line}
    profiles[p] = {'defining': len(firm), 'irreducible': sum(v['kind'] == 'irreducible' for v in firm), 'questions': len(behind), 'beliefs': len(beliefs), 'never_open': [k for k, v in beliefs.items() if v.get('never_open')],
                   'finding': sorted({f'{t[0]} {c}' for line in lines(x.get('finding', []), p) for t in line for c in t[1]})}
    used = [(side, t) for v in beliefs.values() for side in ('support', 'oppose') for line in v[side] for t in line] + [('finding', t) for line in lines(x.get('finding', []), p) for t in line]
    used += [(kind, [t['slot'], t['codes']]) for kind in ('blocks', 'limits', 'confirm') for rule in across[kind].get(p, []) for t in rule['all']]
    used += [('deciding', [t['slot'], t['codes']]) for group in across['deciding'].get(p, []) for t in group]
    for effect, (slot, codes, *other) in used:
        reads[slot] |= {' '.join((p, effect, c.strip('~!'))) for c in (codes if not other else [c for c in bank[slot]['ids'] if c not in codes])}
    holds[p] = [line for v in firm for line in v['support']]
    denies[p] = [line for v in beliefs.values() for line in (v['oppose'] if v['role'] == 'defining' else v['support'] if v['role'] == 'contrary' else [])] + [[[t['slot'], t['codes']] for t in r['all']] for r in across['blocks'].get(p, [])]
# As `behind` in checks.py.
touch = lambda line, no: all(any(t[0] == s[0] and len(s) == 2 and {c.rstrip('!') for c in s[1]} & {c.rstrip('!') for c in t[1]} for s in line) for t in no if len(t) == 2)
behind = lambda a, c: any(touch(line, no) for line in holds[a] for no in denies[c])
outputs = b.outputs()   # Runs every check of the build, and stops here if one fails.
print(json.dumps({
    'built': all(path.read_text(encoding='utf-8') == text for path, text in outputs.items()), 'profiles': profiles,
    'reads': {s: sorted(r) for s, r in reads.items()}, 'against': sorted(f'{x}|{y}' for x, y in itertools.combinations(sorted({**source, **stances}), 2) if behind(x, y) or behind(y, x)),
    'questions': {s: question_value(s, bank, cards) for s in bank}, 'stances': sorted(stances), 'unscored': sorted(s for g in load(HERE / 'unscored.json').values() if isinstance(g, dict) for s in g['slots']),
    'beliefs': {f'{p} {k}': belief_value(v, shared) for p, x in raw.items() for k, v in x['beliefs'].items()},
}, ensure_ascii=False))
