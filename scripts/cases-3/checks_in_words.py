"""The hand-written checks of the scorer, put into words by reading their code. Nothing here is typed in by hand, so it cannot drift.

Each check is a condition on answers and an effect on one profile. Where a piece of a condition has no plain meaning, the text says so."""
import ast
from functools import cache
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HERE = ROOT / 'd8_runtime/_cases3'
# In the order the scorer runs them.
ORDER = ['stable_score.py', 'release_rules.py', 'repair07.py', 'score_k.py', 'review_j.py', 'scoring83.py', 'rc1.py', 'rc1_calibration.py', 'rc2.py', 'rc2b.py', 'rc2c.py', 'rc2d.py',
         'rc3.py', 'rc3b.py', 'rc4.py', 'rc4b.py', 'draft08.py', 'release.py', 'cal83.py', 'run83.py', 'boundaries.py', 'build.py', 'engine.py', 'score88.py', 'score89.py', 'collective.py', 'systems.py']
STATE = {'show': 'it counts as a match so far', 'weak': 'there is a reservation', 'missing': 'a required belief is missing', 'direct': 'a defining belief is opposed', 'paired': 'two defining beliefs are opposed',
         'research_only': 'it is held as research only', 'core': 'the fit on defining beliefs', 'wider': 'the fit on common beliefs', 'extra': 'the number of supporting questions', 'coverage': 'the share of defining beliefs settled',
         'breadth': 'the share of common beliefs settled', 'base': 'it passed the first general test', 'anchor': 'one fully tested defining belief is supported', 'flags': 'there is a flag', 'label': 'its label', 'grade': 'its grade', 'Core': 'the fit on defining beliefs',
         'observed': 'the number of defining beliefs settled', 'bounded_attachment': 'the national tie is one among others'}
# The older files tell "not a match" from "shared beliefs". The last check decides between the two for every profile.
BELOW = 'At most shared beliefs'
EFFECT = {'qualify': 'Held at, or raised to, a qualified match', 'limited': 'Held at, or raised to, a qualified match', 'change': None, 'overlap': None, 'scope': BELOW, 'shared': BELOW,
          'block': BELOW, 'hold': BELOW, 'withhold': BELOW, 'limit': None, 'q': 'Raised to a qualified match'}


