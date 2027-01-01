"""What an update from an older edition asks of one person, and how long the new edition takes.

Usage: python3 scripts/cases-3/burden.py ANSWERS.json     a stored answers object: question IDs and a few "__" keys
       python3 scripts/cases-3/burden.py --estimate [N]   synthetic people only, N per group (default 300)

The stored object names its edition in `__wording` (none for the first edition). Nothing is written or sent.
Questions that are asked again can open or close follow-ups, so their answers are filled in many times: the old answer
where it still exists, otherwise a random one. The middle and the 5% to 95% range are printed.
"""
import json
import random
import statistics
import sys

from common import OUT, Live
from route import PASS, Survey, released

MINUTES = 90  # What the site tells people to allow for cases-2.


class Update:
    def __init__(self):
        self.survey = Survey.built()
        self.table = json.loads(OUT['carry_full'].read_text(encoding='utf-8'))

    def split(self, answers, source):
        """Old answers sorted into kept (by new question), asked again and retired."""
        kept, again, retired = {}, set(), set()
        for slot, value in answers.items():
            entry = self.table[source].get(slot)
            if not entry:
                raise SystemExit(f'{slot} is not a question of the {source} edition')
            if entry['result'] == 'retired':
                retired.add(slot)
                continue
            target = entry.get('to', slot)
            given = value if isinstance(value, list) else [value]
            new = [entry['codes'].get(code) for code in given]
            if all(new):
                if isinstance(value, str) or entry.get('single'):
                    new = new[0] if len(set(new)) == 1 else None
                if new and self.survey.valid(target, new):
                    kept[target] = new
                    continue
            again.add(target)
        return kept, again, retired

    def measure(self, stored, runs=200, seed=1):
        answers = {k: v for k, v in stored.items() if not k.startswith('__')}
        source, index = stored.get('__wording') or 'original', stored.get('__order') or 0
        kept, again, retired = self.split(answers, source)
        rng, rows = random.Random(seed), []
        for _ in range(runs):
            path = self.survey.route(kept, index, lambda slot, choices, used: self.likely(rng, slot, choices, answers))
            shown = set(path['active'])
            # A kept answer can name a choice that is no longer offered (freedoms the person no longer agrees with).
            open_ = {s for s in shown if s not in kept or s in path['remaining']}
            repeat = open_ & (again | set(kept))
            screens = [set(c['slots']) & open_ for c in self.survey.screens(path)]
            rows.append({
                'answers kept': len(shown & set(kept)), 'kept but no longer shown': len(set(kept) - shown),
                'questions asked again': len(repeat), 'questions never asked before': len(open_ - repeat),
                'screens with a question asked again': sum(bool(s & repeat) for s in screens),
                'screens that are all new': sum(bool(s) and not s & repeat for s in screens),
                'screens to answer': sum(map(bool, screens)), 'screens in the whole survey': len(screens),
            })
        return {'source': source, 'old answers': len(answers), 'old questions retired': len(retired), 'runs': rows}

    def likely(self, rng, slot, choices, old):
        before = old.get(slot)
        if before is not None and self.survey.valid(slot, before) and (before in PASS or set(before if isinstance(before, list) else [before]) <= set(choices)):
            return before
        return pick(rng, self.survey.questions[slot], choices)


def pick(rng, q, choices, passes=0.0, lean=None):
    if passes and rng.random() < passes:
        return rng.choice(PASS)
    if not q['multi']:
        if lean is not None and q['ids'] == ['sd', 'd', 'n', 'a', 'sa']:
            return rng.choices(q['ids'], lean)[0]
        return rng.choice(choices)
    alone = [c for c in choices if c in q['exclusive']]
    free = [c for c in choices if c not in alone]
    if alone and (not free or rng.random() < .15):
        return [rng.choice(alone)]
    picked = rng.sample(free, min(len(free), rng.choice((1, 1, 2, 2, 3))))
    return [c for c in picked if not any(c == b and a in picked for a, b in q.get('apart', []))]


