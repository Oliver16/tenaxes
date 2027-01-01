# Copied by scripts/cases-3/build_scorer.py. Edit the original there.
"""Radicalism and the Populist radical right, scored like any other profile: by beliefs, each read from named answers.

The older checks could give either one a narrow finding at most. Radicalism came from any single "replace" answer.
The Populist radical right asked whether only the native-born may live here, which is stricter than what such parties say.
Each belief below rests on the sources named beside it. They are the ones the published descriptions cite.
"""
import json
import os
from pathlib import Path

from ._model import TABLES

A, D = ('a', 'sa'), ('d', 'sd')
MARX = {'author': 'Karl Marx', 'title': 'Introduction to A Contribution to the Critique of Hegel’s Philosophy of Right', 'year': 1844,
        'url': 'https://www.marxists.org/archive/marx/works/1843/critique-hpr/intro.htm'}
OXFORD = {'author': 'Oxford reference entry, via Encyclopedia.com', 'title': 'Radicalism',
          'url': 'https://www.encyclopedia.com/history/encyclopedias-almanacs-transcripts-and-maps/radicalism'}
GALE = {'author': 'Gale, via Encyclopedia.com', 'title': 'Radicalism', 'year': 2018,
        'url': 'https://www.encyclopedia.com/philosophy-and-religion/philosophy/philosophy-terms-and-concepts/radicalism'}
NATIVE = {'author': 'Cas Mudde', 'title': 'Putting Our Own People First, Foreign Policy', 'year': 2019,
          'url': 'https://foreignpolicy.com/2019/09/29/putting-our-own-people-first-nativism-us-vs-them-far-right-parties-lega-fpo-kkk-europe-usa/'}
LEFT_RIGHT = {'author': 'Cas Mudde', 'title': 'Populism in Europe: An Illiberal Democratic Response to Undemocratic Liberalism',
              'year': 2020, 'url': 'https://www.cambridge.org/core/product/C624D1A36A8737434085C127BE310016/core-reader'}
AFD = {'author': 'Alternative für Deutschland', 'title': 'Manifesto for Germany (English version)', 'year': 2016,
       'url': 'https://www.afd.de/wp-content/uploads/2017/04/2017-04-12_afd-grundsatzprogramm-englisch_web.pdf'}

