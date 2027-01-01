"""The issue stances: a group of their own beside the profiles. build_scorer.py calls this file, so there is one build.

    python3 scripts/cases-3/stances.py    print every pair that involves a stance and whether any answers can fully match both

stances.json is written by convert_stances.py. stance-pairs.json holds what is decided by hand: the sentence and questions of each
contradictory pair. Written for you: d8_runtime/_cases3/stances.json (the scorer), src/lib/d8/cases-3-stances.json (the results page and
the methodology page) and src/lib/d8/cases-3-stance-sources.json.

A stance is graded by the same rules as a profile that is not a tradition. A finding is one sentence and the answers that show it, and has
no grade. Nothing here can move the grade of a profile: only a stance is lowered when it contradicts something else."""
import json
from pathlib import Path
import sys

import pairs

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT))
SCORER, APP, SOURCES = (ROOT / p for p in ('d8_runtime/_cases3/stances.json', 'src/lib/d8/cases-3-stances.json', 'src/lib/d8/cases-3-stance-sources.json'))


def both(a, b, bank, across):
    """Answers that fully match both, or None. It tries every way to support the required beliefs of both, and drops a sheet as soon as an
    answer counts against either. What a tradition or a deciding question also asks is left out, so None means that no answers can do it."""
    from d8_runtime._cases3.answers import offered, quiet
    from d8_runtime._cases3.export89 import holds
    when, asked_from = {s: [[[t['id'], list(t['values'])] for t in group] for group in q['when']] for s, q in bank.items() if q.get('when')}, {s: q['endorsedFrom'] for s, q in bank.items() if q.get('endorsedFrom')}
    exclusive = {s: q['exclusive'] for s, q in bank.items() if q.get('exclusive')}
    needed, against = [], []
    for name, p in (a, b):
        if 'finding' in p:
            needed.append(p['finding'])
            continue
        for belief in p['beliefs'].values():
            if belief.get('kind') == 'irreducible':
                needed.append(belief['support'])
            against += belief['oppose'] if belief['role'] == 'defining' else belief['support'] if belief['role'] == 'contrary' else []
        against += [[[x['slot'], x['codes']] for x in rule['all']] for table in ('blocks', 'limits') for rule in across[table].get(name, [])]
    met = lambda lines, sheet: any(all(holds(sheet, *t) for t in line) for line in lines)
    # An empty box, a box ticked alone and “anything but” can stop holding when another box is ticked, so they wait for the whole sheet.
    steady = [line for line in against if all(len(t) == 2 and not any(c[0] == '~' or c[-1] == '!' for c in t[1]) for t in line)]

    def give(sheet, line):
        """Every way to add one line to the sheet."""
        if not line:
            yield sheet
            return
        (slot, codes, *other), *rest = line
        have = sheet.get(slot)
        for code in ([c for c in bank[slot]['ids'] if c not in codes] if other and not have else codes if not other else [None]):
            if code is None or code[0] == '~':
                new = sheet   # left to the test of the whole sheet
            elif bank[slot]['multi']:
                code = code.rstrip('!')
                ticks = sorted({*(have or []), code})
                if len(ticks) > 1 and set(ticks) & set(bank[slot]['exclusive']) or any(set(two) <= set(ticks) for two in bank[slot].get('apart', [])):
                    continue
                new = {**sheet, slot: ticks}
            elif have in (None, code):
                new = {**sheet, slot: code}
            else:
                continue
            yield from give(new, rest)

    def fill(sheet, left):
        seen = quiet(sheet, exclusive)
        if met(steady, seen):
            return None
        if not left:
            seen = quiet(offered(sheet, when, asked_from), exclusive)   # a follow-up that one of these answers closes was never asked
            return sheet if all(met(lines, seen) for lines in needed) and not met(against, seen) else None
        for line in left[0]:
            for new in give(sheet, line):
                if (found := fill(new, left[1:])) is not None:
                    return found
        return None

    return fill({}, sorted(needed, key=len))


def generated(profiles, across, bank):
    """The pairs pairs.py finds that involve a stance."""
    from_rules = pairs.found({**profiles['ideologies'], **profiles['stances']}, across, bank)
    return {pair for pair in from_rules if set(pair) & set(profiles['stances'])}


def contradictory(source, profiles, across, bank, need):
    """The list the matching step reads for the stances."""
    listed = json.loads((HERE / 'stance-pairs.json').read_text(encoding='utf-8'))
    rows, loose = listed['pairs'], {tuple(x[:2]): x[2] for x in listed['not_opposites']}
    every = {**profiles['ideologies'], **profiles['stances']}
    labelled = {tuple(sorted((p, r['pair_with']))) for p, r in source.items() if 'pair_label' in r}
    opposed = {tuple(sorted((p, r['pair_with']))) for p, r in source.items() if 'pair_with' in r} - labelled
    strict = lambda pair: both(*((p, every[p]) for p in pair), bank, across) is None
    for pair in opposed:
        need(strict(pair), f'{pair} are shown as opposites, but some answers can fully match both. Give the pair a label')
    graded = {pair for pair in opposed if not any('finding' in every[p] for p in pair)}
    want = {pair for pair in (generated(profiles, across, bank) | graded) - labelled if strict(pair)}
    weak = generated(profiles, across, bank) - labelled - want
    names = [tuple(r[:2]) for r in rows]
    need(len(set(names)) == len(names) and all(a < b for a, b in names), 'stance-pairs.json lists a pair twice, or its two ids are not in order')
    need(not want - set(names), f'these contradict each other and need a sentence in stance-pairs.json: {sorted(want - set(names))}')
    need(not set(names) - want, f'these no longer contradict each other. Take them out of stance-pairs.json: {sorted(set(names) - want)}')
    need(weak == set(loose) and all(loose.values()), f'some answers can fully match both. Say why in `not_opposites` in stance-pairs.json, or take them out of it: {sorted(weak ^ set(loose))}')
    need(all(len(r) == 4 and r[2].endswith('.') and r[3] and all(s in bank for s in r[3]) for r in rows), 'stance-pairs.json: every pair needs a sentence and at least one question the survey asks')
    return sorted(rows)


