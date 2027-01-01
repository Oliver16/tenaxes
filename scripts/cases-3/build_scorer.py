"""Build d8_runtime/_cases3: the cases-3 scorer, and src/lib/d8/cases-3-catalog.json: its published rules.

    python3 scripts/cases-3/build_scorer.py            write both
    python3 scripts/cases-3/build_scorer.py --check    fail if they are not what this script writes
    python3 scripts/cases-3/build_scorer.py --empty FOLDER    a copy with no change at all, for the identity test

Nothing under d8_runtime/_frozen is changed, and nothing under d8_runtime/_cases3 is edited by hand. Sources:
d8_runtime/_frozen, d8_runtime/cases-3-bank.json, and beside this file rules.txt, beliefs.json,
checks.py and older.py. The build stops on an answer code that the survey does not have.
"""
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile

os.environ.pop('CASES3_MODE', None)   # the build follows settings.json alone
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
RUNTIME = ROOT / 'd8_runtime'
CATALOG = ROOT / 'src/lib/d8/cases-3-catalog.json'
sys.path.insert(0, str(HERE))
from scorer_slots import ALLOWED, BANNED, GLAD, OWNERS  # noqa: E402
GRID = {'agree': ALLOWED, 'disagree': BANNED}
# These three keep the number their checks use.
REPLACED = {'EC-11/Common/1': 'NEW/guaranteed-services', 'BE-13/Clarify/1': 'NEW/american-claim', 'EC-16/Common/1': 'NEW/tax-base'}
WELCOME = 'EC-01/Common/1/Preference'  # the retired checklist. In rules.txt it means "glad to see" on that owner's row
# Rules that have a stand-in, or that code adjusts for one profile: rules.txt changes their tables, not the last step.
CONDITIONAL = {'CULT.03.432', 'CULT.08.659', 'CULT.04.481', 'OUT.06.428', 'REP.3', 'ECON.17.1198', 'LL.1', 'ECON.03.620', 'DD.1', 'OUT.01.209'}
# Shown under these headings of the results page. A question in no rule stays without one.
FIELDS = {'NEW/owners-customers': 'EC-01', 'NEW/owners-common': 'EC-01', 'NEW/break-canceled-elections': 'S6.a', 'NEW/sit-in-opposed-cause': 'S6.b', 'NEW/fed-jobs-first': 'EC-17.M', 'NEW/until-then': 'S1.c',
          'NEW/religious-council': 'C3b.b', 'NEW/districts-pair/a': 'S5a.b', 'NEW/districts-pair/b': 'S5a.b', 'NEW/who-draws-districts': 'S5a.b',
          'NEW/leave-the-plan': 'EC-08', 'NEW/holiday-display-pair/a': 'C3a.b', 'NEW/holiday-display-pair/b': 'C3a.b', 'NEW/court-ruling-pair/a': 'G7.a',
          'NEW/court-ruling-pair/b': 'G7.a', 'NEW/unpopular-groups-pair/a': 'S2.d', 'NEW/unpopular-groups-pair/b': 'S2.d', 'NEW/flat-company': 'CU-08',
          'NEW/fee-rally': 'S2.c', 'NEW/fee-handgun': 'SO-09', 'NEW/tenant-lawyer': 'S1.e', 'NEW/clinic-tax': 'EC-11', 'NEW/military-draft': 'S1.d.labor',
          'NEW/results-or-elections': 'S5a.a', 'NEW/school-voucher': 'CU-05', 'NEW/paid-leave': 'SO-04', 'NEW/coal-and-gas': 'EN-01', 'NEW/shipping-lane': 'W2b.a',
          'NEW/lending-at-cost': 'EC-04', 'NEW/who-pays-cleanup': 'EN-01', 'NEW/equal-start': 'EC-10', 'NEW/recent-crossing': 'BE-11', 'NEW/union-dues': 'EC-19',
          'NEW/governor-women': 'SO-04', 'NEW/tax-base': 'EC-16', 'NEW/nuclear-subsidy': 'EN-12', 'NEW/workers-on-board': 'EC-02', 'NEW/ar15': 'SO-09',
          'NEW/ethnic-neighbor': 'BE-03', 'NEW/guaranteed-services': 'EC-11', 'NEW/american-claim': 'BE-13', 'NEW/public-run': 'EC-01', 'NEW/mixed-next': 'EC-01',
          'NEW/farm-land': 'EC-06', 'NEW/inspection-fee': 'EC-13', 'NEW/cashier-pay': 'EC-22', 'NEW/surplus': 'EC-16', 'NEW/permit-pollution': 'EN-02',
          'NEW/employer-help': 'CU-09', 'NEW/strike-abroad': 'BE-05', 'NEW/terror-review': 'S3.a', 'NEW/repaired-burglary': 'O5.a', 'NEW/home-search': 'S3.b',
          'NEW/unused-power': 'S1.e', 'NEW/sovereignty-shield': 'W2b.a', 'NEW/duty-own-government': 'S1.b'}