# Pieces of conditions that need a reader. Each is keyed by the code itself, so a changed line loses its words and is reported.
PHRASES = {
    "1 not in common": 'no common belief is supported', "0 in common": 'a common belief is opposed', "corroboration == -1": 'the person would be bound by decisions within a treaty', "court == -1": 'the person does not give an international court the final say',
    "all(against)": 'the person disagrees with an independent review of detention, or a court’s say in it, and would also allow searches with no reason', "model.evidence(base['ECON.03.610'], a)[0] not in (1, None)": 'the person disagrees that income gaps or wealth gaps should be narrowed',
    "any((k in a.old and (not isof(n, '1')) for n, k in ((614, 'S5a.a/Common/1'), (616, 'S5a.b/Common/1'), (617, 'S5a.c/Common/1'))))": 'one of the three answers on elections is not the open and fair one',
    "set(z.get('direct', []))": 'a defining belief is opposed', "direct": 'a defining belief is opposed', "weak": 'there is a reservation', "flags": 'there is a flag', "reasons": 'a general cutoff is missed',
    "details": 'one of the older notes on birthplace, threat or authority applies',
    "any(map(no, gaps))": 'the person disagrees that income gaps or wealth gaps should be narrowed', "any(map(yes, gaps))": 'the person agrees that income gaps or wealth gaps should be narrowed',
    "status(r) == 'full'": 'it is a full match so far',
    "'replace' in (v(221), v(222))": 'the person would replace the economic system, now or in the long run',
    "'ban' in (v('public'), v('coop'))": 'the person would ban government-owned businesses or worker cooperatives',
    "v('public') == v('coop') == 'regular'": 'government-owned businesses and worker cooperatives should both be a normal, ongoing part of the economy',
    "weak == {'CULT.04.478'}": 'the only reservation is about putting fellow citizens first',
    "{get('BE-15/Common/1'), get('BE-15/Clarify/1')} == {'integration', 'accommodation'}": 'of newcomers and long-settled communities, one should fit in and the other should be given room',
    "get('EN-08/D07/main-approach') == get('EN-08/Clarify/1') == 'managed'": 'land should be used at a pace that can last, in general and when it is privately owned',
    "{get(k) for k in ks} == {'binding', 'partial'}": 'the president must obey one of the two bodies, legislature or court, and the other except where the law says otherwise',
    "get('C3b.b/Common/1') == get('C3b.b/Common/2') == 'voluntary'": 'religious courts are enforced only when everyone agreed to use them, in private and in criminal cases',
    "[n for n in (221, 223) if ans(n) == 'replace']": 'the person would replace the economic system or the system of government now',
    "bool(targets)": 'the person gives specialists the final say on goals, in general or in a named field',
    "veto != 1": 'the person does not agree to a veto on sharing oil', "corroboration != 1": 'the person would be bound by decisions within a treaty, or did not say',
    "1 in (delegation, court)": 'the person accepts being bound by delegated decisions, or by an international court', "court != 1": 'the person does not give an international court the final say',
    "right is not None": 'the person says whether their own government has a right to be obeyed', "law == 1": 'the person says there is no duty to obey a law just because it is the law',
    "v == 1": 'the person says that no government, or none today, has a right to be obeyed', "-1 in (law, v)": 'the person says there is a duty to obey the law, or that some government has a right to be obeyed',
    "t['Core'] is None": 'no defining belief is settled',
    "z['anchor']": 'one fully tested defining belief is supported', "len(civic) < 2": 'the person does not tie the nation to both political values and citizenship',
    "managed < 2": 'the person does not choose lasting use for both the county forest and private wild land',
    "all((a.old[k] == v if v else yes(k) for k, (v, _) in alternatives.items() if k in a.old))": 'the other two questions are answered in favor', "alternatives[absent[0]][1]": 'related answers stand in for the missing one',
    "len(absent) == 1": 'exactly one of the three questions on markets, opportunity and the guarantor of services is unanswered',
    "sum([yes('CU-01/D07h/presumption'), yes('CU-01/Clarify/1'), a.old.get('CU-01/Common/1') in ('strong', 'weighed')]) >= 2": 'at least two of the three questions on custom are answered in its favor',
    "applications >= 2": 'the person favors at least two of the three ways government could promote traditional morals',
    "yes('G6.a/Common/' + str(i))": 'the person agrees with each of the three statements on ordinary people and those in power',
    "model.evidence(base['CULT.07.621'], a)[0] != 1": 'a learnable shared culture with civic allegiance is not supported', "model.evidence(base['ECON.03.608'], a)[0] != 1": 'markets within public rules is not supported',
    "sum([pos('4'), pos('6') or pos('7'), pos('8')]) >= 2": 'at least two of solidarity, subsidiarity and a market with duties are supported',
    "'replace' not in cases": 'the person would replace none of schools, family life and local organizations', "cases.count('reform') >= 2": 'the person would keep but improve at least two of schools, family life and local organizations',
    "'unavailable' in (a.old.get('O5.c/Common/1'), a.old.get('O5.c/Clarify/1'))": 'the shop owner or the vandal would have no say in the amends',
    "b.get(422)": 'the person named exceptions to equal rights', "set(b[422]) <= {'1', '2'}": 'the only exceptions are in the military or the clergy',
    "any((keys[i]['role'] == 'Core' for i in ids))": 'the profile has a defining belief', "any((keys[i]['role'] == 'Typical' and model.evidence(keys[i], a)[0] == 1 for i in ids))": 'a common belief is supported',
    "keys['ECON.17.1198'] is base['ECON.17.1198']": 'the question on job training or raising the lowest incomes is not answered', "model.evidence(base['ECON.17.1198'], a)[0] == 1": 'related answers support open chances',
    "model.evidence(base['ECON.03.610'], a)[0] != 1": 'narrowing income or wealth gaps is not supported', "model.evidence(base['SOC.01.181'], a)[0] == 1": 'ending unfair treatment of women is supported',
    "model.evidence(base['CON.2'], a)[0] != 1": 'obeying the legislature and the courts is not both supported',
    "set(v(619)) & {'party', 'leader', 'military', 'councils', 'other'}": 'someone’s political approval is needed to run for the top office', "isinstance(v(619), list)": 'the question on who must approve candidates is answered',
    "election()": 'elections are open and fair and the winners take office', "isinstance(v(128), list)": 'the question on what the law should guarantee unions is answered',
    "v(15) == v(16) == 'regular'": 'government-owned businesses and worker cooperatives should both be a normal, ongoing part of the economy', "{'organize', 'bargain'} <= set(v(128))": 'the law should guarantee forming a union and bargaining with it',
    "b.get(7) in set('456789')": 'the person wants most of the economy owned by workers, customers, government, communities or a mix of these, or held in common', "b.get(77)": 'the question on guaranteed services is answered',
    "model.direction(model.observe(a, 591)) == 1": 'one party should hold all the top offices by law', "model.observe(a, 218) == 'monopoly'": 'only the party in power may run',
    "model.observe(a, 219) == 'closed'": 'the rules make sure the party in power always stays', "model.observe(a, 220) == 'block'": 'the government may stay after losing',
    "isinstance(a.old.get('BE-13/Clarify/1'), list)": 'the older question on what makes someone American is answered', "includes(59, 'plan')": 'government targets should decide output during the change',
}
# What some of these phrases ask, for the flip test, which builds surveys from the conditions: question, answers, asked for.
MEANS = {
    'someone’s political approval is needed to run for the top office': [('S5a.d/Common/1', ['party', 'leader', 'military', 'councils', 'other'], True)],
    'elections are open and fair and the winners take office': [('S5a.a/Common/1', ['open'], True), ('S5a.b/Common/1', ['fair'], True), ('S5a.c/Common/1', ['transfer'], True)],
    'the law should guarantee forming a union and bargaining with it': [('EC-19/Common/1', ['organize'], True), ('EC-19/Common/1', ['bargain'], True)],
    'should both be a normal, ongoing part of the economy': [('EC-01/D08b/public', ['regular'], True), ('EC-01/D08b/coop', ['regular'], True)],
    'land should be used at a pace that can last, in general and when it is privately owned': [('EN-08/D07/main-approach', ['managed'], True), ('EN-08/Clarify/1', ['managed'], True)],
}
UNKNOWN = []
# Older answers that are worked out from other questions (older.py, `older`), so a look at one question does not find them.
CARE = (('NEW/guaranteed-services', ('routine',)), ('NEW/guaranteed-services', ('school',)))
DERIVED = {('S1.c/Common/1', 'voluntary'): (('S1.c/D08/state', ('no',)),), ('EC-11/Common/1', 'public'): CARE, ('NEW/guaranteed-services', 'public'): CARE,
           ('S3.e/Common/2', 'favor'): (('S3.e/Repair/sanction-range', ('jail_six_months', 'longer_jail')),), ('EC-01/Common/1', 'glad'): (('EC-01/Common/1', ('glad',)),)}
