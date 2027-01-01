"""The survey path of the cases-3 bank, driven only by its data files. It mirrors `route` in bank.ts and `surveyScreens`
in survey-path.ts, so the build can be checked before the edition is registered."""
import json

from common import OUT, load

PASS = ('skip', 'unsure')


class Survey:
    def __init__(self, bank, order, cards):
        self.questions, self.children = bank['questions'], bank['children']
        self.modules = {m['id']: m for m in order['modules']}
        self.orders = order['orders']
        self.grid_of = {r['slot']: g['id'] for g in cards['grids'] for r in g['rows']}
        self.pairs = {p['id']: p for p in cards['pairs']}
        self.pair_of = {}
        paired = {s for p in cards['pairs'] for s in p['slots']}
        for p in cards['pairs']:
            for s in p['slots']:
                self.pair_of[s] = p['id']
            if p['rule'] and p['rule'] not in self.grid_of and p['rule'] not in paired:
                self.pair_of[p['rule']] = p['id']

    @classmethod
    def built(cls):
        return cls(*(json.loads(OUT[k].read_text(encoding='utf-8')) for k in ('bank', 'order', 'cards')))

    def valid(self, slot, value):
        q = self.questions.get(slot)
        if not q:
            return False
        if value in PASS:
            return True
        if not q['multi']:
            return isinstance(value, str) and value in q['options']
        return (isinstance(value, list) and 0 < len(value) == len(set(value)) and all(v in q['options'] for v in value)
                and (len(value) == 1 or not set(value) & set(q['exclusive']))
                and not any(set(two) <= set(value) for two in q.get('apart', [])))

    def choices(self, slot, used):
        q = self.questions[slot]
        source = q.get('endorsedFrom')
        if not source:
            return list(q['ids'])
        return [c for c in q['ids'] if c in q['exclusive'] or used.get(source[c]) in ('a', 'sa')]

    def opens(self, slot, used):
        q = self.questions[slot]
        if not all(s in used for s in q.get('endorsedFrom', {}).values()):
            return False
        return not q.get('when') or any(all(self.meets(t, used) for t in group) for group in q['when'])

    @staticmethod
    def meets(test, used):
        value, codes = used.get(test['id']), test['values']
        given = value if isinstance(value, list) else [] if value in PASS or value is None else [value]
        if codes[0] == '$unless':
            return not set(given) & set(codes[1:])
        return bool(set(given) & set(codes))

    def route(self, answers, index, answer=None):
        """`answer(slot, choices, used)` is asked for anything `answers` does not hold."""
        used, active, remaining, modules, seen = {}, [], [], [], set()

        def visit(slot, out):
            if slot in seen or not self.opens(slot, used):
                return
            seen.add(slot)
            active.append(slot)
            out.append(slot)
            value = answers.get(slot)
            if value is None and answer:
                value = answer(slot, self.choices(slot, used), used)
            if value is None or isinstance(value, list) and set(value) - set(self.choices(slot, used)):
                remaining.append(slot)
                return
            used[slot] = value
            for child in self.children.get(slot, []):
                visit(child, out)

        for module in self.orders[index]:
            slots = []
            for slot in self.modules[module]['roots']:
                visit(slot, slots)
            if slots:
                modules.append((module, slots))
        return {'used': used, 'active': active, 'remaining': remaining, 'modules': modules}

    def screens(self, route):
        out = []
        for module, slots in route['modules']:
            seen, here = set(), set(slots)
            for slot in slots:
                if slot in seen:
                    continue
                if slot in self.grid_of:
                    screen = [s for s in slots if self.grid_of.get(s) == self.grid_of[slot]]
                    kind = 'grid'
                else:
                    pair = self.pairs.get(self.pair_of.get(slot))
                    if pair and set(pair['slots']) <= here:
                        rule = pair['rule'] if self.pair_of.get(pair['rule']) == pair['id'] and pair['rule'] in here else None
                        if rule and rule != slot:
                            continue
                        screen, kind = ([rule] if rule else []) + pair['slots'], 'pair'
                    else:
                        screen, kind = [slot], 'single'
                out.append({'module': module, 'kind': kind, 'slots': screen})
                seen.update(screen)
        return out


def released():
    """The cases-2 edition in the same shape, for comparison and for checking this file against the released router."""
    from common import Live
    live = Live()
    questions = {}
    for slot, q in live.questions.items():
        questions[slot] = {k: q[k] for k in ('slot', 'lead', 'stem', 'help', 'multi', 'ids', 'options', 'exclusive')}
        if q.get('endorsedFrom'):
            questions[slot]['endorsedFrom'] = q['endorsedFrom']
        if q.get('when'):
            groups = []
            for group in q['when']:
                tests = []
                for test in group:
                    was = live.questions[test['id']]
                    states = None if was['multi'] else was.get('states')
                    codes = [c for c in was['ids'] if (s := states.get(c) if states else c) and
                             ('*' in test['values'] or s in test['values'])]
                    tests.append({'id': test['id'], 'values': codes or ['$none']})
                groups.append(tests)
            questions[slot]['when'] = groups
    goals, authority = 'G4a.a/Common/1', 'G4a.a/D07e/authority'
    children = {p: [s for s in slots if s in questions] for p, slots in live.children.items() if p in questions}
    for slot in live.domains:
        questions[slot]['when'] = questions[slot]['when'] + [[{'id': authority, 'values': ['a', 'sa']}, {'id': goals, 'values': ['$unless', 'experts']}]]
        children.setdefault(authority, []).append(slot)
    inline = {'BE-01/D08/identity': ['BE-01/P87/sustain'], 'W2b.c/D07e/threshold': ['W2b.c/P87/purposes'],
              'S1.b/Common/1': ['NEW/duty-own-government', 'NEW/duty-abusive-government', 'S1.b/P87/duty'],
              'EC-25/D07c/equal-terms': ['NEW/last-store']}
    at_end = {'com-repair': ['NEW/repair-neighborhood'], 'env-need': ['NEW/flood-town'], 'own-size': ['NEW/home-buyers'],
              'law-police': ['NEW/face-cameras'], 'pol-tech': ['NEW/loan-program'], 'tax-who': ['NEW/top-tax'],
              'int-ally': ['NEW/ally-starts-war']}
    moved = ['EC-16/D07g/transition', 'EC-16/D07g/endpoint']
    goal = {'id': 'EC-01/Common/1/Detail', 'values': ['worker_coop', 'consumer_coop', 'public', 'community', 'social_mix', 'common']}
    for slot in moved:
        questions[slot]['when'] = [[{'id': p, 'values': ['replace']}, goal] for p in ('PH-04/Common/1', 'PH-04/Common/2')]
    modules = []
    for m in live.modules:
        roots = [s for r in m['roots'] if r not in moved for s in [r, *inline.get(r, [])] if s in questions]
        roots += at_end.get(m['id'], []) + (moved if m['id'] in ('chg-econ', 'own-mix') else [])
        modules.append({**m, 'roots': roots})
    return Survey({'questions': questions, 'children': children}, {'modules': modules, 'orders': live.orders},
                  load('src/app/d8/survey-cards.json'))