# profile -> belief -> role, claim, support, oppose, sources. Support and oppose: any one line, and every answer in it.
RULES = {
    'OUT.09': {
        'RAD.1': ('Core', 'At least one of the country’s basic systems, the economy or the government, should be replaced for good.',
                  [[('PH-04/Common/2', ('replace',))], [('PH-05/Common/2', ('replace',))]],
                  [[('PH-04/Common/2', ('as_is', 'keep', 'deep')), ('PH-05/Common/2', ('keep', 'reform'))]], [OXFORD, GALE]),
        'RAD.2': ('Core', 'Improving the system we have does not reach the root of the problem.',
                  [[('PH-07/D07k/continuity', D)]], [[('PH-07/D07k/continuity', A)]], [MARX]),
        'RAD.3': ('Core', 'The change should reach beyond one system, into both of them or into how people live together.',
                  [[('PH-04/Common/2', ('replace',)), ('PH-05/Common/2', ('replace',))], [('PH-07/Common/1', ('replace',))], [('PH-06/Common/1', ('new', 'restore'))]],
                  [[('PH-06/Common/1', ('build', 'recover')), ('PH-07/Common/1', ('unchanged', 'reform')), ('PH-04/Common/2', ('as_is', 'keep', 'deep'))],
                   [('PH-06/Common/1', ('build', 'recover')), ('PH-07/Common/1', ('unchanged', 'reform')), ('PH-05/Common/2', ('keep', 'reform'))]], [MARX, OXFORD]),
    },
    'SOC.03': {
        'PRR.1': ('Core', 'The country should take in fewer people and be free to turn anyone away.',
                  [[('BE-07/Common/1', ('c',)), ('BE-08/Common/1', ('broad',))]], [[('BE-07/Common/1', ('a',))], [('BE-08/Common/1', ('none', 'open'))]], [NATIVE, AFD]),
        'PRR.2': ('Core', 'People or ideas from abroad can threaten the nation itself.',
                  [[('BE-18/Repair/LargeMigration', A)], [('BE-18/Common/1', A)], [('BE-18/Common/2', A)]],
                  [[('BE-18/Repair/LargeMigration', D)]], [NATIVE]),
        'PRR.3': ('Core', 'Order needs firm policing and tougher sentences.',
                  [[('S3.e/Common/1', A), ('SO-08/D07b/general', ('harsher',))]], [[('S3.e/Common/1', D)], [('SO-08/D07b/general', ('milder',))]], [NATIVE, AFD]),
        'PRR.4': ('Core', 'A corrupt elite stands against ordinary, decent people.',
                  [[('G6.a/Common/1', A), ('G6.a/Common/3', A)]], [[('G6.a/Common/1', D)], [('G6.a/Common/3', D)]], [LEFT_RIGHT, AFD]),
        'PRR.5': ('Core', 'Officials should do what most ordinary people want.',
                  [[('G6.c/D07e/will', A)], [('G6.c/Common/1', ('binding', 'limited')), ('G6.a/Common/2', A)]],
                  [[('G6.c/D07e/will', D)], [('G6.c/Common/1', ('judgment',))]], [LEFT_RIGHT, AFD]),
        'PRR.6': ('Core', 'Rival parties may run, and the winners of an election take office.',
                  [[('S5a.a/Common/1', ('open', 'restricted')), ('S5a.c/Common/1', ('transfer',))]],
                  [[('S5a.a/Common/1', ('monopoly',))], [('S5a.c/Common/1', ('block', 'veto'))]], [LEFT_RIGHT]),
        'PRR.7': ('Typical', 'Newcomers should give up the customs that set them apart.',
                  [[('BE-15/Common/1', ('assimilation',))]], [[('BE-15/Common/1', ('accommodation',))]], [NATIVE, AFD]),
    },
}


def holds(answers, slot, codes):
    value = answers.get(slot)
    return bool(set(value) & set(codes)) if isinstance(value, list) else value in codes


def read(rule, answers):
    """Supported (1), opposed (-1), both (0) or open (None), and the answers that say so."""
    hits = [[s for line in side if all(holds(answers, *x) for x in line) for s, _ in line] for side in (rule[2], rule[3])]
    return (None if not any(hits) else 0 if all(hits) else 1 if hits[0] else -1), hits


def score(profile, answers):
    """All defining beliefs supported is a full match, and one left open a qualified one. An opposed one rules a match out."""
    blank = lambda: dict(Core=None, Typical=None, conflicts=[], evidence=[])
    row = dict(**blank(), fields={}, kind='profile', boundarySlots=[], missing=[], publishable=False, direct=[], weak=[], source=[],
               superseded=[], scope=[], paired=False, split=dict(support=[], oppose=[]))
    core = {}
    for name, rule in RULES[profile].items():
        value, hits = read(rule, answers)
        fields = {s: row['fields'].setdefault(TABLES['build.Q'][s]['field'], blank()) for side in (rule[2], rule[3]) for line in side for s, _ in line}
        for sign, slots in zip((1, -1), hits):
            for slot in sorted(set(slots)):
                item = dict(claim=name, slot=slot, role=rule[0], weight=round(1 / len(set(slots)), 4), value=100.0 * sign)
                row['evidence'].append(item)
                fields[slot]['evidence'].append(item)
                if sign < 0:
                    fields[slot]['conflicts'].append(name)
        if hits[1]:
            row['conflicts'].append(name)
        if rule[0] == 'Core':
            core[name] = value
            for side, found in zip(('support', 'oppose'), hits):
                if found:
                    row['split'][side].append(name)
    for part in (row, *row['fields'].values()):
        for role in ('Core', 'Typical'):
            items = [e for e in part['evidence'] if e['role'] == role]
            if items:
                part[role] = round(sum(e['value'] * e['weight'] for e in items) / sum(e['weight'] for e in items), 1)
    yes, no = [k for k, v in core.items() if v == 1], [k for k, v in core.items() if v in (0, -1)]
    left = [k for k in core if k not in yes + no]
    grade = 'hidden' if len([k for k in no if core[k] == -1]) >= len(yes) else 'shared'
    if not no and len(left) < 2 and len(yes) > 1:
        grade = 'qualified' if left else 'full'
    policy = ''   # the matching step names the open belief
    row['unsettled'], row['opposed'] = [k for k in core if core[k] != 1], [k for k in core if core[k] == -1]
    row.update(grade=grade, baseline=grade, policy=policy, missing=left if grade == 'qualified' else [], possible=len(core), observed=len(yes + no),
               eligible=grade in ('full', 'qualified'), publishable=grade == 'full', review=bool(policy or row['conflicts']),
               display='balance' if grade == 'full' else 'position' if yes or no else 'insufficient')
    return row


