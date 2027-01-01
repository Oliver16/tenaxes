"""Build the cases-3 question bank from the approved packet. Nothing it writes is edited by hand.

Usage: python3 scripts/cases-3/build.py [--allow-pending] [--check] [--packet FOLDER] [--out FOLDER]

Without --allow-pending the build stops (exit 2) while any card it needs is undecided, and writes nothing.
With it, undecided questions keep their cases-2 wording, undecided new questions are left out, and the bank is
marked `"release": false` with the list. --packet reads the review folder as it is now (approved-manifest.json and
site/items.json) and, once the build succeeds, refreshes the copy in packet/. Without it that copy is used. --check compares with the files on disk instead of writing them.

Inputs: the released cases-2 files, packet/packet.json (approved text) and manual.json (what cards say only in words).
The script stops with a list, and never guesses, when a card and the data around it do not fit together.
"""
import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

from common import CATCH_ALL, HERE, OUT, ROOT, WITH_CONDITION, Live, dump, load, on_screen, revision, wording, write
from sync_packet import read, save

USED = {'build', 'retire', 'pending'}
IGNORED = {'leave-out', 'keep-live', 'superseded'}
# These modules are the only ones that share questions: the two wait for answers from both modules.
SHARED = {'EC-16/D07g/transition': ('chg-econ', 'own-mix'), 'EC-16/D07g/endpoint': ('chg-econ', 'own-mix')}


class Stop(Exception):
    def __init__(self, problems, code=1):
        super().__init__('\n'.join(problems))
        self.problems, self.code = problems, code


def choose(packet, manual):
    """Decide which card settles each slot. A later part of the review replaces an earlier one."""
    decisions = {d['id']: d for d in packet['decisions']}
    problems, winner = [], {}
    for card in sorted(packet['cards'], key=lambda c: c['part']):
        decision = decisions.get(card['id'])
        if not decision or decision['status'] in IGNORED:
            continue
        status = decision['status']
        if status not in USED:
            problems.append(f"{card['id']}: unknown status {status}")
            continue
        if decision['rev'] != card['rev'] or card['part'] not in WITH_CONDITION and revision(card) != card['rev']:
            problems.append(f"{card['id']}: the text is not the revision that was decided")
        for slot in covers(card, manual):
            before = winner.get(slot)
            if before and before[0]['part'] == card['part']:
                problems.append(f"{slot}: cards {before[0]['id']} and {card['id']} both claim it")
            winner[slot] = (card, status)
    if problems:
        raise Stop(problems)
    return winner


def covers(card, manual):
    """The slots a card speaks for: existing ones it changes, or new ones it adds."""
    split = manual['split'].get(card['id'])
    if split:
        return split['slots'] + split['retire']
    if card['id'] in manual['revises']:
        return list(manual['revises'][card['id']]['rows'])
    if card['id'] in manual['retires']:
        return manual['retires'][card['id']]['slots']
    if card['id'] in manual['acts_on']:
        return [manual['acts_on'][card['id']]['slot']]
    return [card['slot']]


def question(slot, text, exclusive):
    control = text['control']
    return {
        'slot': slot,
        'lead': text['setup'] or None,
        'stem': text['prompt'],
        'help': text['context'] or None,
        'multi': control.startswith('Select all'),
        'ids': [a['code'] for a in text['answers']],
        'options': {a['code']: a['label'] for a in text['answers']},
        'exclusive': exclusive,
    }


