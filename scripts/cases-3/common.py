"""Readers shared by the cases-3 scripts: the released cases-2 survey as people see it, and the approved packet."""
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
AGREE = ('sd', 'd', 'n', 'a', 'sa')
TEXT = ('stem', 'lead', 'help', 'options')
OUT = {
    'bank': ROOT / 'd8_runtime/cases-3-bank.json',
    'order': ROOT / 'src/lib/d8/cases-3-order.json',
    'cards': ROOT / 'src/app/d8/cases-3-cards.json',
    'carry': ROOT / 'src/lib/d8/cases-3-carry.json',
    'carry_full': HERE / 'record/carry-full.json',
    'trace': HERE / 'record/trace.json',
    'removed': HERE / 'record/removed-codes.json',
}


# An added answer like these does not split an old one.
CATCH_ALL = ('Something else', 'Another reason', 'Another rule')


# Parts of the review whose cards were approved together with the condition that opens the question.
WITH_CONDITION = (14,)


def load(path):
    return json.loads((ROOT / path).read_text(encoding='utf-8'))


def revision(card, when=None):
    """The review page's own fingerprint of a card's text. Each part of the review hashed slightly different fields. In the parts
    of WITH_CONDITION it covers who sees the question too, so it is compared with the condition the bank ends up with."""
    text = {14: lambda: [card['proposed'], when], 4: lambda: [card['proposed'], card['pair'], card['kind']], 6: lambda: [card['proposed'], card['pair']]}
    value = text.get(card['part'], lambda: card['proposed'])()
    return hashlib.sha1(json.dumps(value, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:8]


def wording(cards, manual, card, slot):
    """The approved text of one question. A card in `revises` corrects questions that other cards wrote: each keeps its own
    card's text apart from the fields the correction names. Any other card holds the whole text."""
    entry = manual['revises'].get(card['id'])
    if not entry:
        return card['pair'] if slot.endswith('/b') and card.get('pair') else card['proposed']
    return {**cards[entry['rows'][slot]]['proposed'], **{field: card['proposed'][field] for field in entry['takes']}}


def on_screen(text):
    """What a person reads, without the packet's marks ("Grid row", "new")."""
    return {**{k: text[k] for k in ('setup', 'prompt', 'context')}, 'answers': [(a['code'], a['label']) for a in text['answers']]}


def display_steps():
    """The hand-written display orders in genome-map.ts."""
    source = (ROOT / 'src/app/d8/genome-map.ts').read_text(encoding='utf-8')
    body = source.split('const displaySteps: Record<string, string> = {', 1)[1].split('\n}', 1)[0]
    rows = [line.strip().rstrip(',') for line in body.splitlines() if line.strip().startswith("'")]
    return {k.strip("'"): v.strip("'").split() for k, v in (row.split(': ', 1) for row in rows)}


def shown_order(slot, ids, steps, bands):
    """`surveyChoices` in genome-map.ts: the order in which the released survey lists the answers."""
    known = steps.get(slot)
    if known and all(i in ids for i in known):
        return known + [i for i in ids if i not in known]
    band = bands.get(slot)
    if not band or band.get('k') != 'o' or not band.get('map'):
        return list(ids)
    rungs = [i for i in ids if isinstance(band['map'].get(i), (int, float))]
    values = [band['map'][i] for i in rungs]
    steps_up = all(b > a for a, b in zip(values, values[1:]))
    steps_down = all(b < a for a, b in zip(values, values[1:]))
    if len(rungs) < 3 or not (steps_up or steps_down):
        return list(ids)
    first = ids.index(rungs[0])
    if ids[first:first + len(rungs)] != rungs or ids[0] in rungs:
        return list(ids)
    return rungs + [i for i in ids if i not in rungs]


class Live:
    """The cases-2 edition: questions with their current wording, routing, orders and cards."""

    def __init__(self):
        raw = load('src/lib/d8/bank.generated.json')
        self.base = {q['slot']: q for q in raw['questions']}
        self.children = raw['children']
        listed = [q['slot'] for q in raw['questions']]
        self.domains, pilots = listed[479:484], listed[698:]
        self.retired = set(load('d8_runtime/cases-2-retired.json'))
        additions = load('d8_runtime/cases-2-additions.json')
        extensions = load('d8_runtime/cases-2-option-extensions.json')
        first, second = load('src/lib/d8/survey-copy.json'), load('src/lib/d8/cases-2-copy.json')
        readings = load('src/app/d8/genome-readings.json')
        steps, bands = display_steps(), {b['slot']: b for b in readings['bands'].values()}
        self.questions = {}
        for slot, q in {**{s: q for s, q in self.base.items() if s not in self.retired}, **additions}.items():
            q = dict(q)
            extra = extensions.get(slot)
            if extra:
                ids = list(q['ids'])
                before = 'investors' if slot == 'EC-02/D08b/title' else 'other'
                at = ids.index(before) if before in ids else len(ids)
                q['ids'], q['options'] = ids[:at] + list(extra) + ids[at:], {**q['options'], **extra}
            for layer in (first, second):
                q.update({k: v for k, v in layer.get(slot, {}).items() if k in TEXT})
            q['ids'] = shown_order(slot, q['ids'], steps, bands)
            self.questions[slot] = q
        self.roots = (set(raw['roots']) | set(pilots) | set(additions)) - self.retired
        order = load('src/lib/d8/cases-2-order.json')
        self.modules, self.orders = order['modules'], order['orders']
        cards = load('src/app/d8/survey-cards.json')
        self.pairs, self.grids = cards['pairs'], cards['grids']


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(dump(value), encoding='utf-8')


def dump(value):
    return json.dumps(value, ensure_ascii=False, indent=1) + '\n'
