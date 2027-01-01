"""Write approved admin drafts into the source files of cases-3, rebuild, and run the build checks.

    python3 scripts/cases-3/apply_drafts.py FILE --check    do everything, then put every file back
    python3 scripts/cases-3/apply_drafts.py FILE            do it, and keep the result if every check passes

FILE comes from “Download approved drafts” on /admin/drafts. All of its drafts go in together or none do. It refuses:
    a draft that is not approved, or a file that is not such an export;
    a draft for any edition but cases-3, and every draft once cases-3 is released;
    a draft whose question or belief has changed since the draft was written;
    two drafts that set the same text to different things;
    anything that the builds or their checks stop on. Every file is then put back as it was.

Where a draft lands: a question's text in packet/packet.json, a belief in beliefs.json if it is shared and in profiles.json if not.
A question that a rule starts to read leaves unscored.json. No released edition's file is ever written, and that is checked.
It changes files only. Look at the diff, run the tests and grades.py compare, and commit as usual."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import build_scorer  # noqa: E402
from common import HERE, ROOT, dump, revision  # noqa: E402

# Cards for questions that had none. Not a part of the review, so no approval there can be mistaken for one of these.
ADMIN_PART = 15
EDITION, FORMAT = 'cases-3', 'polyaxis-drafts/1'
PACKET, MANUAL, PROFILES, BELIEFS, UNSCORED = (HERE / x for x in ('packet/packet.json', 'manual.json', 'profiles.json', 'beliefs.json', 'unscored.json'))
BUILT = ['d8_runtime/cases-3-bank.json', 'd8_runtime/_cases3/tables.json', 'src/lib/d8/cases-3-order.json', 'src/lib/d8/cases-3-carry.json',
         'src/lib/d8/cases-3-catalog.json', 'src/app/d8/cases-3-cards.json', 'src/app/d8/reconcile-cases-3.json',
         # build_scorer.py writes the issue stances too, and they follow the questions and the profiles they contradict.
         'd8_runtime/_cases3/stances.json', 'src/lib/d8/cases-3-stances.json', 'src/lib/d8/cases-3-stance-sources.json']
TEXT = ('claim', 'support', 'oppose')
read = lambda path: json.loads((ROOT / path).read_text(encoding='utf-8'))


class Refused(Exception):
    pass


def unreleased():
    """The registry says whether the edition is released. Anything this cannot read counts as released."""
    source = (ROOT / 'src/lib/d8/editions.ts').read_text(encoding='utf-8')
    found = re.search(r'const cases3: Edition = \{.*?\breleased: (\w+)', source, re.S)
    return bool(found) and found[1] in ('preview', 'false')


# What a draft starts from. src/lib/admin/matching-map.ts works out the same values, and a test compares them all. ----------------

def question_value(slot, bank, cards):
    q = bank[slot]
    grid = next(((g, r) for g in cards['grids'] for r in g['rows'] if r['slot'] == slot), None)
    pair = next((p for p in cards['pairs'] if slot in p['slots']), None)
    other = 1 - pair['slots'].index(slot) if pair else 0
    return {'setup': q['lead'] or '', 'prompt': q['stem'], 'help': q['help'] or '', 'answers': [{'code': c, 'label': q['options'][c]} for c in q['ids']],
            'grid': {'heading': grid[0]['stem'], 'row': grid[1]['label']} if grid else None,
            'second': {'setup': pair['switches'][other] or '', 'prompt': (pair.get('prompts') or [None, None])[other] or q['stem']} if pair else None}


def belief_value(belief, shared):
    b = {**shared.get(belief.get('shared'), {}), **belief}
    return {'claim': b['claim'], 'role': b['kind'] if b['role'] == 'defining' else b['role'], 'support': b['support'], 'oppose': b['oppose'], 'shared': belief.get('shared')}


# Question text ------------------------------------------------------------------------------------------------------------------

class Cards:
    """The approved cards, and the text on them that a draft may change."""

    def __init__(self, packet, manual):
        self.packet, self.manual = packet, manual
        self.cards = {c['id']: c for c in packet['cards']}
        self.bank, self.shown = read('d8_runtime/cases-3-bank.json')['questions'], read('src/app/d8/cases-3-cards.json')
        self.trace = read('scripts/cases-3/record/trace.json')['cards']
        self.by_slot = {c['slot']: c for c in packet['cards'] if not c['proposed']}
        self.touched = {}

    def card(self, slot):
        """The card behind a question, and which half. A question that has kept its older wording gets a card with the text it has now."""
        if slot in self.trace:
            card = self.cards[self.trace[slot]['card']]
            if card['id'] in self.manual['split']:
                raise Refused(f'{slot}: card {card["id"]} holds a whole grid. Change it by hand in packet.json and manual.json')
            return card, 'pair' if slot.endswith('/b') and card.get('pair') else 'proposed'
        self.write_down(slot)
        value = question_value(slot, self.bank, self.shown)
        # The build takes the wording of a pair or a grid from the cards only if every part of it has one.
        for group in [p['slots'] for p in self.shown['pairs']] if value['second'] else [[r['slot'] for r in g['rows']] for g in self.shown['grids']] if value['grid'] else []:
            for s in group if slot in group else []:
                if s not in self.trace:
                    self.write_down(s)
        return self.card(slot)

    def write_down(self, slot):
        q, v = self.bank[slot], question_value(slot, self.bank, self.shown)
        text = {'setup': v['setup'], 'prompt': v['prompt'], 'context': v['help'], 'control': 'Select all that apply' if q['multi'] else 'Choose one', 'answers': v['answers'],
                'when_second': v['second'], 'grid': v['grid'] and {'stem': v['grid']['heading'], 'row': v['grid']['row']}}
        card = self.by_slot.get(slot)   # A card that only changed the scoring.
        if card:
            card['proposed'] = text
        else:
            card = {'id': 'admin ' + slot, 'part': ADMIN_PART, 'row': None, 'slot': slot, 'cls': 'Edited in admin', 'carry': 'yes', 'codes': '', 'rev': '', 'proposed': text, 'pair': None}
            self.cards[card['id']] = card
            self.packet['cards'].append(card)
            self.packet['decisions'].append({'id': card['id'], 'part': ADMIN_PART, 'slot': slot, 'status': 'build', 'rev': ''})
        self.trace[slot] = {'card': card['id']}
        self.stamp(card)

    def fingerprint(self, card):
        """As the bank reads it: some cards were decided together with the condition that opens their question. A draft never changes that."""
        return revision(card, self.bank.get(card['slot'], {}).get('when'))

    def touch(self, card):
        """A draft will change this card. It may only build on the text that was decided, never make up for one that was not."""
        if card['id'] not in self.touched:
            if self.fingerprint(card) != card['rev']:
                raise Refused(f"{card['id']}: its text or condition is not the revision that was decided. Settle that first")
            self.touched[card['id']] = card

    def stamp(self, card):
        """The approved text becomes the decided revision. Only ever for a card that a draft changed."""
        card['rev'] = self.fingerprint(card)
        for d in self.packet['decisions']:
            if d['id'] == card['id']:
                d['rev'] = card['rev']

    def holders(self, slot, key):
        """The cards that hold one part of a question's text. Where a later card corrects several questions (`revises` in manual.json),
        it holds the parts it names, for all of them. The earlier card holds the rest, and the later one repeats it for its own question."""
        card, half = self.card(slot)
        entry = self.manual['revises'].get(card['id'])
        if not entry:
            return [(card, half)]
        if key in entry['takes']:
            return [(card, half)]
        return [(self.cards[entry['rows'][slot]], 'proposed')] + ([(card, half)] if slot == card['slot'] and key in ('setup', 'prompt', 'context', 'answers') else [])

    def together(self, slot, key):
        """The other questions that a change of this part would change too, on a card that corrects several."""
        entry = self.manual['revises'].get(self.card(slot)[0]['id'])
        return set(entry['rows']) - {slot} if entry and (key == 'carry' or key in entry['takes']) else set()

    def places(self, draft):
        """Each changed part of a draft: a name for the place, where it is, and the new text."""
        slot, old, new, out = draft['item'], draft['base'], draft['value'], []

        def put(card, half, holder, key, value, name):
            self.touch(card)
            out.append(((card['id'], half, name), holder, key, value))
        for field, key in (('setup', 'setup'), ('prompt', 'prompt'), ('help', 'context'), ('answers', 'answers')):
            if old[field] != new[field]:
                for card, half in self.holders(slot, key):
                    had = {a['code']: a for a in card[half]['answers']}
                    put(card, half, card[half], key, [{**had.get(a['code'], {}), **a} for a in new[field]] if key == 'answers' else new[field], field)
        if old['grid'] != new['grid']:
            if old['grid']['row'] != new['grid']['row']:
                (card, half), = self.holders(slot, 'grid')
                put(card, half, card[half]['grid'], 'row', new['grid']['row'], 'row')
            if old['grid']['heading'] != new['grid']['heading']:
                for row in next(g for g in self.shown['grids'] if any(r['slot'] == slot for r in g['rows']))['rows']:
                    (card, half), = self.holders(row['slot'], 'grid')
                    put(card, half, card[half]['grid'], 'stem', new['grid']['heading'], 'heading')
        if old['second'] != new['second']:
            (card, half), = self.holders(slot, 'when_second')
            text = card[half]
            if not text['when_second']:
                self.touch(card)
                text['when_second'] = dict(old['second'])
            side = 'second' if slot.endswith('/b') else 'first'
            fix = next((f for f in self.packet['fixes']['when_second'] if f['card'] == card['id'] and f.get('half', 'first').split()[0] == side), None)
            if old['second']['setup'] != new['second']['setup']:
                put(card, half, fix or text['when_second'], 'setup', new['second']['setup'], 'second setup')
            if old['second']['prompt'] != new['second']['prompt']:
                put(card, half, text['when_second'], 'prompt', new['second']['prompt'], 'second prompt')
        return out

    def ask_again(self, slot):
        """Earlier answers do not stand for the new wording. Returns whether manual.json changed."""
        card = self.card(slot)[0]
        card['carry'] = 'no'
        kept = self.manual['carry'].pop(card['id'], None), self.manual['carry_reviewed']['cards'].pop(card['id'], None)
        return any(kept)


# Beliefs ------------------------------------------------------------------------------------------------------------------------

def belief_places(draft, profiles, shared):
    beliefs, rule, old, new, out = profiles[draft['profile']]['beliefs'], draft['item'], draft['base'], draft['value'], []
    own = old['shared'] and not new['shared']
    if new['shared'] and new['shared'] != old['shared']:
        raise Refused(f'{rule}: a draft cannot point a belief at another shared one')
    if own:
        b = {}
        for key, value in beliefs[rule].items():
            b.update({k: new[k] for k in TEXT} if key == 'shared' else {key: value})
        beliefs[rule] = b
    name = ('beliefs.json', old['shared']) if old['shared'] and not own else (draft['profile'], rule)
    holder = shared[old['shared']] if old['shared'] and not own else beliefs[rule]
    for key in TEXT:
        if own or old[key] != new[key]:
            out.append((name + (key,), holder, key, new[key]))
    if old['role'] != new['role']:
        b, defining = beliefs[rule], new['role'] in ('irreducible', 'application')
        b['role'] = 'defining' if defining else new['role']
        b.pop('kind', None)
        if defining:
            b['kind'] = new['role']
            b.setdefault('why', draft['note'])
    return out


def now_read(profiles, shared, across):
    lines = [x for p in profiles.values() for x in p.get('finding', [])]
    lines += [x for p in profiles.values() for b in p['beliefs'].values() for side in ('support', 'oppose') for x in {**shared.get(b.get('shared'), {}), **b}[side]]
    used = {part.split(' ', 1)[0] for line in lines for part in line.split(' AND ')}
    used |= {x['slot'] for table in ('blocks', 'limits', 'confirm') for rules in across[table].values() for rule in rules for x in rule['all']}
    return used | {x['slot'] for groups in across['deciding'].values() for group in groups for x in group}


# All of it ----------------------------------------------------------------------------------------------------------------------

def apply(export):
    """Writes the sources. Returns what it did, in words, and whether any rule or answer code changed."""
    if not isinstance(export, dict) or export.get('format') != FORMAT or not export.get('drafts'):
        raise Refused('This is not a file of approved drafts from /admin/drafts, or it is empty')
    if not unreleased():
        raise Refused(f'{EDITION} is released, so its questions and rules are frozen')
    drafts, problems = export['drafts'], []
    for d in drafts:
        if d.get('edition') != EDITION:
            problems.append(f"{d.get('item')}: it is for {d.get('edition')}, and only {EDITION} can change")
        elif d.get('status') != 'approved':
            problems.append(f"{d['item']}: it is not approved ({d.get('status')})")
        elif d.get('kind') not in ('question', 'belief'):
            problems.append(f"{d['item']}: unknown kind {d.get('kind')}")
    if problems:
        raise Refused('\n'.join(problems))
    packet, manual, profiles, shared, unscored = (json.loads(p.read_text(encoding='utf-8')) for p in (PACKET, MANUAL, PROFILES, BELIEFS, UNSCORED))
    bank, shown = read('d8_runtime/cases-3-bank.json')['questions'], read('src/app/d8/cases-3-cards.json')
    for d in drafts:
        if d['kind'] == 'question':
            current = question_value(d['item'], bank, shown) if d['item'] in bank else None
        else:
            belief = profiles.get(d['profile'], {}).get('beliefs', {}).get(d['item'])
            current = belief and belief_value(belief, shared)
        if current != d['base']:
            problems.append(f"{d['item']}: it has changed since this draft was written. Reject the draft and write a new one")
        elif d['value'] == current:
            problems.append(f"{d['item']}: the draft changes nothing")
        elif set(d['value']) != set(current) or d['kind'] == 'question' and any(bool(d['value'][k]) != bool(current[k]) for k in ('grid', 'second')):
            problems.append(f"{d['item']}: the draft does not have the parts this {d['kind']} has")
    if problems:
        raise Refused('\n'.join(problems))

    cards, places, edited, said, manual_changed = Cards(packet, manual), {}, {}, [], False
    by_item = {d['item']: d for d in drafts if d['kind'] == 'question'}
    for d in by_item.values():
        # A card that corrects several questions cannot change for one of them without changing the rest, so each needs its own draft.
        shared_parts = [(f, k) for f, k in (('setup', 'setup'), ('prompt', 'prompt'), ('help', 'context'), ('answers', 'answers')) if d['value'][f] != d['base'][f]]
        for other in sorted({s for _, k in shared_parts for s in cards.together(d['item'], k)} | (cards.together(d['item'], 'carry') if d.get('old_answers') == 'ask_again' else set())):
            twin = by_item.get(other)
            same = twin and all(twin['value'][f] == d['value'][f] for f, k in shared_parts if other in cards.together(d['item'], k)) and twin.get('old_answers') == d.get('old_answers')
            if not same:
                problems.append(f"{d['item']}: one decided card holds this for {other} too. Approve the same change there, in the same file")
    if problems:
        raise Refused('\n'.join(problems))
    for d in drafts:
        found = cards.places(d) if d['kind'] == 'question' else belief_places(d, profiles, shared)
        edited[d['id']] = {name[0] for name, *_ in found}
        for name, holder, key, value in found:
            if name in places and places[name][2] != value:
                problems.append(f"{d['item']}: another draft in this file sets its {name[-1]} to something else")
            places[name] = holder, key, value
        if d['kind'] == 'question' and d.get('old_answers') == 'ask_again':
            manual_changed |= cards.ask_again(d['item'])
        fields = [k for k in d['value'] if d['value'][k] != d['base'][k]]
        others = [] if d['kind'] == 'question' or not d['value']['shared'] or not set(fields) & set(TEXT) else \
            [profiles[p]['name'] for p in profiles for b in profiles[p]['beliefs'].values() if b.get('shared') == d['value']['shared'] and p != d['profile']]
        said.append(f"{d['item']}: {', '.join(fields)}" + (f" (also changes {', '.join(others)})" if others else ''))
    if problems:
        raise Refused('\n'.join(problems))
    for holder, key, value in places.values():
        holder[key] = value
    asked = [d for d in drafts if d['kind'] == 'question']
    for card in cards.touched.values():
        cards.stamp(card)
    if asked:
        # sync_packet.py will not replace a packet that holds these, so a refresh from the review folder cannot lose them.
        packet['admin_edits'] = packet.get('admin_edits', []) + [{'draft': d['id'], 'slot': d['item'], 'card': c} for d in asked for c in sorted(edited[d['id']])]
        PACKET.write_text(dump(packet), encoding='utf-8')
    if manual_changed:
        MANUAL.write_text(dump(manual), encoding='utf-8')
    if len(asked) < len(drafts):
        used = now_read(profiles, shared, read('src/app/d8/reconcile-cases-3.json'))
        for group in (g for g in unscored.values() if isinstance(g, dict)):
            said += [f'{s}: a rule reads it now, so it leaves unscored.json' for s in group['slots'] if s in used]
            group['slots'] = [s for s in group['slots'] if s not in used]
        unscored = {k: g for k, g in unscored.items() if not isinstance(g, dict) or g['slots']}
        for path, value in ((PROFILES, profiles), (BELIEFS, shared), (UNSCORED, unscored)):
            path.write_text(dump(value), encoding='utf-8')
    codes = any([a['code'] for a in d['base']['answers']] != [a['code'] for a in d['value']['answers']] for d in asked)
    return said, codes or len(asked) < len(drafts), {cards.card(d['item'])[0]['id'] for d in asked if d.get('old_answers') == 'keep'}


def run(script, *options):
    done = subprocess.run([sys.executable, str(HERE / script), *options], capture_output=True, text=True, cwd=ROOT)
    if done.returncode:
        lines = (done.stderr + done.stdout).strip().splitlines()
        raise Refused(f'{script} stopped:\n' + '\n'.join([x for x in lines if x.startswith(('PROBLEM', 'Stopped'))][:20] or lines[-20:]))
    return done.stdout


def keep_beside_new_choices(kept):
    """“Earlier answers still count” is the ruling that README asks for when a new choice stands beside a carried answer."""
    import build
    packet, manual = json.loads(PACKET.read_text(encoding='utf-8')), json.loads(MANUAL.read_text(encoding='utf-8'))
    try:
        built = build.Build(packet, manual, False)
    except build.Stop as stop:
        raise Refused(str(stop))
    wanted = {card: split for card, split in built.review.items() if card in kept}
    if wanted:
        manual['carry_reviewed']['cards'].update({card: {'choices': split} for card, split in wanted.items()})
        MANUAL.write_text(dump(manual), encoding='utf-8')


def rebuild(rules, kept):
    keep_beside_new_choices(kept)
    run('build.py')
    run('check_bank.py')
    run('build_scorer.py')
    if rules:
        found = run('holders.py')
        if 'NOT FULL' in found:
            raise Refused('holders.py: a sincere holder no longer reaches a full match:\n' + found)
    run('profile_rules.py')


def files():
    return [p for p in HERE.rglob('*') if p.is_file() and '__pycache__' not in p.parts] + [ROOT / p for p in BUILT]


def everything_else():
    """A fingerprint of every other file of the survey, its scorer and its results page: the released editions among them."""
    mine = {ROOT / p for p in BUILT}
    return {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for folder in ('d8_runtime', 'src/lib/d8', 'src/app/d8', 'api') for p in sorted((ROOT / folder).rglob('*'))
            if p.is_file() and '__pycache__' not in p.parts and p not in mine}


def main(arguments):
    if len(arguments) not in (1, 2) or arguments[1:] not in ([], ['--check']):
        sys.exit(__doc__)
    before, others, done = {p: p.read_bytes() for p in files()}, everything_else(), False
    was = json.loads(before[ROOT / BUILT[0]])['questions']
    try:
        export = json.loads(Path(arguments[0]).read_text(encoding='utf-8'))
        said, rules, kept = apply(export)
        rebuild(rules, kept)
        if everything_else() != others:
            raise Refused('A file outside cases-3 changed')
        now = read(BUILT[0])['questions']
        mine = {d['item'] for d in export['drafts']}
        said += [f'{s}: also changes, because it shares text with a question above' for s in now if now[s] != was.get(s) and s not in mine]
        done = not arguments[1:]
    except (Refused, KeyError, TypeError, ValueError) as stop:
        sys.exit(f'Refused. Nothing was changed.\n{stop if isinstance(stop, (Refused, ValueError)) else "The file does not have the parts of a draft: " + repr(stop)}')
    finally:
        if not done:
            for path in files():
                if path not in before:
                    path.unlink()
            for path, data in before.items():
                if not path.exists() or path.read_bytes() != data:
                    path.write_bytes(data)
    print('\n'.join(said))
    print('Every check passes. Nothing was changed (--check).' if arguments[1:] else 'Applied, and every check passes. Now look at the diff, run grades.py compare and the tests, and commit.')


if __name__ == '__main__':
    main(sys.argv[1:])
