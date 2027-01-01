"""One logic check: changing one answer from for a profile to against it never raises that profile.

python3 scripts/cases-3/flip.py QUESTIONS [SEED] [FOLDER]. It starts from the sincere holder of each view (holders.json), and from
the answer sheets in FOLDER when one is named. Each is scored again with one answer changed, for up to QUESTIONS questions of
the profile. src/app/d8/flip-cases-3.test.mjs puts both through the matching step and compares the grades."""
import json
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1])]
from d8_runtime import cases3  # noqa: E402
from route import Survey  # noqa: E402

ROOT = HERE.parents[1]
BANK = cases3.bank()
RULES = json.loads((ROOT / 'src/lib/d8/cases-3-catalog.json').read_text(encoding='utf-8'))['rules']
TABLES = json.loads((ROOT / 'src/app/d8/reconcile-cases-3.json').read_text(encoding='utf-8'))
# Card 608: a ballot open only to parties with wide support is still an open one. It limits a match and opposes no belief.
PARTLY_FOR = {('S5a.a/Common/1', 'restricted')}


def sides(profile):
    """slot -> codes that support a belief of the profile or meet a requirement, and codes that oppose one or count against it."""
    good, bad = {}, {}
    for rule in RULES.get(profile, {}).values():
        for side, box in (('support', good), ('oppose', bad)) if rule['role'] != 'Contradictory' else (('support', bad), ('oppose', good)):
            for group in rule[side]:
                for slot, codes in group:
                    box.setdefault(slot, set()).update(codes)
    for need in TABLES['confirm'].get(profile, []):
        for row in need['all']:
            good.setdefault(row['slot'], set()).update(row['codes'])
    for group in TABLES['deciding'].get(profile, []):
        for row in group:
            good.setdefault(row['slot'], set()).update(row['codes'])
    for table in ('blocks', 'limits'):
        for rule in TABLES[table].get(profile, []):
            # A rule on several answers together says nothing about one of them.
            for row in rule['all'] if len(rule['all']) == 1 else ():
                bad.setdefault(row['slot'], set()).update(row['codes'])
    # An answer that opposes a defining belief is against the profile even when a common belief likes it.
    core = {side: {(slot, c) for r in RULES.get(profile, {}).values() if r.get('kind') for line in r[side] for slot, codes in line for c in codes} for side in ('support', 'oppose')}
    for slot, c in core['oppose'] - core['support']:
        good.get(slot, set()).discard(c)
    for slot, c in core['support'] - core['oppose']:
        bad.get(slot, set()).discard(c)
    # On an agree scale, the other end of what supports the profile is against it, whether or not a rule says so.
    for slot, codes in good.items():
        if {'sd', 'd', 'a', 'sa'} <= set(BANK[slot]['ids']) and not bad.get(slot):
            bad[slot] = {'sd', 'd'} if codes <= {'a', 'sa'} else {'a', 'sa'} if codes <= {'sd', 'd'} else set()
    return good, bad


def main(count, seed=1, folder=None):
    rnd, path, memo = random.Random(seed), Survey.built(), {}

    def graded(answers):
        key = json.dumps(answers, sort_keys=True)
        if key not in memo:
            cases3.validate(answers)
            memo[key] = len(memo)
            rows = {p: {k: r[k] for k in ('kind', 'grade', 'split', 'policy', 'evidence', 'unsettled', 'opposed', 'against') if k in r} for p, r in cases3.score(answers).items()}
            print(json.dumps({'id': memo[key], 'answers': answers, 'scores': rows}))
        return memo[key]
    holders = json.loads((HERE / 'holders.json').read_text(encoding='utf-8'))
    jobs = [(sheet, [profile]) for profile, sheet in holders.items()]
    for file in sorted(Path(folder).glob('*.json')) if folder else ():
        sheet = json.loads(file.read_text(encoding='utf-8'))
        sheet = {s: v for s, v in sheet.get('answers', sheet).items() if s in BANK}
        jobs.append((sheet, [p for p, r in cases3.score(sheet).items() if r['grade'] != 'hidden']))
    for base, profiles in jobs:
        for profile in profiles:
            good, bad = sides(profile)
            slots = sorted(s for s in set(good) & set(bad) if s in base and set(base[s] if isinstance(base[s], list) else [base[s]]) & good[s])
            for slot in rnd.sample(slots, min(count, len(slots))):
                for code in BANK[slot]['ids']:
                    if code not in bad[slot] or code in good[slot] or (slot, code) in PARTLY_FOR:
                        continue
                    after = {**base, slot: [code] if BANK[slot]['multi'] else code}
                    # The survey takes back a follow-up that the changed answer closes.
                    while shut := [s for s in after if not path.opens(s, after)]:
                        after = {s: v for s, v in after.items() if s not in shut}
                    print(json.dumps({'profile': profile, 'slot': slot, 'kind': 'for -> against', 'pair': [graded(base), graded(after)], 'from': base[slot], 'to': code}))


if __name__ == '__main__':
    main(int(sys.argv[1]), *map(int, sys.argv[2:3]), *sys.argv[3:4])
