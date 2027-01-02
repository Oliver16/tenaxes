"""Build what the cases-3 scorer and the results page read from one table of profiles.

    python3 scripts/cases-3/build_scorer.py            write d8_runtime/_cases3/tables.json, src/lib/d8/cases-3-catalog.json
                                                       and the list of contradictory pairs in src/app/d8/reconcile-cases-3.json
    python3 scripts/cases-3/build_scorer.py --check    fail if they are not what this script writes

Sources: profiles.json (every belief of every profile, with its role), beliefs.json (the sentence and the answers of each belief that
two or more profiles hold; a profile points at one with "shared"), headings.json (where the page shows a question
whose id does not say so), settings.json (how a full match is decided), and the bank. The step that looks across profiles has its
own table, src/app/d8/reconcile-cases-3.json. In it only `incompatible` is written here, by pairs.py. The build stops on an answer that the survey does not have.

How a line in profiles.json or beliefs.json reads:
    "A = x|y AND B = agree"   both answers are needed. Each line is one way on its own.
    "A != x"                  anything but x, and no answer as well
    "A = x!"                  on a checklist: that box and no other
    "A = ~x"                  on a checklist: that box left empty, by someone who ticked at least one real box
"""
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import checks  # noqa: E402
import pairs  # noqa: E402
import stances  # noqa: E402

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
BUILT = ROOT / 'd8_runtime/_cases3/tables.json'
CATALOG = ROOT / 'src/lib/d8/cases-3-catalog.json'
ACROSS = ROOT / 'src/app/d8/reconcile-cases-3.json'
ADDED = ['AUTH.NS']   # the profiles this edition has and the released ones do not
SCALE = {'agree': ['a', 'sa'], 'disagree': ['d', 'sd']}


def need(condition, message):
    if not condition:
        raise SystemExit('Stopped: ' + message)


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def written():
    """profiles.json with every shared belief filled in from beliefs.json. Everything that reads profiles.json reads it through this."""
    source, shared, used, seen = load(HERE / 'profiles.json'), load(HERE / 'beliefs.json'), set(), {}
    for name, p in source.items():
        for rule, b in p.get('beliefs', {}).items():
            if 'shared' in b:
                need(b['shared'] in shared, f'{rule} points at “{b["shared"]}”, which beliefs.json does not have')
                need(not {'claim', 'support', 'oppose'} & set(b), f'{rule} is shared, so its sentence and answers belong in beliefs.json')
                used.add(b['shared'])
                p['beliefs'][rule] = {**shared[b['shared']], **b}
            else:
                need({'claim', 'support', 'oppose'} <= set(b), f'{rule} needs a sentence and answers, or “shared”')
    need(used == set(shared), f'beliefs.json has beliefs that no profile holds: {sorted(set(shared) - used)}')
    for name, p in source.items():
        for rule, b in p.get('beliefs', {}).items():
            key = b.get('shared'), name
            same = seen.setdefault((tuple(b['support']), tuple(b['oppose'])), key)
            need(same[0] == key[0] and (key[0] or same[1] == name), f'{rule} has exactly the answers of a belief of {same[1]}. Put it in beliefs.json once, and point both at it')
    return source


def parse(line, bank, where):
    terms = []
    for part in line.split(' AND '):
        found = re.fullmatch(r'(\S+) (!?=) (\S+)', part)
        need(found, f'{where}: cannot read “{part}”')
        slot, sign, text = found.groups()
        need(slot in bank, f'{where} reads {slot}, which the survey does not ask')
        ids, codes = bank[slot]['ids'], []
        for code in text.split('|'):
            codes += SCALE[code] if code in SCALE and code not in ids else [code]
        for code in codes:
            need(code.strip('~!') in ids, f'{where} reads {slot} = {code}, which is not one of its answers')
            need(code.strip('~!') == code or bank[slot]['multi'], f'{where}: “{code}” needs a checklist')
        terms.append([slot, codes] + ([True] if sign == '!=' else []))
    need(any(len(t) == 2 for t in terms), f'{where}: a line needs an answer that is given')
    return terms


def compiled(source, bank, headings, mode):
    """The profiles with every line read and checked."""
    heading = lambda slot: headings.get(slot, slot.split('/')[0])
    need(not [s for s in headings if s not in bank], 'headings.json names a question the survey does not ask')
    profiles = {}
    for name, p in source.items():
        if 'finding' in p:
            profiles[name] = {'finding': [parse(x, bank, name) for x in p['finding']]}
            continue
        beliefs = {}
        for rule, b in p['beliefs'].items():
            need(b['role'] in ('defining', 'common', 'contrary') and b['strength'] in ('full', 'partial'), f'{rule}: unknown role or strength')
            need((b['role'] == 'defining') == (b.get('kind') in ('irreducible', 'application')), f'{rule}: a defining belief, and no other, is irreducible or an application')
            need(b['support'], f'{rule}: no answer supports it')
            need('never_open' not in b or b['never_open'] is True and b.get('kind') == 'irreducible', f'{rule}: never_open is true, or left out, and only for an irreducible belief')
            beliefs[rule] = {**{k: b[k] for k in ('role', 'kind', 'family', 'strength', 'never_open') if k in b}, **{side: [parse(x, bank, rule) for x in b[side]] for side in ('support', 'oppose')}}
        need(any(b.get('kind') == 'irreducible' for b in beliefs.values()), f'{name}: no irreducible belief')
        slots = {t[0] for b in beliefs.values() for side in ('support', 'oppose') for line in b[side] for t in line}
        need(all(heading(s) for s in slots) and not [s for s in slots if heading(s) == 'NEW'], f'{name}: headings.json lacks {[s for s in slots if heading(s) == "NEW"]}')
        profiles[name] = {**({'tradition': True} if p.get('tradition') else {}), 'headings': sorted({heading(s) for s in slots}), 'beliefs': beliefs}
    used = {t[0] for p in profiles.values() for lines in ([p['finding']] if 'finding' in p else [b[s] for b in p['beliefs'].values() for s in ('support', 'oppose')]) for line in lines for t in line}
    return {
        'mode': mode, 'headings': {s: heading(s) for s in sorted(used)},
        # What opens each follow-up, so the scorer itself can leave out an answer the survey had closed.
        'when': {s: [[[t['id'], list(t['values'])] for t in group] for group in q['when']] for s, q in bank.items() if q.get('when')},
        'sources': {s: q['endorsedFrom'] for s, q in bank.items() if q.get('endorsedFrom')},
        'exclusive': {s: q['exclusive'] for s, q in bank.items() if q.get('exclusive')}, 'profiles': profiles}