# profile -> belief -> the defining beliefs added or promoted so that each profile has at least three (defining.json).
ADDED = json.loads(Path(__file__).with_name('defining.json').read_text(encoding='utf-8'))
FAMILY = {i: r['family'] for i, r in TABLES['rc3.base'].items()}
MATCH = ('full', 'qualified')

# Which defining beliefs a full match must have (settings.json). A belief is `irreducible` when nobody who rejects it holds the
# view, and an `application` when it is a case or a consequence that a holder may still judge otherwise (belief-kinds.json).
MODES = ('minimum-three-defining', 'by-kind', 'irreducible-plus-evidence')
# A run that compares them can name another one in CASES3_MODE. The matching step on the page reads the same name.
MODE = os.environ.get('CASES3_MODE') or json.loads(Path(__file__).with_name('settings.json').read_text(encoding='utf-8'))['defining']
if MODE not in MODES:
    raise ValueError(f'Unknown CASES3_MODE: {MODE}')
KINDS = {name: row['kind'] for name, row in json.loads(Path(__file__).with_name('belief-kinds.json').read_text(encoding='utf-8')).items()}
# Rules on one belief count once. One irreducible rule makes the belief irreducible.
FIRM = {FAMILY.get(name, name) for name, kind in KINDS.items() if kind == 'irreducible'}


def usual(name):
    """A belief that the present mode does not require."""
    return MODE != MODES[0] and name in KINDS and FAMILY.get(name, name) not in FIRM


def spare(row):
    """The answers against a usual belief that say nothing about a required one."""
    against, firm = (({e['slot'] for e in row.get('evidence', []) if e['role'] == 'Core' and usual(e.get('claim')) == side and (e['value'] < 0 or not side)}) for side in (True, False))
    return against - firm


def standing(row):
    """Is there enough for a match at all? An older route can raise a profile on answers that support none of its defining beliefs.

    At least one required belief is supported, and more are supported than open. With one open, no usual case is opposed."""
    both = set(row['split']['support']) & set(row['split']['oppose'])
    held = len({FAMILY.get(k, k) for k in row['split']['support'] if k not in both})
    if MODE == MODES[0]:
        return held > 0
    return held > 0 and held > len(row['unsettled']) and not (row['unsettled'] and row['against'] and MODE == MODES[2])


def lenient(profile, row, given, again):
    """An opposed usual belief does not take a match away. Ask the older checks again without the answers against it."""
    if MODE == MODES[0] or profile in RULES or row.get('kind') != 'profile' or row['grade'] in MATCH or not (out := spare(row)):
        return row
    other = again(profile, {k: v for k, v in given.items() if k not in out})
    return {**row, 'grade': other['grade'], 'policy': other.get('policy', '')} if other['grade'] in MATCH else row


def demote(row):
    """Usual beliefs count as common ones. Those opposed are named, for the mode that holds them against a full match."""
    row['against'] = [k for k in row.get('opposed', []) if usual(k)]
    for key in ('unsettled', 'opposed'):
        row[key] = [k for k in row.get(key, []) if not usual(k)]
    row['split'] = {k: [x for x in v if not usual(x)] for k, v in row['split'].items()}
    for part in (row, *row['fields'].values()):
        for e in part['evidence']:
            if e['role'] == 'Core' and usual(e.get('claim')):
                e['role'], e['usual'] = 'Typical', True