def words(survey, cards, path):
    """Words on the screens of one path. Agree scales and repeated grid answers are counted once."""
    def length(*parts):
        return sum(len((p or '').split()) for p in parts)
    grids, pairs = {g['id']: g for g in cards['grids']}, {p['id']: p for p in cards['pairs']}
    out = []
    for screen in survey.screens(path):
        total, slots = 0, screen['slots']
        if screen['kind'] == 'grid':
            grid = grids[survey.grid_of[slots[0]]]
            rows = [r for r in grid['rows'] if r['slot'] in slots]
            total = length(grid['stem'], grid.get('help'), *grid['options'].values())
            total += sum(length(r['label'], r.get('help')) for r in rows)
        else:
            pair = pairs[survey.pair_of[slots[0]]] if screen['kind'] == 'pair' else None
            for n, slot in enumerate(slots):
                q = survey.questions[slot]
                answers = () if q['ids'] == ['sd', 'd', 'n', 'a', 'sa'] else q['options'].values()
                if pair and n == len(slots) - 1:
                    total += length(pair['switches'][0], pair.get('prompts', [pair.get('prompt') or q['stem']])[0], *answers)
                else:
                    total += length(q['lead'], q['stem'], q['help'], *answers)
        out.append(total)
    return out


def middle(values):
    values = sorted(values)
    at = lambda p: values[min(len(values) - 1, round(p * (len(values) - 1)))]
    return {'median': statistics.median(values), 'from': at(.05), 'to': at(.95)}


def people(survey, count, seed):
    """Synthetic surveys with different habits: how often they pass, how strongly they lean, and the module order."""
    rng = random.Random(seed)
    for n in range(count):
        passes = (0, 0, .03, .1)[n % 4]
        tilt = rng.uniform(-1, 1)
        lean = [max(.2, 1 - tilt), max(.3, 1.5 - tilt), .6, max(.3, 1.5 + tilt), max(.2, 1 + tilt)]
        index = rng.randrange(128)
        yield index, survey.route({}, index, lambda s, c, u: pick(rng, survey.questions[s], c, passes, lean))


def estimate(count):
    old, new, update = released(), Survey.built(), Update()
    live_cards = {'pairs': Live().pairs, 'grids': Live().grids}
    cards = json.loads(OUT['cards'].read_text(encoding='utf-8'))
    before, after, rows = [], [], []
    for index, path in people(old, count, 11):
        before.append((len(old.screens(path)), sum(words(old, live_cards, path)), len(path['active'])))
        result = update.measure({**path['used'], '__wording': 'cases-2', '__order': index}, runs=1, seed=index)
        kept, _, _ = update.split(path['used'], 'cases-2')
        rng = random.Random(index)
        full = new.route(kept, index, lambda s, c, u: update.likely(rng, s, c, path['used']))
        opened = [w for w, s in zip(words(new, cards, full), new.screens(full)) if set(s['slots']) - set(kept)]
        rows.append({**result['runs'][0], 'words': sum(opened)})
    for index, path in people(new, count, 12):
        after.append((len(new.screens(path)), sum(words(new, cards, path)), len(path['active'])))
    per_screen = MINUTES / statistics.median(b[0] for b in before)
    per_word = MINUTES / statistics.median(b[1] for b in before)
    show = lambda name, values: print(f"  {name}: {middle(values)['median']:.0f} ({middle(values)['from']:.0f} to {middle(values)['to']:.0f})")
    print(f'{count} synthetic people in each group. Middle value, then the 5% to 95% range.')
    print(f'Scale: "about {MINUTES} minutes" for cases-2 is {60 * per_screen:.1f} seconds a screen, or {1 / per_word:.0f} words a minute.')
    for title, group in (('cases-2, first time', before), ('cases-3, first time', after)):
        print(title)
        show('questions', [g[2] for g in group])
        show('screens', [g[0] for g in group])
        show('words', [g[1] for g in group])
        show('minutes by screens', [g[0] * per_screen for g in group])
        show('minutes by words', [g[1] * per_word for g in group])
    print('cases-2 to cases-3, update')
    for key in rows[0]:
        show(key, [r[key] for r in rows])
    show('minutes by screens', [r['screens to answer'] * per_screen for r in rows])
    show('minutes by words', [r['words'] * per_word for r in rows])


def main(arguments):
    if not arguments:
        raise SystemExit(__doc__)
    if arguments[0] == '--estimate':
        return estimate(int(arguments[1]) if len(arguments) > 1 else 300)
    with open(arguments[0], encoding='utf-8') as file:
        stored = json.load(file)
    result = Update().measure(stored.get('answers', stored) if '__wording' not in stored else stored)
    rows = result.pop('runs')
    for key, value in result.items():
        print(f'{key}: {value}')
    for key in rows[0]:
        m = middle([r[key] for r in rows])
        print(f"{key}: {m['median']:.0f}" + (f" ({m['from']} to {m['to']})" if m['from'] != m['to'] else ''))


if __name__ == '__main__':
    main(sys.argv[1:])