for old, slot in (('EC-01/D07c/today-public', 'EC-01/D08b/public'), ('EC-01/D07c/today-coop', 'EC-01/D08b/coop')):
    DERIVED |= {(old, c): ((slot, ('regular', 'exception')),) for c in ('a', 'sa')}
DERIVED |= {('S1.e/D07i/public-duty', c): (('S1.e/D07i/public-duty', ('d', 'sd')), ('NEW/tenant-lawyer', ('d', 'sd'))) for c in ('d', 'sd')}
PERSON = {'ancestry': ('ancestry_person',), 'culture': ('culture_person',), 'values': ('culture_person', 'civic_person'), 'citizenship': ('civic_person',)}
DERIVED |= {(s, c): (('NEW/american-claim', people),) for s in ('BE-13/Clarify/1', 'NEW/american-claim') for c, people in PERSON.items()}
# What a branch does when its body holds no plain effect. Keyed by file and by the code of its test.
SWAPS = 'Swaps in the later reading of one belief. The belief is listed above as it is finally read'
OUTCOMES = {
    ('repair07.py', "p == 'CULT.08'"): SWAPS, ('repair07.py', "p == 'OUT.01' and a.old.get('EN-06/Common/1') == 'joint'"): 'The belief on how much ecology matters counts for half',
    ('repair07.py', "p == 'ECON.17' and keys['ECON.17.1198'] is base['ECON.17.1198']"): 'The belief on open chances is read from related answers, and counts for half',
    ('review_j.py', "p == 'AUTH.SOV'"): SWAPS, ('review_j.py', "p == 'AUTH.SUB'"): SWAPS, ('score_k.py', "p == 'AUTH.SOV'"): SWAPS, ('score_k.py', "p == 'CULT.04'"): SWAPS, ('review_j.py', "p == 'OUT.01'"): SWAPS,
    ('review_j.py', "p == 'AUTH.DD'"): 'Two rules about the public vote count as one belief', ('review_j.py', "p == 'OUT.14'"): 'Drops one older rule, which is not listed',
    ('review_j.py', "p == 'AUTH.LL' and a.old.get('S1.d.labor/D07j/control') in ('a', 'sa', 'd', 'sd')"): 'The belief on owning oneself is read from the transfusion and work questions, not from its stand-in',
    ('release_rules.py', "p == 'CULT.08' and 1 not in common and (0 in common)"): 'At most shared beliefs. It counts as a missing requirement',
    ('release_rules.py', "p == 'AUTH.DD' and a.old.get('G5.a/Common/1') == 'some_binding' and (a.old.get('G5.a/D07i/regular') not in ('sa', 'a', 'd', 'sd'))"): 'The belief that a vote settles a question counts for half',
    ('release_rules.py', "p == 'SOC.01'"): 'Keeps a note of the answer on custom for the page. It changes no grade',
    ('stable_score.py', "p == 'AUTH.CL' and (model.direction(model.observe(a, 591)) == 1 or model.observe(a, 218) == 'monopoly' or model.observe(a, 219) == 'closed' or (model.observe(a, 220) == 'block'))"): 'At most shared beliefs. It counts as an opposed defining belief, so no older route can raise the profile',
    ('score89.py', "p in ('ECON.11', 'ECON.12')"): 'Runs the longer check listed next', ('score89.py', "p in ('ECON.08', 'ECON.16', 'SOC.03')"): 'Runs the longer check listed next',
    ('rc1.py', "p == 'AUTH.SL' and (yes('S4.b/Common/1/Detail') or a.old.get('S4.c/Common/1') in ('restricted', 'conformity'))"): 'Held at a qualified match, because moral limits on harmless choices limit practical freedom',
    ('rc1.py', "p == 'AUTH.SUB' and (not yes('G1.c/D07b/spillover'))"): 'Held at a qualified match, because authority over effects that cross local borders is not established',
    ('rc1.py', "p == 'CULT.03' and (not yes('CU-10/Common/1')) and (not yes('BE-01/D07h/unchosen'))"): 'Held at a qualified match, because special social duties are not established',
    ('rc1_calibration.py', "p in signatures and z['coverage'] <= 0.5"): 'Held at a qualified match, because at most half of the defining evidence is settled',
    ('rc1_calibration.py', "p == 'AUTH.REP' and a.old.get('S5b.f/Common/1') != 'accessible'"): 'Held at a qualified match, because an open way to challenge officials is not established',
    ('rc1_calibration.py', "p == 'AUTH.CIV' and all((a.old.get(k) in ('preventive', 'unrestricted') for k in ('S3.b/Common/1', 'S3.b/Clarify/1')))"): 'Held at a qualified match, because both homes and messages may be searched without suspicion',
    ('rc1_calibration.py', "p == 'CULT.03' and a.old.get('BE-01/D07h/unchosen') not in ('a', 'sa') and (a.old.get('CU-10/D07b/main-ground') not in ('position', 'unity'))"): 'Held at a qualified match, because neither unchosen duties nor a unity reason for aid is established',
    ('stable_score.py', "show"): 'Names the kind of match. It changes no grade',
}