def need(condition, message):
    if not condition:
        raise SystemExit('Stopped: ' + message)


# ---- model.json holds sets, tuples and number keys in a marked form (see _model.py).
def decode(value):
    if '@map' in value:
        return dict(value['@map'])
    if '@set' in value:
        return set(value['@set'])
    if '@tuple' in value:
        return tuple(value['@tuple'])
    return value


def encode(value):
    if isinstance(value, dict):
        if all(isinstance(k, str) for k in value):
            return {k: encode(v) for k, v in value.items()}
        return {'@map': [[k, encode(v)] for k, v in value.items()]}
    if isinstance(value, (set, frozenset)):
        return {'@set': sorted(value)}
    if isinstance(value, tuple):
        return {'@tuple': [encode(v) for v in value]}
    if isinstance(value, list):
        return [encode(v) for v in value]
    return value


def questions():
    """slot -> mode, ids, exclusive, from the bank."""
    found = json.loads((RUNTIME / 'cases-3-bank.json').read_text(encoding='utf-8'))['questions']
    mode = lambda q: 'multi' if q['multi'] else 'agreement' if {'sd', 'd', 'n', 'a', 'sa'} <= set(q['ids']) else 'single'
    return {slot: {'mode': mode(q), 'ids': q['ids'], 'exclusive': q['exclusive']} for slot, q in sorted(found.items())}


# ---- rules.txt
def beliefs():
    """The new beliefs: id -> on, mark (sourced, provisional, unsourced), and the sources opened for it with
    how each was read and whether it speaks for or against. Set "on" to false and build to leave one out."""
    return json.loads((HERE / 'beliefs.json').read_text(encoding='utf-8'))


def read_rules(path=HERE / 'rules.txt'):
    rules = {}
    now = None
    for number, line in enumerate(path.read_text(encoding='utf-8').splitlines(), 1):
        if not line.strip() or line.startswith('#'):
            continue
        mark, text = line[0], line[1:].strip()
        if mark in '+-=' and now is not None:
            if mark == '=':
                field, value = text.split(' ', 1)
                need(field in ('claim', 'role', 'family'), f'rules.txt line {number}: unknown change {field}')
                now[field] = value
            else:
                now['positive' if mark == '+' else 'negative'] = '' if text in ('', '-') else text
            continue
        name, cards, reason = [part.strip() for part in line.split(' | ', 2)]
        words = name.split()
        now = {'cards': cards, 'reason': reason}
        if words[1:2] == ['NEW']:
            now['new'] = dict(profile=words[2], role=words[3], quality=words[4], tentative=words[5:] == ['tentative'])
            need(words[3] == 'Typical', f'{words[0]}: a new belief must be Typical')
        key = (words[0], words[1:] == ['@dedicated'])
        need(key not in rules, f'{name} is in rules.txt twice')
        rules[key] = now
    for (rule, _), change in rules.items():
        need(('positive' in change) == ('negative' in change), f'{rule}: give both sides')
    known = beliefs()
    need({rule for (rule, _), change in rules.items() if 'new' in change} == set(known), 'beliefs.json and the NEW rules name different beliefs')
    need({b['mark'] for b in known.values()} <= {'sourced', 'provisional', 'unsourced'}, 'beliefs.json: unknown mark')
    return {key: change for key, change in rules.items() if 'new' not in change or known[key[0]]['on']}