def finish(profile, row, answers):
    """The last word on a profile: its added defining beliefs, and what an open or an opposed one means."""
    if profile in RULES:
        row = score(profile, answers)
        if MODE != MODES[0]:
            backed = len(row['split']['support'])   # one supported belief alone is no match, as above
            demote(row)
            firm = len(row['split']['support'])
            row['grade'] = ('hidden' if not firm else 'shared') if row['opposed'] else row['grade'] if not firm else 'full' if not row['unsettled'] else 'qualified' if backed > 1 else 'shared'
            row['publishable'] = row['grade'] == 'full'
        return row
    if row.get('kind') != 'profile' or row.get('split') is None:
        return row
    if profile == 'AUTH.POP' and row['grade'] == 'scoped' and set(row['split']['support']) >= {'POP.1', 'POP.2', 'POP.3'} and not row['split']['oppose']:
        row['grade'] = 'full'   # all three defining beliefs; an older check held it at a finding
    added = ADDED.get(profile, {})
    if added:
        # A promoted belief is no longer a typical one.
        for part in (row, *row['fields'].values()):
            part['evidence'] = [e for e in part['evidence'] if e.get('claim') not in added]
            part['conflicts'] = [c for c in part['conflicts'] if c not in added]
    for name, belief in added.items():
        rule = ('Core', belief['claim'], belief['support'], belief['oppose'])
        value, hits = read(rule, answers)
        fields = {s: row['fields'].setdefault(TABLES['build.Q'][s]['field'], dict(Core=None, Typical=None, conflicts=[], evidence=[]))
                  for side in rule[2:4] for line in side for s, _ in line}
        for sign, slots in zip((1, -1), hits):
            for slot in sorted(set(slots)):
                item = dict(claim=name, slot=slot, role='Core', weight=round(1 / len(set(slots)), 4), value=100.0 * sign)
                row['evidence'].append(item)
                fields[slot]['evidence'].append(item)
                if sign < 0:
                    fields[slot]['conflicts'].append(name)
            if slots:
                row['split']['support' if sign > 0 else 'oppose'].append(name)
        row['possible'] += 1
        row['observed'] += value is not None
        if value != 1:
            row['unsettled'].append(name)
        if value == -1:
            row['opposed'].append(name)
        if hits[1]:
            row['conflicts'].append(name)
    for part in (row, *row['fields'].values()):
        for role in ('Core', 'Typical') if added else ():
            items = [e for e in part['evidence'] if e['role'] == role]
            part[role] = round(sum(e['value'] * e['weight'] for e in items) / sum(e['weight'] for e in items), 1) if sum(e['weight'] for e in items) else None
    if MODE != MODES[0]:
        demote(row)
    below = row['grade'] in MATCH and not standing(row)
    # Below a match there is one question: are more defining beliefs supported than opposed? A belief with answers on both
    # sides counts on neither. An opposed defining belief is never part of a match.
    if row['grade'] in ('hidden', 'shared') or below or row['grade'] in MATCH and row['opposed']:
        both = set(row['split']['support']) & set(row['split']['oppose'])
        yes, no = ({FAMILY.get(i, i) if i not in added else i for i in row['split'][k] if i not in both} for k in ('support', 'oppose'))
        row['grade'] = 'shared' if len(yes - no) > len(no) else 'hidden'
        row['publishable'] = False
    return row


def rules(profile):
    """The published form, as the other profiles have it."""
    side = lambda lines: [[[s, sorted(codes)] for s, codes in line] for line in lines]
    return {k: {'family': k, 'claim': r[1], 'role': r[0], 'quality': 'full', 'tentative': False, 'support': side(r[2]), 'oppose': side(r[3]), 'cases': [],
                'source': 'sourced', 'cites': [{**s, 'extract': True} for s in r[4]]}
            for k, r in RULES[profile].items()}