class Words:
    def __init__(self, bank, tables, answers, label):
        self.bank, self.tables, self.Answers, self.label = bank, tables, answers, label
        self.number = {int(k): v['slot'] for k, v in tables['engine.q'].items()}
        self.meaning = {}   # a piece of a condition -> the question, the answers it names, and whether it asks for them or against them
        self.letters = {v[0]: (k, {b: a for a, b in v[1].items()}) for k, v in tables['policy.by'].items()}

    @cache
    def old(self, slot):
        """older answer -> the answers of this survey that a check reads as that one"""
        out = {}
        q = self.bank.get(slot)
        for code in q['ids'] if q else ():
            seen = self.Answers({slot: [code] if q['multi'] else code}).old.get(slot)
            for c in seen if isinstance(seen, list) else [seen]:
                out.setdefault(c, []).append(code)
        return out

    def slot(self, x):
        return self.number.get(x) if isinstance(x, int) else x if isinstance(x, str) and x in self.bank else None

    def picks(self, x, codes, verb='is'):
        slot = self.slot(x)
        if slot is None and not any((x, c) in DERIVED for c in ([codes] if isinstance(codes, str) else codes)):
            return f'the answer to a question this survey no longer asks {verb} one of its old answers'
        if isinstance(x, int) and isinstance(codes, str):   # letters, as the older files write them
            table = self.letters.get(x, (None, {}))[1]
            codes = [table[c] for c in codes if c in table]
        elif isinstance(codes, str):
            codes = [codes]
        elif isinstance(x, int):
            table = self.letters.get(x, (None, {}))[1]
            codes = [table.get(c, c) for c in codes]
        made = [DERIVED[x if isinstance(x, str) else slot, c] for c in codes if (x if isinstance(x, str) else slot, c) in DERIVED]
        if made and verb in ('is', 'is not', 'includes', 'does not include'):
            said = []
            for parts in dict.fromkeys(tuple(m) for m in made):
                one = []
                for s, ticked in parts:
                    t = f'“{self.label(s)}” {"includes" if self.bank[s]["multi"] else "is"} ' + ' or '.join(f'“{self.label(s, c)}”' for c in ticked)
                    self.meaning[t] = (s, list(ticked), ' not' not in verb)
                    one.append(t)
                said.append(' and '.join(one))
            text = ' or '.join(f'({t})' if ' and ' in t else t for t in said)
            return text if ' not' not in verb else f'not ({text})'
        found = [c for o in codes if o is not None for c in self.old(slot).get(o, [])]
        found = [c for c in self.bank[slot]['ids'] if c in found]
        none = None in codes or '' in codes
        if not found and not none:
            if all(c in ('n', 'other', 'no_rule', 'another') for c in codes):
                return f'“{self.label(slot)}” {verb} an answer without a side, which now counts as no answer'
            return f'“{self.label(slot)}” {verb} an answer this survey no longer has'
        said = ' or '.join(f'“{self.label(slot, c)}”' for c in found)
        text = f'“{self.label(slot)}” {verb} {said}' + (' or unanswered' if none and said else 'unanswered' if none else '')
        self.meaning[text] = (slot, found, ' not' not in verb)
        return text


