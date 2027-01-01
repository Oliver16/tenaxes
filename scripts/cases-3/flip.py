"""Surveys written for cases-3, and every one of them again with one answer changed. Scores each with the real scorer and prints
them for src/app/d8/flip-cases-3.test.mjs, which puts them through the matching step and compares the grades.

python3 scripts/cases-3/flip.py SURVEYS CHANGES [SEED]. Half of the surveys lean to one profile, half are random. All follow the
survey's own path. A change touches one answer of one profile: from an answer for it to one against it, and from either to "not
sure", neutral, an answer that takes no side, and no answer."""
import json
import random
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parents[1])]
from d8_runtime import cases3  # noqa: E402
from d8_runtime._cases3.older import quiet  # noqa: E402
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
    return good, bad


def survey(rnd, path, profile=None):
    good = sides(profile)[0] if profile else {}

    def answer(slot, choices, used):
        question = BANK[slot]
        likely = [c for c in choices if c in good.get(slot, ())]
        if likely and rnd.random() < .85:
            choices = likely
        elif rnd.random() < .08:
            return rnd.choice(['skip', 'unsure'])
        if not question['multi']:
            return rnd.choice(choices)
        free = [c for c in choices if c not in question['exclusive']]
        picked = rnd.sample(free, rnd.randint(1, len(free) if likely and choices is likely else min(4, len(free)))) if free else [rnd.choice(choices)]
        for two in question.get('apart', []):
            if set(two) <= set(picked):
                picked.remove(two[0])
        return picked
    return path.route({}, rnd.randrange(len(path.orders)), answer)['used']


def changes(rnd, answers, profile, count):
    """(slot, answer before, answer after, kind): after must never grade better than before."""
    good, bad = sides(profile)
    slots = [s for s in {*good, *bad} if s in answers]
    out = []
    for slot in rnd.sample(slots, min(count, len(slots))):
        multi, ids = BANK[slot]['multi'], BANK[slot]['ids']
        wrap = (lambda c: [c]) if multi else (lambda c: c)
        pro = [c for c in ids if c in good.get(slot, ()) and c not in bad.get(slot, ())]
        con = [c for c in ids if c in bad.get(slot, ()) and c not in good.get(slot, ()) and (slot, c) not in PARTLY_FOR]
        none = [wrap(c) for c in ids if quiet({slot: wrap(c)}) == {}] + ['skip', 'unsure', None]
        for c in con:
            out += [(slot, wrap(p), wrap(c), 'for -> against') for p in pro[:2]]
            out += [(slot, 'skip', wrap(c), 'open -> against')]
        out += [(slot, wrap(p), rnd.choice(none), 'for -> open') for p in pro[:2]]
        out += [(slot, none[0], n, 'open -> open') for n in none[1:]] + [(slot, n, none[0], 'open -> open') for n in none[1:]]
    return out


def main(surveys, count, seed=1):
    rnd, path, profiles = random.Random(seed), Survey.built(), sorted(RULES)
    memo = {}

    def graded(answers):
        key = json.dumps(answers, sort_keys=True)
        if key not in memo:
            cases3.validate(answers)
            memo[key] = len(memo)
            rows = {p: {k: r[k] for k in ('kind', 'grade', 'split', 'policy', 'applications', 'evidence', 'unsettled', 'opposed', 'against') if k in r} for p, r in cases3.score(answers).items()}
            print(json.dumps({'id': memo[key], 'answers': answers, 'scores': rows}))
        return memo[key]
    for n in range(surveys):
        lean = rnd.choice(profiles) if n % 2 else None
        base = survey(rnd, path, lean)
        for profile in [lean] if lean else rnd.sample(profiles, 3):
            for slot, before, after, kind in changes(rnd, base, profile, count):
                made = []
                for value in (before, after):
                    answers = {s: v for s, v in base.items() if s != slot}
                    if value is not None:
                        answers[slot] = value
                    # The survey takes back a follow-up that the changed answer closes.
                    while shut := [s for s in answers if not path.opens(s, answers)]:
                        answers = {s: v for s, v in answers.items() if s not in shut}
                    made.append(answers)
                # A follow-up that only one of the two gets is a second difference between them, so they say nothing about this one.
                if kind != 'for -> against' and len({frozenset(a) - {slot} for a in made}) > 1:
                    continue
                pair = [graded(a) for a in made]
                print(json.dumps({'profile': profile, 'slot': slot, 'kind': kind, 'pair': pair, 'from': before, 'to': after}))


if __name__ == '__main__':
    main(*map(int, sys.argv[1:]))
