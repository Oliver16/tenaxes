"""The checks that run on every build. build_scorer.py calls them with and without --check, and stops on the first that fails.

What a check lets through is written down with a reason: check-exceptions.json, pair-exceptions.json and unscored.json. An
exception that is no longer needed also stops the build, so the lists cannot go stale.

    python3 scripts/cases-3/checks.py    run them and print what each one counted"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
SIDES = ('support', 'oppose')


def same(lines):
    """The lines without regard to the order of lines, answers and choices."""
    return frozenset(frozenset((slot, frozenset(codes), bool(other)) for slot, codes, *other in line) for line in lines)


def differs(what, found, allowed, need, where):
    need(all(str(reason).strip() for reason in allowed.values()), f'{where}: every exception needs a reason')
    need(not set(found) - set(allowed), f'{what}: {sorted(set(found) - set(allowed))}')
    need(not set(allowed) - set(found), f'{where}: no longer needed, take it out: {sorted(set(allowed) - set(found))}')


def run(tables, catalog, across, bank, need):
    read = lambda name: json.loads((HERE / name).read_text(encoding='utf-8'))
    allowed, unscored = read('check-exceptions.json'), read('unscored.json')
    profiles = {p: t['beliefs'] for p, t in tables['profiles'].items() if 'beliefs' in t}
    defining = {p: {k: b for k, b in beliefs.items() if b['role'] == 'defining'} for p, beliefs in profiles.items()}
    done = {}

    few = {p: {t[0] for b in beliefs.values() for line in b['support'] for t in line if len(t) == 2} for p, beliefs in defining.items()}
    few = {p: slots for p, slots in few.items() if len(slots) < 3}
    need(set(few) <= set(across['findings']), f'fewer than three questions behind the defining beliefs of {sorted(set(few) - set(across["findings"]))}')
    differs('fewer than three questions behind the defining beliefs', few, allowed['few_questions'], need, 'check-exceptions.json, few_questions')
    done['profiles with three questions or more behind their defining beliefs'] = f'{len(defining) - len(few)}, and {len(few)} finding excepted'

    for p, beliefs in defining.items():
        sides = {side: {(line[0][0], code.rstrip('!')): k for k, b in beliefs.items() for line in b[side] if len(line) == 1 for code in line[0][1]} for side in SIDES}
        both = sorted(sides['support'].keys() & sides['oppose'].keys())
        need(not both, f'{p}: on its own, an answer counts for one defining belief and against one: {[(x, sides["support"][x], sides["oppose"][x]) for x in both]}')
    done['profiles where no answer counts both for and against a defining belief'] = len(defining)

    # The looser question than pairs.py asks: may one answer line show any defining belief of one and count against the other?
    hold = {p: [line for b in beliefs.values() for line in b['support']] for p, beliefs in defining.items()}
    deny = {p: [line for b in beliefs.values() for line in (b['oppose'] if b['role'] == 'defining' else b['support'] if b['role'] == 'contrary' else [])]
            + [[[x['slot'], x['codes']] for x in rule['all']] for rule in across['blocks'].get(p, [])] for p, beliefs in profiles.items()}
    touch = lambda line, no: all(any(t[0] == s[0] and len(s) == 2 and {c.rstrip('!') for c in s[1]} & set(t[1]) for s in line) for t in no if len(t) == 2)
    behind = lambda a, b: any(touch(line, no) for line in hold[a] for no in deny[b])
    exceptions = {tuple(x[:2]): x[2] for x in read('pair-exceptions.json')['pairs']}
    bare = {(a, b) for a, b, *_ in across['incompatible'] if not behind(a, b) and not behind(b, a)}
    need(bare <= set(exceptions) and all(exceptions.values()), f'no answer is behind these contradictory pairs, and pair-exceptions.json does not explain them: {sorted(bare - set(exceptions))}')
    done['contradictory pairs with an answer behind them'] = f"{len(across['incompatible']) - len(bare)} of {len(across['incompatible'])}"

    used = {t[0] for p in tables['profiles'].values() for lines in ([p['finding']] if 'finding' in p else [b[s] for b in p['beliefs'].values() for s in SIDES]) for line in lines for t in line}
    used |= {x['slot'] for table in ('blocks', 'limits', 'confirm') for rules in across[table].values() for rule in rules for x in rule['all']}
    used |= {x['slot'] for groups in across['deciding'].values() for group in groups for x in group}
    groups = [g for g in unscored.values() if isinstance(g, dict)]
    slots = [s for g in groups for s in g['slots']]
    need(len(slots) == len(set(slots)), 'unscored.json lists a question twice')
    differs('no belief and no rule across profiles reads these questions. Add each to unscored.json with a reason', set(bank) - used, {s: g['reason'] for g in groups for s in g['slots']}, need, 'unscored.json')
    done['questions read by a rule'] = f'{len(used)} of {len(bank)}, and {len(slots)} listed as unscored'

    twins = {}
    for p, beliefs in profiles.items():
        seen = {}
        for k, b in beliefs.items():
            first = seen.setdefault(tuple(same(b[s]) for s in SIDES), k)
            if first != k:
                twins[f'{first} {k}'] = p
    differs('two beliefs of one profile rest on exactly the same answers', twins, allowed['same_evidence'], need, 'check-exceptions.json, same_evidence')
    done['beliefs with answers that no other belief of their profile repeats'] = sum(map(len, profiles.values())) - len(twins)

    count = 0
    for p, rules in catalog['rules'].items():
        for k, rule in rules.items():
            for side in SIDES:
                lines = profiles[p][k][side]
                want = {(t[0], c[:-1]) for line in lines for t in line for c in t[1] if c[-1] == '!'}
                have = {(slot, c) for slot, codes in rule.get('alone', {}).get(side, {}).items() for c in codes}
                need(want == have, f'{k}: the catalog lost or added a “ticked alone” condition: {sorted(want ^ have)}')
                need(not want & {(t[0], c) for line in lines for t in line for c in t[1]}, f'{k}: one line needs a box ticked alone and another does not. The catalog cannot say that')
                count += len(want)
    done['“ticked alone” conditions in the catalog'] = count

    count = 0
    for p, rules in catalog['rules'].items():
        for k, rule in rules.items():
            for side in SIDES:
                lines = [line for line in profiles[p][k][side] if not any(c[0] == '~' for t in line for c in t[1])]
                need(not any(len(t) > 2 and c[0] == '~' for line in profiles[p][k][side] for t in line for c in t[1]), f'{k}: “anything but” an empty box. The catalog cannot say that')
                want = [sorted((t[0], *sorted(t[1])) for t in line if len(t) > 2) for line in lines]
                have = [sorted((slot, *sorted(codes)) for slot, codes in line) for line in rule.get('unless', {}).get(side) or [[] for _ in rule[side]]]
                need(want == have, f'{k}: the catalog lost or added an “anything but this answer” condition: {want} and {have}')
                count += sum(map(len, want))
    done['“anything but this answer” conditions in the catalog'] = count
    return done


if __name__ == '__main__':
    from build_scorer import ACROSS, BUILT, CATALOG, ROOT, load, need
    for what, number in run(load(BUILT), load(CATALOG), load(ACROSS), load(ROOT / 'd8_runtime/cases-3-bank.json')['questions'], need).items():
        print(f'{what}: {number}')