class Reader:
    """One function of one file, read for one profile."""

    def __init__(self, words, name, profile):
        self.w, self.name, self.p, self.out, self.env = words, name, profile, [], {}

    def value(self, n):
        """A constant, or None when it is not one."""
        try:
            return ast.literal_eval(n)
        except Exception:
            pass
        if isinstance(n, ast.Name):
            return self.env.get(n.id)
        if isinstance(n, (ast.Tuple, ast.List)):
            x = [self.value(e) for e in n.elts]
            return None if None in x else x
        if isinstance(n, ast.BinOp) and isinstance(n.op, ast.Add):
            a, b = self.value(n.left), self.value(n.right)
            return a + b if isinstance(a, str) and isinstance(b, str) else None
        if isinstance(n, ast.Subscript):
            a, b = self.value(n.value), self.value(n.slice)
            try:
                return a[b]
            except Exception:
                return None
        return None

    def asked(self, n):
        """The question an expression reads, as a number or a slot."""
        if isinstance(n, ast.Call):
            f = ast.unparse(n.func)
            if f in ('a.old.get', 'a.get', 'get', 'v', 'ans', 'b.get') and n.args:
                x = self.value(n.args[0])
                if f == 'v' and self.name == 'draft08.py' and isinstance(self.env.get('slots'), dict):
                    x = self.env['slots'].get(x)
                return x
        if isinstance(n, ast.Subscript) and ast.unparse(n.value) in ('a', 'a.old', 'b'):
            return self.value(n.slice)
        if isinstance(n, ast.BoolOp) and isinstance(n.op, ast.Or):
            return self.asked(n.values[0])
        if isinstance(n, ast.Name) and self.env.get('=' + n.id) is not None and ast.unparse(n) not in PHRASES:
            return self.asked(self.env['=' + n.id])
        return None

    def unknown(self, n, yes=True):
        said = PHRASES.get(ast.unparse(n))
        if said:
            return said if yes else f'not ({said})'
        UNKNOWN.append((self.name, n.lineno, ast.unparse(n)))
        return f'a condition this script cannot put into words ({self.name}, line {n.lineno})'

    def profile_test(self, n):
        """True, False or None when the test is not about the profile."""
        if isinstance(n, ast.Compare) and isinstance(n.left, ast.Name) and n.left.id in ('p', 'profile') and len(n.ops) == 1:
            v = self.value(n.comparators[0])
            if v is None:
                return None
            hit = self.p == v if isinstance(n.ops[0], (ast.Eq, ast.NotEq)) else self.p in v
            return hit if isinstance(n.ops[0], (ast.Eq, ast.In)) else not hit
        return None

    def cond(self, n, yes=True):
        """Words for a condition, or True/False when it only asks which profile this is."""
        if ast.unparse(n) in PHRASES:
            return self.unknown(n, yes)
        t = self.profile_test(n)
        if t is not None:
            return t if yes else not t
        if isinstance(n, ast.BoolOp):
            every = isinstance(n.op, ast.And) == yes
            parts = [self.cond(v, yes) for v in n.values]
            if (False if every else True) in parts:
                return not every
            parts = [x for x in parts if not isinstance(x, bool)]
            return every if not parts else parts[0] if len(parts) == 1 else (' and ' if every else ' or ').join(f'({x})' if ' and ' in x or ' or ' in x else x for x in parts)
        if isinstance(n, ast.UnaryOp) and isinstance(n.op, ast.Not):
            return self.cond(n.operand, not yes)
        isnt = 'is' if yes else 'is not'
        if isinstance(n, ast.Name):
            inner = self.env.get('=' + n.id)
            return self.cond(inner, yes) if inner is not None and n.id not in self.busy(n.id) else self.unknown(n, yes)
        if isinstance(n, ast.Call):
            f = ast.unparse(n.func)
            if f in ('yes', 'no', 'y', 'd') and n.args:
                xs = [self.value(x) if not isinstance(x, ast.Starred) else None for x in n.args]
                if self.name == 'draft08.py' and isinstance(self.env.get('slots'), dict):
                    xs = [x if x in self.w.bank else self.env['slots'].get(x) for x in xs]
                if None in xs:
                    return self.unknown(n, yes)
                side = ('a', 'sa') if f in ('yes', 'y') else ('d', 'sd')
                return (' and ' if yes else ' or ').join(self.w.picks(x, side, isnt) for x in xs)
            if f in ('isof', 'has', 'tick') and len(n.args) >= 2:
                xs = [self.value(x) for x in n.args]
                if self.name == 'draft08.py' and isinstance(self.env.get('slots'), dict) and xs[0] not in self.w.bank:
                    xs[0] = self.env['slots'].get(xs[0])
                if None in xs:
                    return self.unknown(n, yes)
                verb = ('includes' if yes else 'does not include') if f != 'isof' and not (f == 'has' and self.name == 'cal83.py') else isnt
                return (' and ' if yes else ' or ').join(self.w.picks(xs[0], x, verb) for x in xs[1:])
            if f in ('z.get', 't.get', 'r.get') and n.args and isinstance(self.value(n.args[0]), str):
                return ('' if yes else 'not: ') + STATE.get(self.value(n.args[0]), self.unknown(n))
            if f in ('all', 'any') and n.args and isinstance(n.args[0], (ast.GeneratorExp, ast.ListComp)) and len(n.args[0].generators) == 1:
                g = n.args[0].generators[0]
                items = self.value(g.iter)
                if isinstance(g.iter, ast.Constant):
                    items = list(g.iter.value)
                if items is not None and isinstance(g.target, ast.Name) and not g.ifs:
                    parts = []
                    for item in items:
                        keep = self.env.get(g.target.id)
                        self.env[g.target.id] = item
                        parts.append(self.cond(n.args[0].elt, yes))
                        self.env[g.target.id] = keep
                    if all(isinstance(x, str) for x in parts):
                        return (' and ' if (f == 'all') == yes else ' or ').join(parts)
            return self.unknown(n, yes)
        if isinstance(n, ast.Subscript) and ast.unparse(n.value) in ('z', 't', 'r'):
            return ('' if yes else 'not: ') + STATE.get(self.value(n.slice), self.unknown(n))
        if isinstance(n, ast.Compare) and len(n.ops) == 1:
            left, op, right = n.left, n.ops[0], n.comparators[0]
            if isinstance(op, (ast.Is, ast.IsNot)):
                x = self.asked(left)
                return self.w.picks(x, [None], 'is' if isinstance(op, ast.Is) == yes else 'is not') if x is not None else self.unknown(n, yes)
            positive = isinstance(op, (ast.Eq, ast.In)) == yes
            x = self.asked(left)
            if x is not None and isinstance(op, (ast.Eq, ast.NotEq, ast.In, ast.NotIn)):
                v = ast.literal_eval(right) if isinstance(right, (ast.Constant, ast.Tuple)) and all(isinstance(e, ast.Constant) for e in getattr(right, 'elts', [])) else self.value(right)
                if v is not None:
                    return self.w.picks(x, list(v) if isinstance(v, (tuple, list, set)) else [v], 'is' if positive else 'is not')
            if isinstance(op, (ast.In, ast.NotIn)) and ast.unparse(right) in ('a.old', 'a', 'b'):
                x = self.w.slot(self.value(left))
                return f'“{self.w.label(x)}” is {"answered" if positive else "not answered"}' if x else self.unknown(n, yes)
            if isinstance(op, (ast.In, ast.NotIn)) and self.asked(right) is not None and self.value(left) is not None:
                return self.w.picks(self.asked(right), [self.value(left)], 'includes' if positive else 'does not include')
            key = self.value(left.slice) if isinstance(left, ast.Subscript) and ast.unparse(left.value) in ('z', 't') else self.value(left.args[0]) if isinstance(left, ast.Call) and ast.unparse(left.func) in ('z.get', 't.get') and left.args else None
            v = self.value(right)
            if key in STATE and v is not None:
                signs = {ast.GtE: ('at least', 'below'), ast.Gt: ('above', 'at most'), ast.Lt: ('below', 'at least'), ast.LtE: ('at most', 'above'), ast.Eq: ('', 'not'), ast.NotEq: ('not', ''), ast.In: ('one of', 'none of'), ast.NotIn: ('none of', 'one of')}
                said = f'{v:.0%}' if isinstance(v, (int, float)) and not isinstance(v, bool) and key not in ('extra', 'observed') else str(v)
                return f'{STATE[key]} is {signs[type(op)][0 if yes else 1]} {said}'.replace('  ', ' ')
        return self.unknown(n, yes)

    def busy(self, name):
        return ()

    def effect(self, call):
        f = ast.unparse(call.func)
        args = [self.value(a) for a in call.args] + [self.value(k.value) for k in call.keywords]
        note = next((a for a in args if isinstance(a, str) and ' ' in a), None)
        flag = next((a for a in args if isinstance(a, bool)), None)
        extra = {k.arg: self.value(k.value) for k in call.keywords}
        said = EFFECT.get(f)
        if f == 'revise' and self.name == 'scoring83.py':
            said = {'qualified': 'Held at a qualified match', 'scoped overlap': BELOW}.get(args[0])
            note = args[1]
        if f == 'decision':
            said = {'qualified': EFFECT['qualify'], 'shared': EFFECT['shared'], 'blocked': EFFECT['block']}.get(args[0])
        if f in ('change', 'overlap'):
            said = 'Raised to a qualified match' if self.name == 'score89.py' and extra.get('grade') != 'scoped' else 'Shown as a narrow finding' if extra.get('grade') == 'scoped' else 'Held at a qualified match' if flag else BELOW
            if self.name == 'rc3b.py':
                said = BELOW if flag is False else 'Held at a qualified match'
        if f == 'limit':
            said = ('Held at a qualified match' if 'qualified' in args else 'At most shared beliefs') if self.name == 'engine.py' else BELOW if flag else 'Held at a qualified match'
        return (said, note) if said else None

    def body(self, statements, when):
        """Walk statements in order. `when` holds the conditions that are true here."""
        when = list(when)
        for s in statements:
            if isinstance(s, ast.FunctionDef):
                continue
            if isinstance(s, ast.Assign) and len(s.targets) == 1 and isinstance(s.targets[0], ast.Name):
                v = self.value(s.value)
                self.env[s.targets[0].id] = v
                if v is None:
                    self.env['=' + s.targets[0].id] = s.value
                    self.found(s.value, when, s)
                continue
            if isinstance(s, ast.Assign) and len(s.targets) == 1 and isinstance(s.targets[0], ast.Tuple) and isinstance(s.value, ast.Tuple):
                for t, v in zip(s.targets[0].elts, s.value.elts):
                    if isinstance(t, ast.Name):
                        self.env[t.id] = self.value(v)
                continue
            if isinstance(s, ast.If):
                c = self.cond(s.test)
                before = len(self.out)
                if c is not False:
                    self.body(s.body, when + ([c] if isinstance(c, str) else []))
                if c is not True:
                    other = self.cond(s.test, False)
                    self.body(s.orelse, when + ([other] if isinstance(other, str) else []))
                    # What follows an early return holds only when its condition does not.
                    if s.body and isinstance(s.body[-1], ast.Return) and isinstance(other, str) and len(other) < 400 and 'cannot put into words' not in other:
                        when.append(other)
                elif s.body and isinstance(s.body[-1], ast.Return):
                    return
                if c is not False and self.about(s) and len(self.out) == before and not any(isinstance(x, ast.If) for x in s.body):
                    self.add(when + ([c] if isinstance(c, str) else []), (OUTCOMES.get((self.name, ast.unparse(s.test))) or 'Changes how the profile is read. ' + ('This script cannot say how' if not (r := self.reads(s)) else r), None), s)
                continue
            if isinstance(s, ast.Return) and self.name == 'boundaries.py' and isinstance(s.value, ast.Tuple):
                self.add(when, (EFFECT['shared'], self.value(s.value.elts[0])), s)
                return
            if isinstance(s, (ast.Return, ast.Expr)) and s.value is not None:
                self.found(s.value, when, s)
                if isinstance(s, ast.Return):
                    return
            if isinstance(s, ast.For):
                self.add(when, (f'Looks at several questions in turn ({self.name}, line {s.lineno}). This script cannot put the loop into words', None), s) if self.about(s) or any(isinstance(x, str) for x in when) else None

    def about(self, n):
        return any(self.profile_test(x) is True and isinstance(x.ops[0], (ast.Eq, ast.In)) for x in ast.walk(n) if isinstance(x, ast.Compare))

    def reads(self, s):
        text = [v for x in ast.walk(ast.Module(s.body, [])) if isinstance(x, ast.Constant) and isinstance(v := x.value, str) and len(v) > 30 and ' ' in v]
        return 'It carries this note: “' + text[0] + '”' if text else ''

    def found(self, n, when, at):
        """Calls that settle the grade, wherever they sit in a returned expression."""
        if isinstance(n, ast.IfExp):
            for part, yes in ((n.body, True), (n.orelse, False)):
                c = self.cond(n.test, yes)
                if c is not False:
                    self.found(part, when + ([c] if isinstance(c, str) else []), at)
            return
        for x in ast.walk(n):
            if isinstance(x, ast.Call) and isinstance(x.func, ast.Name) and (e := self.effect(x)):
                self.add(when, e, at)
                return
            if self.name == 'stable_score.py' and isinstance(x, ast.Call) and ast.unparse(x.func) == 'dict' and any(k.arg == 'coverage' for k in x.keywords):
                return   # the general test itself, described once at the top of the file
            if isinstance(x, ast.Call) and ast.unparse(x.func) == 'dict' and any(k.arg in ('show', 'grade', 'label') for k in x.keywords):
                k = {k.arg: self.value(k.value) for k in x.keywords}
                note = next((self.value(a) for a in ast.walk(x) if isinstance(a, ast.Constant) and isinstance(a.value, str) and len(a.value) > 30), None)
                self.add(when, ({True: 'Raised to a match', False: BELOW}.get(k.get('show'), 'Changes its grade'), note), at)
                return
            if isinstance(x, ast.Call) and ast.unparse(x.func) in ('t.update', 'z.update'):
                k = {k.arg: self.value(k.value) for k in x.keywords}
                if 'grade' in k or 'show' in k:
                    self.add(when, ({'full': 'Full match', 'qualified': 'Held at, or raised to, a qualified match', 'shared': 'At most shared beliefs', 'hidden': BELOW, 'scoped': 'Narrow finding'}.get(k.get('grade'), BELOW if k.get('show') is False else 'Changes its grade'), k.get('policy')), at)
                    return

    def add(self, when, effect, at):
        if not self.touched:
            return
        said, note = effect
        row = {'when': ' and '.join(f'({w})' if ' or ' in w else w for w in when if isinstance(w, str)) or 'always', 'effect': said + '.'}
        if note:
            row['note'] = note
        row['where'] = f'{self.name}:{at.lineno}'
        if row not in self.out:
            self.out.append(row)