def catalog(source, tables, released=None):
    """The published rules. Lines that read an empty box are in `empty`, apart from the answers people give. `alone` names the boxes that
    count only when no other box is ticked (“x!”), because the lines themselves name plain answers. `unless` names the answers that keep a
    line from counting (“A != x”), one entry for each line of that side, in the same order."""
    released = released or load(ROOT / 'src/lib/d8/catalog.json')
    mode, rules = tables['mode'], {}
    full = lambda lines: [line for line in lines if not any(c[0] == '~' for _, codes, *_ in line for c in codes)]
    given = lambda lines: [[[s, sorted({c.rstrip('!') for c in codes})] for s, codes, *other in line if not other] for line in full(lines)]
    empty = lambda lines: [[[s, [c[1:] for c in codes]] for s, codes, *_ in line] for line in lines if any(c[0] == '~' for _, codes, *_ in line for c in codes)]
    def alone(belief):
        out = {}
        for side in ('support', 'oppose'):
            for line in belief[side]:
                for slot, codes, *_ in line:
                    for code in codes:
                        if code[-1] == '!' and code[:-1] not in out.setdefault(side, {}).setdefault(slot, []):
                            out[side][slot].append(code[:-1])
        return {side: {slot: codes for slot, codes in slots.items() if codes} for side, slots in out.items() if any(slots.values())}
    def unless(belief):
        out = {side: [[[s, sorted(codes)] for s, codes, *other in line if other] for line in full(belief[side])] for side in ('support', 'oppose')}
        return {side: lines for side, lines in out.items() if any(lines)}
    extra = [name for name in source if name in ADDED]
    for name in [*released['rules'], *extra]:
        rules[name] = {}
        for rule, b in source[name]['beliefs'].items():
            t = tables['profiles'][name]['beliefs'][rule]
            usual = b.get('kind') == 'application' and mode != 'minimum-three-defining'
            role = {'common': 'Typical', 'contrary': 'Contradictory'}.get(b['role']) or ('Typical' if usual else 'Core')
            rules[name][rule] = {'family': b.get('family', rule), 'claim': b['claim'], 'role': role, 'quality': b['strength'], 'tentative': b.get('provisional', False),
                                 'support': given(t['support']), 'oppose': given(t['oppose']), **({'empty': empty(t['oppose'])} if empty(t['oppose']) else {}), **({'alone': alone(t)} if alone(t) else {}), **({'unless': unless(t)} if unless(t) else {}), 'cases': [],
                                 **{k: b[k] for k in ('source',) if k in b}, **({'cites': b.get('cites', [])} if 'source' in b else {}), **({'defining': b['added']} if 'added' in b else {}),
                                 **({'kind': b['kind']} if 'kind' in b else {}), **({'never_open': True} if 'never_open' in b else {})}
            need(not empty(t['support']), f'{rule}: an empty box cannot support a belief')
    return {'names': {**released['names'], **{name: source[name]['name'] for name in extra}}, 'rules': rules, 'grouping': released['grouping'], 'mode': mode}


def outputs():
    source, bank = written(), load(ROOT / 'd8_runtime/cases-3-bank.json')['questions']
    settings = load(HERE / 'settings.json')
    need(settings['common_quarter_of'] in ('all', 'asked', 'settled') and settings['common_for_all'] in (True, False), 'settings.json: unknown common_quarter_of or common_for_all')
    need(set(source) == {*load(ROOT / 'src/lib/d8/catalog.json')['rules'], *ADDED}, 'profiles.json does not hold the profiles of the released catalog and the ones in ADDED')
    tables = {**compiled(source, bank, load(HERE / 'headings.json'), settings['defining']), **{k: settings[k] for k in ('common_quarter_of', 'common_for_all')}}
    text = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n'
    across = load(ACROSS)
    across['incompatible'] = pairs.assembled(tables['profiles'], across, bank, need)
    published = catalog(source, tables)
    checks.run(tables, published, across, bank, need)
    return {BUILT: text(tables), CATALOG: text(published), ACROSS: json.dumps(across, ensure_ascii=False, indent=1) + '\n',
            **stances.outputs(tables['profiles'], across, bank, load(HERE / 'headings.json'), tables['mode'], compiled, catalog, need)}   # the issue stances, in files of their own


if __name__ == '__main__':
    need(sys.argv[1:] in ([], ['--check']), 'unknown option')
    for path, text in outputs().items():
        if sys.argv[1:]:
            need(path.exists() and path.read_text(encoding='utf-8') == text, f'{path.relative_to(ROOT)} is not what the sources give. Run the build.')
        else:
            path.write_text(text, encoding='utf-8')
    print('ok')