def grid_rows(alternative):
    """One alternative as (slot, codes) pairs, on the ownership grid. A list of welcomed owners becomes one alternative per row."""
    out = [[]]
    for slot, codes in alternative:
        codes = set(codes)
        if slot == WELCOME:
            need(codes <= set(OWNERS), f'the ownership grid has no row for {codes}')
            out = [terms + [(OWNERS[c], set(GLAD))] for terms in out for c in sorted(codes)]
            continue
        if slot in OWNERS.values():
            agreed = codes & {'agree', 'a', 'sa'}, codes & {'disagree', 'd', 'sd'}
            need(not codes & {'n'}, f'{slot}: the grid has no neutral answer')
            codes = codes - set().union(*agreed) | (set(ALLOWED) if agreed[0] else set()) | (set(BANNED) if agreed[1] else set())
        out = [terms + [(slot, codes)] for terms in out]
    return out


def parse(text):
    return [[(term.split('=')[0], term.split('=')[1].split('|')) for term in alternative.split(' AND ')] for alternative in text.split(' OR ')] if text else []


def grid_text(text):
    """The same side as readable text, when it names an owner."""
    if not text or not any(slot + '=' in text for slot in (*OWNERS.values(), WELCOME)):
        return text
    return ' OR '.join(' AND '.join(f"{slot}={'|'.join(sorted(codes) if slot in OWNERS.values() else codes)}" for slot, codes in row)
                       for alternative in parse(text) for row in rows_kept(alternative))


def rows_kept(alternative):
    """`grid_rows`, with the code order of every other question left as written."""
    written = dict(alternative)
    return [[(slot, codes if slot in OWNERS.values() else written[slot]) for slot, codes in row] for row in grid_rows(alternative)]


def compile_side(text, asked):
    sides = []
    for alternative in [row for alternative in parse(text) for row in grid_rows(alternative)]:
        terms = []
        for slot, codes in alternative:
            need(slot in asked, f'a rule reads {slot}, which cases-3 does not ask')
            question, out = asked[slot], []
            for code in codes:
                if code in ('agree', 'disagree') and question['mode'] == 'agreement':
                    out += ['a', 'sa'] if code == 'agree' else ['d', 'sd']
                else:
                    out.append(code)
            for code in out:
                need(code.rstrip('!') in question['ids'], f'a rule reads {slot} = {code}, which is not one of its answers')
                need(not code.endswith('!') or question['mode'] == 'multi', f'{slot}: "!" needs a checklist')
            terms.append((slot, set(out)))
        sides.append(terms)
    return sides