class Build:
    def __init__(self, packet, manual, allow_pending):
        self.live, self.manual, self.packet = Live(), manual, packet
        self.winner = choose(packet, manual)
        self.problems, self.pending, self.bank = [], [], {}
        self.trace, self.text, self.renamed, self.cut = {}, {}, {}, {}
        self.auto_gates = []
        self.by_id = {c['id']: c for c in packet['cards']}
        # A fix names its card and, for a card that holds both cases, which half.
        self.fixes = {(f['card'], f.get('half', 'first').split()[0]): f['setup'] for f in packet['fixes']['when_second']}
        self.fixed = set()
        self.questions()
        if self.pending and not allow_pending:
            raise Stop(['Not released: these cards are still undecided.'] +
                       [f"  {p['card']}  {p['slot']}" for p in self.pending], 2)
        self.routing()
        self.cards()
        self.order()
        self.carry()
        self.removed()
        if self.problems:
            raise Stop(self.problems)

    def fail(self, text):
        self.problems.append(text)

    # Questions ------------------------------------------------------------------------------------------------------

    def add(self, slot, card, text, was=None):
        old = self.live.questions.get(was or slot)
        multi = text['control'].startswith('Select all')
        ids = [a['code'] for a in text['answers']]
        stated = self.manual['exclusive'].get(slot, {}).get('codes')
        kept = [c for c in (old or {}).get('exclusive', []) if c in ids] if multi and slot == (was or slot) else []
        exclusive = stated if stated is not None else kept
        alone = [a['code'] for a in text['answers'] if 'choose this alone' in a['label']]
        if set(alone) - set(exclusive) or set(exclusive) - set(ids) or exclusive and not multi:
            self.fail(f"{card['id']}: which answers clear the others is not settled")
        if 'clears the others' in text['control'] and not exclusive:
            self.fail(f"{card['id']}: says an answer clears the others, but none is set")
        if len(set(ids)) != len(ids):
            self.fail(f"{card['id']}: two answers share a code")
        if slot in self.bank:
            self.fail(f"{card['id']}: {slot} is already in the bank")
        self.bank[slot] = question(slot, text, exclusive)
        if slot in self.manual['apart']:
            self.bank[slot]['apart'] = self.manual['apart'][slot]['codes']
        self.text[slot] = text
        self.trace[slot] = {'card': card['id'], 'rev': card['rev'],
                            'text': hashlib.sha256(dump(self.bank[slot]).encode()).hexdigest()[:16]}

    def questions(self):
        self.added, self.split_grids = [], {}
        handled = set()
        for slot, q in self.live.questions.items():
            card, status = self.winner.get(slot, (None, None))
            if slot in self.manual['cut']:
                self.cut[slot] = self.manual['cut'][slot]['card']
            elif status == 'retire':
                self.cut[slot] = card['id']
            elif status == 'pending':
                self.pending.append({'card': card['id'], 'slot': slot, 'kept': 'cases-2 wording'})
                self.keep(slot, q, pending=card['id'])
            elif status == 'build' and card['proposed']:
                split = self.manual['split'].get(card['id'])
                if split:
                    if card['id'] not in handled:
                        handled.add(card['id'])
                        self.split(card, split)
                    if slot in split['retire']:
                        self.cut[slot] = card['id']
                    continue
                name = self.name(card)
                if name:
                    self.renamed[slot] = name
                    self.add(name, card, card['proposed'], was=slot)
                else:
                    self.add(slot, card, self.revised(card, slot))
            else:
                self.keep(slot, q)
        for slot, (card, status) in self.winner.items():
            if slot in self.live.questions or card['id'] in self.manual['split']:
                continue
            if status == 'retire':
                self.fail(f"{card['id']}: retires {slot}, which is not in the survey")
            elif status == 'pending':
                self.pending.append({'card': card['id'], 'slot': slot, 'kept': 'left out'})
            else:
                self.added.append(slot)
                if card.get('pair'):
                    for side, text in (('a', card['proposed']), ('b', card['pair'])):
                        self.add(f'{slot}/{side}', card, text)
                else:
                    self.add(slot, card, card['proposed'])
        self.pending.sort(key=lambda p: (p['slot'], p['card']))

    def revised(self, card, slot):
        """The text of a question. Where a later card corrects several, its own question must come out exactly as the card shows it."""
        text = wording(self.by_id, self.manual, card, slot)
        if slot == card['slot'] and on_screen(text) != on_screen(card['proposed']):
            self.fail(f"{card['id']}: changes more of {slot} than manual.json says")
        return text

    def keep(self, slot, q, pending=None):
        self.bank[slot] = {
            'slot': slot, 'lead': q['lead'] or None, 'stem': q['stem'], 'help': q['help'] or None,
            'multi': q['multi'], 'ids': list(q['ids']), 'options': {c: q['options'][c] for c in q['ids']},
            'exclusive': list(q['exclusive']),
        }
        if pending:
            self.bank[slot]['pending'] = pending

    def name(self, card):
        """A question that takes over a slot gets a new ID, so answers to the old one cannot stand in for it."""
        if card['id'] in self.manual['names']:
            return self.manual['names'][card['id']]
        if card['part'] == 4:
            return 'NEW/' + card['key']
        if card['cls'].startswith('Retired'):
            self.fail(f"{card['id']}: replaces {card['slot']} but has no slot name")
        return None

    def split(self, card, split):
        """One card that holds a whole grid: every row is a question with the same answers."""
        text = card['proposed']
        rows = text['grid']['row'].split('\n')
        if len(rows) != len(split['slots']):
            self.fail(f"{card['id']}: {len(rows)} rows for {len(split['slots'])} slots")
        for slot, row, begins in zip(split['slots'], rows, split['rows_begin']):
            if not row.startswith(begins):
                self.fail(f"{card['id']}: the row for {slot} is {row!r}, not {begins!r}")
            # The standalone form follows the packet's other grid rows: the heading, then the row.
            self.add(slot, card, {**text, 'prompt': text['prompt'] + ' ' + row,
                                  'grid': {'stem': text['prompt'], 'row': row}})
            if slot not in self.live.questions:
                self.added.append(slot)
        self.split_grids[split['grid']] = split['slots']

    # Who sees what --------------------------------------------------------------------------------------------------

    def routing(self):
        live, gates = self.live, self.manual['gates']
        under, when = {}, {}
        for parent, slots in live.children.items():
            for slot in slots:
                under.setdefault(slot, []).append(parent)
        for slot in self.bank:
            stated = gates.get(slot)
            if stated:
                under[slot], when[slot] = list(stated['under']), stated['when']
                continue
            was = live.questions.get(slot)
            if not was or slot in live.roots:
                under[slot], when[slot] = [], None
                continue
            when[slot] = [[self.raw(slot, test) for test in group] for group in was['when']] if was.get('when') else None
            for parent in under[slot]:
                if parent not in self.bank:
                    self.fail(f'{slot}: the question that opened it, {parent}, is gone')
        for slot, groups in when.items():
            for test in (t for g in groups or [] for t in g):
                codes = [c for c in test['values'] if c != '$unless']
                target = self.bank.get(test['id'])
                if not target:
                    self.fail(f"{slot}: its condition reads {test['id']}, which is gone")
                elif not codes or set(codes) - set(target['ids']):
                    self.fail(f"{slot}: its condition reads answers {test['id']} no longer has: {codes}")
                elif slot not in gates and test['id'] in self.text and \
                        set(target['ids']) != set(live.questions.get(test['id'], {}).get('ids', [])):
                    self.auto_gates.append({'slot': slot, 'reads': test['id'], 'opens_on': codes,
                                            'new_answers_that_do_not': [c for c in target['ids'] if c not in codes and
                                                                        c not in live.questions[test['id']]['ids']]})
        for slot, traced in self.trace.items():
            card = self.by_id[traced['card']]
            own = slot == card['slot'] or self.renamed.get(self.manual['acts_on'].get(card['id'], {}).get('slot')) == slot
            if card['part'] in WITH_CONDITION and own and revision(card, when[slot]) != card['rev']:
                self.fail(f"{card['id']}: the text and the condition of {slot} are not the revision that was decided")
        for slot in gates:
            if slot not in self.bank and not any(slot == p['slot'] for p in self.pending):
                self.fail(f'manual.json has a condition for {slot}, which is not in the bank')
        self.children, self.roots = {}, []
        for slot, q in self.bank.items():
            if when[slot]:
                q['when'] = when[slot]
            if live.questions.get(slot, {}).get('endorsedFrom'):
                q['endorsedFrom'] = live.questions[slot]['endorsedFrom']
            if under[slot]:
                for parent in under[slot]:
                    self.children.setdefault(parent, []).append(slot)
            else:
                self.roots.append(slot)
        for parent, slots in self.children.items():
            listed = [self.renamed.get(s, s) for s in live.children.get(parent, [])]
            slots.sort(key=lambda s: listed.index(s) if s in listed else len(listed))
        self.children = {p: self.children[p] for p in self.bank if p in self.children}

    def raw(self, slot, test):
        """Live conditions read grouped signals such as "yes". Here they read the answer codes themselves."""
        was = self.live.questions[test['id']] if test['id'] in self.live.questions else None
        if not was:
            return {'id': test['id'], 'values': test['values']}
        states = None if was['multi'] else was.get('states')
        signals = {c: (states.get(c) if states else c) for c in was['ids']}
        codes = [c for c, s in signals.items() if s and ('*' in test['values'] or s in test['values'])]
        return {'id': test['id'], 'values': codes}

    # Pairs and grids ------------------------------------------------------------------------------------------------

    def second(self, slot):
        """What the case says when it comes second: the owner's later fix, or else the card's own second-case text."""
        text, key = self.text[slot], (self.trace[slot]['card'], 'second' if slot.endswith('/b') else 'first')
        approved = text.get('when_second') or {}
        if key in self.fixes:
            self.fixed.add(key)
            return self.fixes[key], approved.get('prompt') or text['prompt']
        if not approved:
            self.fail(f'{key[0]}: {slot} has no wording for when it comes second')
        return approved.get('setup'), approved.get('prompt')

    def cards(self):
        pairs = []
        for pair in self.live.pairs:
            gone = [s for s in pair['slots'] if s not in self.bank]
            if gone:
                if len(gone) == 1:
                    self.fail(f"pair {pair['id']}: only {gone[0]} is gone")
                continue
            changed = [s for s in pair['slots'] if s in self.text]
            rule = self.renamed.get(pair['rule'], pair['rule'])
            new = {**pair, 'rule': rule if rule in self.bank else None}
            if changed:
                if len(changed) == 1 or not all(self.text[s].get('when_second') for s in changed):
                    self.fail(f"pair {pair['id']}: the wording of the second case is not settled")
                    continue
                self.word(new)
            pairs.append(new)
        for pair in self.manual['pairs']:
            here = [s for s in pair['slots'] if s in self.bank]
            if len(here) == 1:
                self.fail(f"pair {pair['id']}: only {here[0]} is in the bank")
            if len(here) == 2:
                pairs.append(self.word({'id': pair['id'], 'rule': pair['rule'], 'slots': pair['slots']}))
        for slot in self.added:
            if slot + '/a' in self.bank:
                pairs.append(self.word({'id': slot[4:], 'rule': None, 'slots': [slot + '/a', slot + '/b']}))
        for key in sorted(set(self.fixes) - self.fixed):
            self.fail(f'The fix for {key[0]} ({key[1]} case) was not used')
        paired = {s for p in pairs for s in p['slots']}
        for slot, text in self.text.items():
            if text.get('when_second') and slot not in paired:
                self.fail(f"{self.trace[slot]['card']}: has second-case wording but no partner")
        for pair in pairs:
            a, b = (self.bank[s] for s in pair['slots'])
            if set(a['ids']) != set(b['ids']) or a['multi'] != b['multi']:
                self.fail(f"pair {pair['id']}: the two cases have different answers")

        grids = []
        for grid in self.live.grids:
            rows = [{**r, 'slot': self.renamed.get(r['slot'], r['slot'])} for r in grid['rows']]
            if grid['id'] in self.split_grids:
                rows = [{'slot': s} for s in self.split_grids[grid['id']]]
            rows = [r for r in rows if r['slot'] in self.bank and (r['slot'] not in self.text or self.text[r['slot']].get('grid'))]
            if len(rows) > 1:
                grids.append(self.grid(grid, rows))
        for new in self.manual['grids']:
            rows = [{'slot': s} for s in new['rows'] if s in self.bank]
            extra = {'id': new['id'], 'options': {}}
            if 'sameForAll' in new:
                extra['sameForAll'] = new['sameForAll']
            at = [g['id'] for g in grids].index(new['after']) + 1
            grids.insert(at, self.grid(extra, rows))
        placed = {r['slot'] for g in grids for r in g['rows']}
        for slot, text in self.text.items():
            if text.get('grid') and slot not in placed:
                self.fail(f"{self.trace[slot]['card']}: is a grid row without a grid")
        self.pairs, self.grids = pairs, grids

    def word(self, pair):
        # switches[0] and prompts[0] are shown when slots[0] came first, so they introduce slots[1].
        b, a = self.second(pair['slots'][1]), self.second(pair['slots'][0])
        pair.pop('prompt', None)
        pair['switches'], pair['prompts'] = [b[0], a[0]], [b[1], a[1]]
        return pair

    def grid(self, grid, rows):
        approved = {r['slot']: self.text[r['slot']] for r in rows if r['slot'] in self.text}
        if not approved:
            return {**grid, 'rows': rows}
        stems = {t['grid']['stem'] for t in approved.values()}
        if len(stems) > 1:
            self.fail(f"grid {grid['id']}: its rows have different headings")
        labels = []
        for row in rows:
            q = self.bank[row['slot']]
            labels.append({c: q['options'][c] if row['slot'] in approved else grid['options'].get(c, q['options'][c])
                           for c in q['ids']})
        if any(set(l) != set(labels[0]) for l in labels):
            self.fail(f"grid {grid['id']}: its rows have different answers")
        per_row = any(l != labels[0] for l in labels)
        if per_row and len(approved) < len(rows):
            self.fail(f"grid {grid['id']}: approved and unapproved rows disagree on the scale")
        # Sentences that every approved row's guidance opens with belong to the grid. The rest stays on its row.
        notes = {s: re.split(r'(?<=[.!?])\s+', t['context']) if t['context'] else [] for s, t in approved.items()}
        common = []
        for parts in zip(*notes.values()):
            if len(set(parts)) > 1:
                break
            common.append(parts[0])
        out = {'id': grid['id'], 'stem': stems.pop(), 'rows': []}
        for row in rows:
            if row['slot'] in approved:
                rest = ' '.join(notes[row['slot']][len(common):])
                new = {'slot': row['slot'], 'label': approved[row['slot']]['grid']['row']}
                if rest:
                    new['help'] = rest
                row = new
            out['rows'].append(row)
        out['options'] = labels[0]
        if common:
            out['help'] = ' '.join(common)
        for flag in ('sameForAll', 'rowOptions'):
            if flag in grid:
                out[flag] = grid[flag]
        if per_row:
            out['rowOptions'] = True
        return out

    # Order ----------------------------------------------------------------------------------------------------------

    def order(self):
        ends = {'com-repair': 'NEW/repair-neighborhood', 'env-need': 'NEW/flood-town', 'own-size': 'NEW/home-buyers',
                'int-ally': 'NEW/ally-starts-war'}
        stated, known = self.manual['modules'], set(self.bank) | set(self.live.questions) | {
            s for p in self.pending for s in (p['slot'], p['slot'] + '/a', p['slot'] + '/b')}
        # Rows that only exist once the card for the whole grid is approved.
        known |= {s for split in self.manual['split'].values() for s in split['slots']}
        headings = {h['old']: h['new'] for h in self.packet['fixes']['headings']}
        modules, home = [], {}
        for module in self.live.modules:
            slots = stated.get(module['id'])
            if slots is None:
                slots = list(module['roots'])
                if module['id'] in ends:
                    slots.append(ends[module['id']])
            for slot in slots:
                if slot not in known:
                    self.fail(f"module {module['id']}: {slot} is not a question")
            slots = [s for s in slots if s in self.bank and not SHARED.get(s)]
            slots += [s for s, where in SHARED.items() if module['id'] in where]
            for slot in slots:
                if slot not in SHARED:
                    if slot in home:
                        self.fail(f"{slot} is in {home[slot]} and {module['id']}")
                    home[slot] = module['id']
            after = module['after'] + [a for a in self.manual['after'].get(module['id'], {}).get('add', [])
                                       if a not in module['after']]
            lead = self.manual['headings'].get(module['id'], module)['lead']
            lead = headings.pop(lead, lead)
            modules.append({**module, 'lead': lead, 'roots': slots, 'after': after})
        for old in headings:
            self.fail(f'No module is headed {old!r}')
        for new in self.manual.get('new_modules', []):
            home.update(dict.fromkeys(new['roots'], new['id']))
        for slot in self.roots:
            if slot not in home and slot not in SHARED:
                self.fail(f'{slot} is shown on its own but is in no module')
        for slot in home:
            if slot not in self.roots:
                self.fail(f'{slot} is a follow-up but is listed in module {home[slot]}')
        orders = []
        for order in self.live.orders:
            order = list(order)
            for module in modules:
                for needed in module['after']:
                    a, b = order.index(needed), order.index(module['id'])
                    if a > b:
                        order[a], order[b] = order[b], order[a]
            orders.append(order)
        self.modules, self.orders = self.with_new(modules, orders)

    def with_new(self, modules, orders):
        """Modules the released survey does not have. They are spread over the survey, a stretch apart, and both their sequence and
        their places change from one order to the next."""
        new = self.manual.get('new_modules', [])
        if not new:
            return modules, orders
        for module in new:
            for slot in module['roots']:
                if slot not in self.bank:
                    self.fail(f"new module {module['id']}: {slot} is not a question")
        spread, out = len(modules) // (len(new) + 1), []
        for n, order in enumerate(orders):
            turn = n % len(new)
            placed = list(order)
            # From the back, so that one insertion does not move the place of the next.
            for at, module in reversed(list(enumerate(new[turn:] + new[:turn], 1))):
                placed.insert(at * spread - spread // 3 + (n * 5 + at * 3) % (spread // 2), module['id'])
            out.append(placed)
        size = -(-(len(modules) + len(new)) // 7)
        known = {m['id']: m for m in [*modules, *new]}
        # `part` is the module's part in the first order, as in the released file.
        return [{**{k: known[i][k] for k in ('id', 'chapter', 'lead', 'weight')}, 'part': 1 + at // size, 'roots': known[i]['roots'],
                 'after': known[i]['after']} for at, i in enumerate(out[0])], out

    # Old answers ----------------------------------------------------------------------------------------------------

    def carry(self):
        """Where every old answer goes: the same meaning carries, anything else is asked again."""
        rules, live = self.manual['carry'], self.live
        ruled = self.manual['ask_again']['cards']
        for key in sorted(set(rules) & set(ruled)):
            self.fail(f"{key}: has a carry rule, but was ruled to be asked again: {ruled[key]}")
        step = {}
        for slot, q in live.questions.items():
            card = self.winner.get(slot, (None, None))
            card, status = card if slot not in self.manual['cut'] else (None, 'cut')
            own = {**{c: c for c in q['ids']}, 'skip': 'skip', 'unsure': 'unsure'}
            nothing = dict.fromkeys(own)
            if slot in self.cut:
                step[slot] = {'result': 'retired', 'codes': nothing}
                continue
            target = self.renamed.get(slot, slot)
            rule = rules.get(card['id']) if card else None
            if card and card['id'] in ruled:
                codes = nothing
            elif status != 'build' or card['carry'] in ('yes', 'n/a') or rule and rule.get('all'):
                codes = {c: to if to in self.bank[target]['ids'] or c in ('skip', 'unsure') else None for c, to in own.items()}
            elif rule:
                codes = {**nothing, **rule['codes']}
                if set(rule['codes']) - set(own) or set(rule['codes'].values()) - set(self.bank[target]['ids']):
                    self.fail(f"{card['id']}: its carry rule names an answer that does not exist")
            else:
                codes = nothing
            kept = [c for c, to in codes.items() if to]
            if slot in self.renamed and not kept:
                step[slot] = {'result': 'retired', 'codes': nothing, 'replaced_by': target}
                continue
            result = 'carry' if len(kept) == len(codes) else 'some' if kept else 'ask'
            step[slot] = {'result': result, 'codes': codes}
            if target != slot:
                step[slot]['to'] = target
            if rule and rule.get('single'):
                step[slot]['single'] = True
        for key in rules:
            if key not in {c['id'] for c, _ in self.winner.values()}:
                self.fail(f'manual.json has a carry rule for {key}, which settles nothing')
        for key in ruled:
            if key not in {c['id'] for c, _ in self.winner.values()}:
                self.fail(f'manual.json asks {key} again, which settles nothing')
        older = load('src/lib/d8/cases-2-carry.json')
        copied = load('src/lib/d8/cases-2-copy.json')
        cosmetic = set(older['fromOriginalWordingOnly'])
        asked = {
            'original': {s for s in copied if s not in cosmetic} | {'EC-02/Cases/1', 'EC-02/Cases/2'},
            'cases-1': set(older['fromCases1AskAgain']),
            'cases-2': set(),
        }
        self.sources = {}
        for source, again in asked.items():
            table = {}
            slots = live.questions if source == 'cases-2' else live.base
            for slot in slots:
                ids = live.questions[slot]['ids'] if source == 'cases-2' else live.base[slot]['ids']
                codes = [*ids, 'skip', 'unsure']
                if slot in live.retired:
                    table[slot] = {'result': 'retired', 'codes': dict.fromkeys(codes)}
                    continue
                to = step[slot]
                entry = {**to, 'codes': {c: to['codes'][c] for c in codes}}
                if slot in again and to['result'] in ('carry', 'some'):
                    # Already asked again on the way to cases-2, so this older answer cannot carry either.
                    entry = {'result': 'retired' if slot in self.renamed else 'ask', 'codes': dict.fromkeys(codes)}
                    if slot in self.renamed:
                        entry['replaced_by'] = self.renamed[slot]
                table[slot] = entry
            self.sources[source] = table
        self.choices_nobody_had()

    def choices_nobody_had(self):
        """An answer may not carry past a choice its giver never saw. A new box on a checklist stops the build: it would be
        stored as left unticked. A new or reworded choice beside a carried answer may split that answer, so it is listed
        until `carry_reviewed` in manual.json names exactly those choices."""
        seen, reviewed = {}, self.manual['carry_reviewed']['cards']
        for source, table in self.sources.items():
            for slot, entry in table.items():
                old = [c for c in entry['codes'] if c not in ('skip', 'unsure')]
                kept = {entry['codes'][c] for c in old} - {None}
                if not kept:
                    continue
                now = self.bank[entry.get('to', slot)]
                added = {c: now['options'][c] for c in now['ids'] if c not in kept and c not in old}
                if now['multi'] and added:
                    self.fail(f'{source} {slot}: a checklist answer carries past boxes it was never shown: {added}')
                split = {c: now['options'][c] for c in now['ids'] if c not in kept and
                         (c in old or not now['options'][c].startswith(CATCH_ALL))}
                if split:
                    seen.setdefault(self.trace[entry.get('to', slot)]['card'], {}).update(split)
        self.review = {card: split for card, split in sorted(seen.items()) if reviewed.get(card, {}).get('choices') != split}
        for card in sorted(set(reviewed) - set(seen)):
            self.fail(f'{card}: is recorded as reviewed, but has nothing to review')

    def short_carry(self):
        """The table the app loads. Any answer it does not mention carries as it is, if the new bank still accepts it:
        `ask` lists questions that are asked again whole, and `some` has an entry for each old answer."""
        out = {}
        for source, table in self.sources.items():
            some = {s: {k: v for k, v in e.items() if k != 'result'} for s, e in table.items() if e['result'] == 'some'}
            out[source] = {'ask': [s for s, e in table.items() if e['result'] == 'ask'], 'some': some}
            for slot, entry in table.items():
                same = all(code == to for code, to in entry['codes'].items())
                if entry['result'] == 'carry' and (not same or 'to' in entry) or entry['result'] == 'retired' and slot in self.bank:
                    self.fail(f'{source} {slot}: the short table cannot say what happens to it')
        return out

    def totals(self):
        """Counts by question and by answer. Skips and "not sure" are left out of the answer counts."""
        out = {}
        for source, table in self.sources.items():
            reached = {e.get('to', s) for s, e in table.items() if e['result'] != 'retired'}
            answers = Counter()
            for entry in table.values():
                for code, to in entry['codes'].items():
                    if code not in ('skip', 'unsure'):
                        answers['carries' if to else 'retired' if entry['result'] == 'retired' else 'asked again'] += 1
            out[source] = {'questions': dict(sorted(Counter(e['result'] for e in table.values()).items())),
                           'new_questions': len([s for s in self.bank if s not in reached]),
                           'answers': dict(sorted(answers.items()))}
        return out

    def removed(self):
        """Every answer code that no longer exists, with what the card says about it. Rules that read one must change."""
        cards = self.by_id
        self.gone = {}
        for slot, q in self.live.questions.items():
            now = self.bank.get(slot)
            codes = [c for c in q['ids'] if not now or c not in now['ids']]
            if not codes and not (now and now['multi'] != q['multi']):
                continue
            card = self.cut.get(slot) or self.trace.get(self.renamed.get(slot, slot), {}).get('card')
            entry = {'card': card, 'removed': codes}
            if slot in self.cut:
                entry['retired'] = True
            if slot in self.renamed:
                entry['replaced_by'] = self.renamed[slot]
            if now:
                entry['added'] = [c for c in now['ids'] if c not in q['ids']]
                if now['multi'] != q['multi']:
                    entry['control'] = 'checklist to single choice' if q['multi'] else 'single choice to checklist'
            # A later correction says nothing about removed codes. The card it corrects does.
            earlier = [c for c in self.packet['cards'] if cards[card]['part'] in WITH_CONDITION and c['slot'] == slot and c['codes']]
            entry['card_says'] = cards[card]['codes'] or (max(earlier, key=lambda c: c['part'])['codes'] if earlier else '')
            self.gone[slot] = entry

    # Files ----------------------------------------------------------------------------------------------------------

    def files(self):
        pending = [p for p in self.pending]
        return {
            'bank': {'edition': 'cases-3', 'release': not pending, 'pending': pending, 'questions': self.bank,
                     'children': self.children, 'roots': self.roots},
            'order': {'modules': self.modules, 'orders': self.orders},
            'cards': {'pairs': self.pairs, 'grids': self.grids},
            'carry': self.short_carry(),
            'carry_full': self.sources,
            'trace': {'packet': self.packet['source'], 'totals': self.totals(), 'cards': self.trace,
                      'renamed': self.renamed, 'retired': self.cut, 'new': sorted(
                          s for s in self.bank if s not in self.live.questions and s not in self.renamed.values()),
                      'second_cases_fixed': sorted('/'.join(key) for key in self.fixed),
                      'carry_to_review': self.review,
                      'unchanged_conditions_on_changed_questions': self.auto_gates},
            'removed': self.gone,
        }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--allow-pending', action='store_true')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--packet')
    parser.add_argument('--out')
    options = parser.parse_args()
    packet = read(options.packet) if options.packet else \
        json.loads((HERE / 'packet/packet.json').read_text(encoding='utf-8'))
    manual = json.loads((HERE / 'manual.json').read_text(encoding='utf-8'))
    try:
        built = Build(packet, manual, options.allow_pending)
    except Stop as stop:
        print(stop, file=sys.stderr)
        return stop.code
    files = built.files()
    paths = {k: Path(options.out) / p.name for k, p in OUT.items()} if options.out else OUT
    if options.check:
        stale = [str(p.relative_to(ROOT)) for k, p in paths.items() if not p.exists() or p.read_text(encoding='utf-8') != dump(files[k])]
        if stale:
            print('Out of date, run the build again: ' + ', '.join(stale), file=sys.stderr)
            return 1
    else:
        for key, path in paths.items():
            write(path, files[key])
        if options.packet and not options.out:
            save(packet)
    print(f"{len(built.bank)} questions, {len(built.pairs)} pairs, {len(built.grids)} grids, "
          f"{len(built.added)} added, {len(built.renamed)} replaced, {len(built.cut)} retired, {len(built.pending)} undecided")
    for card, split in built.review.items():
        print(f'REVIEW card {card}: an old answer carries beside choices it never had: {split}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