def check(source, ideologies, tables, need):
    """What checks.py asks of a profile, for each stance. A question that only a stance reads stays in unscored.json, which is about the profiles."""
    names = [r['name'] for r in source.values()]
    need(not set(source) & set(ideologies) and len(set(names)) == len(names), 'a stance has the id of a profile, or two stances have one name')
    for p, r in source.items():
        need(r['description'].strip() and r['matches_when'].strip() and r['sources'], f'{p} needs a description, a “matches when” line and a source')
        other = r.get('pair_with')
        if other:
            need(other in source or other in ideologies, f'{p} is paired with {other}, which does not exist')
            need(other not in source or source[other].get('pair_with') == p and ('pair_label' in r) == ('pair_label' in source[other]), f'{p} and {other} do not point at each other in the same way')
        if 'finding' in r:
            need(r['claim'].endswith('.'), f'{p}: a finding needs its one sentence')
            continue
        defining = {k: b for k, b in tables['profiles'][p]['beliefs'].items() if b['role'] == 'defining'}
        need(len({t[0] for b in defining.values() for line in b['support'] for t in line if len(t) == 2}) >= 3, f'{p}: fewer than three questions behind its defining beliefs')
        need(sum(b['kind'] == 'irreducible' for b in defining.values()) >= 2, f'{p}: fewer than two beliefs that every holder has')
        sides = {side: {(line[0][0], c.rstrip('!')) for b in defining.values() for line in b[side] if len(line) == 1 for c in line[0][1]} for side in ('support', 'oppose')}
        need(not sides['support'] & sides['oppose'], f'{p}: one answer counts both for and against: {sorted(sides["support"] & sides["oppose"])}')
        seen = [json.dumps([b['support'], b['oppose']]) for b in tables['profiles'][p]['beliefs'].values()]
        need(len(set(seen)) == len(seen), f'{p}: two beliefs rest on exactly the same answers')


def outputs(ideologies, across, bank, headings, mode, compiled, catalog, need):
    """`ideologies` are the compiled profiles. `compiled` and `catalog` are the two steps of build_scorer.py, so a line reads the same here."""
    source = json.loads((HERE / 'stances.json').read_text(encoding='utf-8'))
    extra = json.loads((HERE / 'stance-pairs.json').read_text(encoding='utf-8'))['headings']
    used = {t.split(' ')[0] for r in source.values() for lines in ([r['finding']] if 'finding' in r else [b[s] for b in r['beliefs'].values() for s in ('support', 'oppose')]) for line in lines for t in line.split(' AND ')}
    tables = compiled(source, bank, {s: h for s, h in {**extra, **headings}.items() if s in used}, mode)
    check(source, ideologies, tables, need)
    graded = {p: r for p, r in source.items() if 'beliefs' in r}
    published = {
        'names': {p: r['name'] for p, r in source.items()},
        'kinds': {p: source[p].get('kind', 'Issue stance') if p in graded else 'Specific finding' for p in source},
        'texts': {p: {'name': r['name'], 'description': r['description'], 'matches_when': r['matches_when'], **({'finding': r['claim']} if 'finding' in r else {})} for p, r in source.items()},
        'rules': catalog(graded, tables, {'names': {}, 'rules': graded, 'grouping': {}})['rules'],
        # Who stands beside whom. With a label the two are not strict opposites, and the page says what the label says.
        'pairs': {p: {'with': r['pair_with'], **({'label': r['pair_label']} if 'pair_label' in r else {})} for p, r in source.items() if 'pair_with' in r},
        'incompatible': contradictory(source, {'ideologies': ideologies, 'stances': tables['profiles']}, across, bank, need),
    }
    text = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n'
    return {SCORER: text({k: tables[k] for k in ('headings', 'profiles')}), APP: text(published), SOURCES: text({p: r['sources'] for p, r in source.items()})}


if __name__ == '__main__':
    from build_scorer import ACROSS, BUILT, load
    bank, across, ideologies = load(ROOT / 'd8_runtime/cases-3-bank.json')['questions'], load(ACROSS), load(BUILT)['profiles']
    source, stances = load(HERE / 'stances.json'), load(SCORER)['profiles']
    names = {**load(ROOT / 'src/lib/d8/cases-3-catalog.json')['names'], **{p: r['name'] for p, r in source.items()}}
    by_rule, every = generated({'ideologies': ideologies, 'stances': stances}, across, bank), {**ideologies, **stances}
    for pair in sorted(by_rule | {tuple(sorted((p, r['pair_with']))) for p, r in source.items() if 'pair_with' in r}):
        sheet = both(*((p, every[p]) for p in pair), bank, across)
        label = next((source[p]['pair_label'] for p in pair if 'pair_label' in source.get(p, {}) and source[p]['pair_with'] in pair), '')
        print(*(names[p] for p in pair), 'found by the rules' if pair in by_rule else 'named in stances.json only',
              'no answers can fully match both' if sheet is None else f'can both match: {json.dumps(sheet)}', label and 'label: ' + label, sep='\t')