def change_model(model):
    asked = questions()
    retired = [slot for slot in model['release_rules.candidate'] if slot not in asked]
    rules = read_rules()
    numbers = {q['slot']: int(n) for n, q in model['engine.q'].items()}

    # 1. Questions: the codes each table knows, the numbers that checks use, and the heading each is shown under.
    renamed = REPLACED
    for old, new in renamed.items():
        numbers[new] = numbers.pop(old)
        model['engine.q'][str(numbers[new])]['slot'] = new
        model['run83.items'][numbers[new]]['slot'] = new
        for table in ('policy.by', 'release.by', 'build.Q'):
            model[table][new] = model[table].pop(old)
    after = 800
    for slot in asked:
        if slot not in numbers:
            after += 1
            numbers[slot] = after
            model['engine.q'][str(after)] = {'slot': slot, 'multi': asked[slot]['mode'] == 'multi', 'options': {}}
            model['run83.items'][after] = {'slot': slot, 'field': FIELDS.get(slot), 'exclusive': asked[slot]['exclusive']}
            for table in ('policy.by', 'release.by'):
                model[table][slot] = (after, {})
    for slot, question in asked.items():
        row = model['engine.q'][str(numbers[slot])]
        row['options'] = {code: row['options'].get(code, code) for code in question['ids']}
        row['multi'] = question['mode'] == 'multi'
        heading = FIELDS.get(slot) if slot.startswith('NEW/') else slot.split('/')[0]
        model['build.Q'].setdefault(slot, {'field': heading})['mode'] = question['mode']
        for table in ('release_rules.candidate', 'repair07.lookup', 'review_j.bank_j', 'score_k.bank_k'):
            model[table][slot] = {'mode': question['mode'], 'ids': question['ids']}
    for slot in retired:
        for table in ('release_rules.candidate', 'repair07.lookup', 'review_j.bank_j', 'score_k.bank_k'):
            model[table].pop(slot, None)
    model['cases3.numbers'] = {slot: numbers[slot] for slot in ('NEW/duty-own-government', 'S1.b/Clarify/1', 'NEW/break-canceled-elections')}

    # Philosophical anarchism is always read by its one combined check, also when a question was not answered.
    model['engine.profiles'].add('AUTH.PH')

    # 2. Rules. One rule sits in several tables. A change reaches every copy.
    tables = [model[t] for t in ('candidate.R', 'rc3.base', 'repair07.newkeys', 'release_rules.updates')]
    final, dedicated = {}, {}
    for (rule, direct), change in rules.items():
        sides = {}
        if 'positive' in change:
            texts = [change[s] for s in ('positive', 'negative')]
            sides = dict(positive=grid_text(texts[0]), negative=grid_text(texts[1]), expr=[compile_side(t, asked) for t in texts])
        extra = {field: change[field] for field in ('claim', 'role', 'family') if field in change}
        if 'new' in change:
            new = change['new']
            need(not any(rule in t for t in tables), f'{rule} already exists')
            need(new['profile'] in model['candidate.P'], f'{rule}: unknown profile')
            row = dict(id=rule, family=rule, claim=change['claim'], **new, **sides)
            for table in tables[:3]:
                table[rule] = dict(row)
            model['candidate.P'][new['profile']].append(rule)
            continue
        need(any(rule in t for t in tables), f'{rule} is not a rule of the scorer')
        if direct and rule == 'LL.1':
            dedicated[rule] = (sides['positive'], sides['negative'])
            continue
        if direct:
            need(rule in model['repair07.direct'], f'{rule} has no dedicated question')
            model['repair07.direct'][rule][1].update(sides)
            continue
        for table in tables:
            if rule in table:
                table[rule].update(sides, **extra)
        if rule not in CONDITIONAL:
            final[rule] = {**sides, **extra}
    model['cases3.final'], model['cases3.dedicated'] = final, dedicated
    # What opens each follow-up, so the scorer itself can leave out an answer the survey had closed.
    listed = json.loads((RUNTIME / 'cases-3-bank.json').read_text(encoding='utf-8'))['questions']
    model['cases3.when'] = {slot: [[[test['id'], list(test['values'])] for test in group] for group in q['when']] for slot, q in listed.items() if q.get('when')}
    model['cases3.sources'] = {slot: q['endorsedFrom'] for slot, q in listed.items() if q.get('endorsedFrom')}

    # Rules that nobody rewrote still read the old agree scale and checklist of owners. W-owners: every one reads the grid.
    for row in [row for table in tables for row in table.values()] + [row for _, row in model['repair07.direct'].values()]:
        for side in ('positive', 'negative'):
            if isinstance(row.get(side), str):
                row[side] = grid_text(row[side])
        if 'expr' in row:
            row['expr'] = [[out for alternative in side for out in grid_rows(alternative)] for side in row['expr']]

    # 3. The defining beliefs that "shared beliefs only" can name.
    for profile, rows in model['release.evidence'].items():
        kept = []
        for rule, yes, no in rows:
            now = model['release_rules.updates'].get(rule) or model['rc3.base'].get(rule)
            if final.get(rule, {}).get('role', 'Core') != 'Core' or rule == 'FAS.3':  # 350: rebirth alone is not fascism
                continue
            kept.append((rule, *(final[rule]['expr'] if 'expr' in final.get(rule, {}) else (now['expr'] if (rule, False) in rules else tuple([out for alternative in side for out in grid_rows(alternative)] for side in (yes, no))))))
        model['release.evidence'][profile] = kept
    return model