def checks(words, profile):
    """Every branch of the scorer's code that names this profile."""
    out, seen = [], set()
    for name in ORDER:
        tree = ast.parse((HERE / name).read_text(encoding='utf-8'))
        constants = {}
        for s in tree.body:
            if isinstance(s, ast.Assign) and isinstance(s.targets[0], ast.Name):
                src = ast.unparse(s.value)
                if src.startswith("TABLES['cases3.numbers']"):
                    constants[s.targets[0].id] = words.tables['cases3.numbers'][ast.literal_eval(s.value.slice)]
                elif src.startswith("TABLES['"):
                    v = words.tables[ast.literal_eval(s.value.slice)]
                    constants[s.targets[0].id] = v
        if name == 'score88.py':
            out += table(words, profile, tree, constants)
            continue
        for f in [x for x in ast.walk(tree) if isinstance(x, ast.FunctionDef) and x.args.args and x.args.args[0].arg in ('p', 'profile')]:
            named = [x for x in ast.walk(f) if isinstance(x, ast.Compare) and Reader(words, name, profile).profile_test(x) is True]
            for top in statements_about(f.body, words, name, profile, constants):
                r = Reader(words, name, profile)
                r.env, r.touched = dict(constants), True
                r.body(top, [])
                out += [x for x in r.out if (x['where'], x['when'], x['effect']) not in seen]
                seen |= {(x['where'], x['when'], x['effect']) for x in r.out}
    return out