def every_rule_is_answerable(package, asked):
    """Every rule that runs reads only answers the survey has. An unknown code would be dropped without a word."""
    bad = []
    for table in ('rc3.base', 'repair07.direct', 'cases3.final'):
        for rule, row in package[table].items():
            row = row[1] if table == 'repair07.direct' else row
            if table == 'rc3.base' and not any(rule in ids for ids in package['candidate.P'].values()) or 'expr' not in row:
                continue
            for side in row['expr']:
                for terms in side:
                    for slot, codes in terms:
                        if slot not in asked or {c.rstrip('!') for c in codes} - set(asked[slot]['ids']):
                            bad.append(f'{rule}: {slot} = {"|".join(sorted(codes))}')
    return bad


def patch(name, text):
    from checks import ANY, OLD_VIEW, PATCHES
    if name in OLD_VIEW:
        text = re.sub(r'\ba\.get\(', 'a.old.get(', text)
        text = re.sub(r'\bget=a\.get\b', 'get=a.old.get', text)
        text = re.sub(r'(?<![\w.])a\[', 'a.old[', text)
        text = re.sub(r"\bin a\b(?=[ :)\]]|$)(?! )", 'in a.old', text)
        text = re.sub(r'\b(not in|in) a (?=and|or|for|else|if)', r'\1 a.old ', text)
    for file, old, new, _, _, *times in PATCHES:
        if file != name:
            continue
        count = text.count(old)
        need(count == 1 or times == [ANY] and count, f'{name}: expected once, found {count} times: {old[:90]}')
        text = text.replace(old, new)
    return text


def build(out, empty=False):
    source = RUNTIME / '_frozen'
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    raw = (source / 'model.json').read_text(encoding='utf-8')
    if empty:
        (out / 'model.json').write_text(raw, encoding='utf-8')
    else:
        model = change_model(json.loads(raw, object_hook=decode))
        (out / 'model.json').write_text(json.dumps(encode(model), ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        for name in ('defining.json', 'belief-kinds.json', 'settings.json'):
            (out / name).write_text((HERE / name).read_text(encoding='utf-8'), encoding='utf-8')
        for name in ('older.py', 'rebuilt.py'):
            (out / name).write_text('# Copied by scripts/cases-3/build_scorer.py. Edit the original there.\n' + (HERE / name).read_text(encoding='utf-8'), encoding='utf-8')
    for path in sorted(source.glob('*.py')):
        text = path.read_text(encoding='utf-8')
        if not empty:
            text = '"""The cases-3 scorer. Built by scripts/cases-3/build_scorer.py. Do not edit."""\n' if path.name == '__init__.py' else patch(path.name, text)
        if path.name == 'export89.py' and not empty:
            start = "def evaluate89(a):\n b=r.index({k:v for k,v in a.items() if k in r.by})\n"
            need(text.count(start) == 1, 'export89.py changed')
            text = 'from .older import Answers as Answers\n' + text.replace(
                start, "def evaluate89(a):\n a=Answers(a)\n b=r.index({k:v for k,v in a.old.items() if k in r.by})\n")
        (out / path.name).write_text(text, encoding='utf-8')


def load(folder, name):
    """Import a built copy under its own name."""
    spec = importlib.util.spec_from_file_location(name, folder / '__init__.py', submodule_search_locations=[str(folder)])
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return importlib.import_module(name + '.export89'), importlib.import_module(name + '._model').TABLES


def catalog(folder):
    """The published rules, read from the scorer that runs, with each rule's own question taken as answered."""
    released = json.loads((ROOT / 'src/lib/d8/catalog.json').read_text(encoding='utf-8'))
    name = 'cases3_catalog_build'
    _, tables = load(folder, name)
    engine = importlib.import_module(name + '.engine')
    answers = importlib.import_module(name + '.older').Answers
    asked = {}
    for slot, _ in tables['repair07.direct'].values():
        asked[slot] = 'a' if slot != 'EC-10/D07g/priority' else 'chances'
    asked.update({'S1.d.labor/D07j/control': 'a', 'EC-19/D07h/industry-agreements': 'a'})
    out = {}
    for profile in released['names']:
        if profile in tables['candidate.P']:
            rules = engine.old.compare(profile, answers(asked), {})[1]
            out[profile] = {rule: rules[rule] for rule in [*(r for r in released['rules'].get(profile, {}) if r in rules), *(r for r in rules if r not in released['rules'].get(profile, {}))]}
    rebuilt = importlib.import_module(name + '.rebuilt')
    out.update({profile: rebuilt.rules(profile) for profile in rebuilt.RULES})
    for profile, added in rebuilt.ADDED.items():
        for rule, belief in added.items():
            cites = [] if isinstance(belief['source'], str) else [{**belief['source'], 'extract': True}]
            out[profile][rule] = {'family': rule, 'claim': belief['claim'], 'role': 'Core', 'quality': 'full', 'tentative': False, 'support': belief['support'],
                                  'oppose': belief['oppose'], 'cases': [], 'source': 'sourced', 'cites': cites, 'defining': belief['status']}
    marks = beliefs()
    for rules in out.values():
        for rule, row in rules.items():
            if rule in marks and 'defining' not in row:
                row['source'] = marks[rule]['mark']
                # What the methodology page can cite. `extract`: only selected passages
                # were read, not the page. `part`: it supports the belief only in part.
                row['cites'] = [{**{k: s[k] for k in ('author', 'title', 'year', 'url') if s.get(k)}, **({'extract': True} if s['read_as'] == 'extract' else {}), **({'part': True} if s['supports'] == 'part' else {})}
                                for s in marks[rule]['sources'] if s['supports'] != 'against']
    # The older names of defining beliefs are notes from a table, such as “Central”. The page shows a sentence for each.
    sentences = json.loads((HERE / 'belief-sentences.json').read_text(encoding='utf-8'))
    for rules in out.values():
        for rule in rules:
            if rule in sentences:
                need(rules[rule]['role'] == 'Core', f'belief-sentences.json: {rule} is not a defining belief')
                rules[rule]['claim'] = sentences.pop(rule)
    for profile, rules in out.items():
        for rule in rules:
            if rule in rebuilt.KINDS:
                need(rules[rule]['role'] == 'Core', f'belief-kinds.json: {rule} is not a defining belief')
                rules[rule]['kind'] = 'application' if rebuilt.FAMILY.get(rule, rule) not in rebuilt.FIRM else 'irreducible'
                if rebuilt.usual(rule):
                    rules[rule]['role'] = 'Typical'
            else:
                need(rules[rule]['role'] != 'Core', f'belief-kinds.json has no entry for {rule}')
    need(not sentences, f'belief-sentences.json: unknown rules {sorted(sentences)}')
    return {'names': released['names'], 'rules': {p: out.get(p, {}) for p in released['rules']}, 'grouping': released['grouping'], 'mode': rebuilt.MODE}


def outputs(folder):
    return {p.name: p.read_bytes() for p in sorted(folder.iterdir()) if p.is_file()}


if __name__ == '__main__':
    options = sys.argv[1:]
    if options[:1] == ['--empty']:
        build(Path(options[1]), empty=True)
    else:
        check = options == ['--check']
        need(check or not options, 'unknown option')
        target = Path(tempfile.mkdtemp()) / '_cases3' if check else RUNTIME / '_cases3'
        build(target)
        _, tables = load(target, 'cases3_build')
        bad = every_rule_is_answerable(tables, questions())
        need(not bad, 'rules read answers that cases-3 does not have:\n  ' + '\n  '.join(bad))
        text = json.dumps(catalog(target), ensure_ascii=False, separators=(',', ':')) + '\n'
        shutil.rmtree(target / '__pycache__', ignore_errors=True)
        if check:
            need(outputs(target) == outputs(RUNTIME / '_cases3'), 'd8_runtime/_cases3 is not what the sources give. Run the build.')
            need(CATALOG.read_text(encoding='utf-8') == text, 'cases-3-catalog.json is not what the scorer gives. Run the build.')
        else:
            CATALOG.write_text(text, encoding='utf-8')
        print('ok')