def table(words, profile, tree, constants):
    """score88.py keeps one condition per profile in a dictionary."""
    if profile not in words.tables['score88.accepted']:
        return []
    for d in [x for x in ast.walk(tree) if isinstance(x, ast.Dict)]:
        for k, v in zip(d.keys, d.values):
            if isinstance(k, ast.Constant) and k.value == profile and isinstance(v, ast.Tuple):
                r = Reader(words, 'score88.py', profile)
                r.env = dict(constants)
                return [{'when': 'it is not a match so far and there is no reservation or opposed defining belief and ' + r.cond(v.elts[0]), 'effect': 'Raised to a qualified match.', 'note': ast.literal_eval(v.elts[2]), 'where': f'score88.py:{v.lineno}'}]
    return []


def statements_about(body, words, name, profile, constants):
    """The function with only what names this profile, and what comes before it that sets a name or returns early."""
    r = Reader(words, name, profile)
    r.env = dict(constants)
    def names(n):
        for x in ast.walk(n):
            if isinstance(x, ast.Compare):
                if r.profile_test(x) is True and isinstance(x.ops[0], (ast.Eq, ast.In)):
                    return True
        return False
    keep = [s for s in body if names(s) or isinstance(s, ast.Assign) or isinstance(s, ast.If) and not any(isinstance(x, ast.Compare) and r.profile_test(x) is not None for x in ast.walk(s)) and s.body and isinstance(s.body[-1], ast.Return) and len(s.body) == 1 and not s.orelse]
    return [keep] if any(names(s) for s in keep) else []


def branches(profile):
    """(file, line) of every condition in the code that is true for this profile by name. The record has to cover each."""
    out = set()
    for name in ORDER:
        tree = ast.parse((HERE / name).read_text(encoding='utf-8'))
        for x in ast.walk(tree):
            if isinstance(x, (ast.If, ast.IfExp)):
                for c in ast.walk(x.test):
                    if isinstance(c, ast.Compare) and isinstance(c.left, ast.Name) and c.left.id in ('p', 'profile') and isinstance(c.ops[0], (ast.Eq, ast.In)):
                        try:
                            v = ast.literal_eval(c.comparators[0])
                        except Exception:
                            continue
                        if profile == v or not isinstance(v, str) and profile in v:
                            out.add((name, x.lineno, x.end_lineno))
    return out
