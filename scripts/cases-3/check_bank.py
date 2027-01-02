"""Check the generated cases-3 files against the approved packet, without using the build script.

Usage: python3 scripts/cases-3/check_bank.py [--readers FILE] [--reading FILE]

--readers adds a list of hand-written scorer checks by question (slot -> {"hand": [[file, line, profiles, how]]}).
--reading writes words and reading grade per question to a CSV file. It is a report, not a test.
"""
import argparse
import csv
import itertools
import json
import random
import re
import sys

from common import AGREE, CATCH_ALL, HERE, OUT, ROOT, WITH_CONDITION, Live, load, on_screen, revision
from route import Survey

COUNT = re.compile(r'\b(\d+|two|three|four|five|six|seven|eight|nine|ten|hundreds? of) (more |short |quick )?(questions?|decisions|items|screens)\b', re.I)


class Check:
    def __init__(self, folder=None, packet=None):
        for key, path in OUT.items():
            setattr(self, key, json.loads((folder / path.name if folder else path).read_text(encoding='utf-8')))
        self.packet = packet or json.loads((HERE / 'packet/packet.json').read_text(encoding='utf-8'))
        self.manual = json.loads((HERE / 'manual.json').read_text(encoding='utf-8'))
        self.live, self.survey = Live(), Survey(self.bank, self.order, self.cards)
        self.questions = self.bank['questions']
        self.problems, self.facts = [], {}

    def need(self, ok, text):
        if not ok:
            self.problems.append(text)

    # The approved text ----------------------------------------------------------------------------------------------

    def approved(self):
        """Every approved card is on screen word for word, in each form it takes, or is accounted for."""
        by_id = {c['id']: c for c in self.packet['cards']}
        row_of = {r['slot']: (g, r) for g in self.cards['grids'] for r in g['rows']}
        pair_of = {s: (p, p['slots'].index(s)) for p in self.cards['pairs'] for s in p['slots']}
        undecided = {p['card'] for p in self.bank['pending']}
        counts = dict(built=0, scoring_only=0, overridden=0, cut=0, retired=0, undecided=0)
        for decision in self.packet['decisions']:
            card, status = by_id[decision['id']], decision['status']
            if status == 'pending':
                later = [s for s, t in self.trace['cards'].items() if by_id[t['card']]['part'] > card['part'] and
                         (s == card['slot'] or s.startswith(card['slot'] + '/'))] or self.trace['retired'].get(card['slot'])
                self.need(card['id'] in undecided or later, f"{card['id']}: undecided, but not listed")
                counts['undecided'] += card['id'] in undecided
                continue
            if status == 'retire':
                slots = self.manual['retires'].get(card['id'], {}).get('slots', [card['slot']])
                self.need(not any(s in self.questions for s in slots), f"{card['id']}: still in the bank")
                counts['retired'] += 1
                continue
            if status != 'build':
                continue
            if not card['proposed']:
                was = self.live.questions[card['slot']]
                now = self.questions.get(card['slot'], {})
                self.need(all((now.get(k) or None) == (was[k] or None) for k in ('stem', 'lead', 'help', 'options', 'ids')),
                          f"{card['id']}: scoring only, but the wording changed")
                counts['scoring_only'] += 1
                continue
            slots = [s for s, t in self.trace['cards'].items() if t['card'] == card['id']]
            if not slots:
                old = card['slot']
                new = self.trace['renamed'].get(old)
                other = (self.trace['cards'].get(new or old) or self.trace['cards'].get(old + '/a', {})).get('card') or self.trace['retired'].get(old)
                self.need(other and (by_id[other]['part'] > card['part'] or old in self.manual['cut']),
                          f"{card['id']}: approved, but not in the bank")
                counts['cut' if old in self.manual['cut'] else 'overridden'] += 1
                continue
            counts['built'] += 1
            if card['part'] in WITH_CONDITION:
                self.need(card['slot'] in slots and revision(card, self.questions[card['slot']].get('when')) == decision['rev'],
                          f"{card['id']}: not the text and the condition that were approved together")
            if card['id'] in self.manual['split']:
                self.whole_grid(card, slots, row_of)
                continue
            for slot in slots:
                text = self.text(card, slot, by_id)
                self.exact(card, slot, text, row_of.get(slot), pair_of.get(slot))
        self.facts['approved cards'] = counts
        self.need(self.facts.get('second cases fixed') == len(self.packet['fixes']['when_second']), 'a second-case fix is missing')
        leads = [m['lead'] for m in self.order['modules']]
        for heading in self.packet['fixes']['headings']:
            self.need(leads.count(heading['new']) == 1 and heading['old'] not in leads, f"heading {heading['new']}")

    def text(self, card, slot, by_id):
        """A card that corrects several questions must match each in the fields it changes, and the earlier card in all others."""
        entry = self.manual['revises'].get(card['id'])
        if not entry:
            return card['pair'] if slot.endswith('/b') else card['proposed']
        before, now = by_id[entry['rows'][slot]]['proposed'], card['proposed']
        self.need(set(entry['rows']) == {s for s, t in self.trace['cards'].items() if t['card'] == card['id']}, f"{card['id']}: questions it corrects")
        if slot == card['slot']:
            old, new = on_screen(before), on_screen(now)
            self.need({k for k in new if new[k] != old[k]} == set(entry['takes']), f"{card['id']}: fields it changes")
        return {k: now[k] if k in entry['takes'] else before[k] for k in before}

    def exact(self, card, slot, text, row, pair):
        q, where = self.questions[slot], f"{card['id']} {slot}"
        shown = [(c, q['options'][c]) for c in q['ids']]
        self.need((q['lead'] or '') == text['setup'], f'{where}: setup')
        self.need(q['stem'] == text['prompt'], f'{where}: prompt')
        self.need((q['help'] or '') == text['context'], f'{where}: context')
        self.need(shown == [(a['code'], a['label']) for a in text['answers']], f'{where}: answers')
        self.need(q['multi'] == text['control'].startswith('Select all'), f'{where}: one answer or several')
        self.need(bool(text['grid']) == bool(row), f'{where}: grid')
        if text['grid'] and row:
            grid, line = row
            self.need(grid['stem'] == text['grid']['stem'], f'{where}: grid heading')
            self.need(line['label'] == text['grid']['row'], f'{where}: grid row')
            self.need(' '.join(x for x in (grid.get('help'), line.get('help')) if x) == text['context'], f'{where}: grid context')
            if not grid.get('rowOptions'):
                self.need([(c, grid['options'][c]) for c in grid['options']] == shown, f'{where}: grid answers')
        if text['when_second'] or pair and 'prompts' in pair[0]:
            self.need(pair is not None, f'{where}: has no partner')
            second = dict(text['when_second'] or {'setup': None, 'prompt': text['prompt']})
            half = 'second' if slot.endswith('/b') else 'first'
            for fix in self.packet['fixes']['when_second']:
                if fix['card'] == card['id'] and fix.get('half', 'first').startswith(half):
                    second['setup'] = fix['setup']
                    self.facts['second cases fixed'] = self.facts.get('second cases fixed', 0) + 1
            if pair:
                self.need((pair[0]['switches'][1 - pair[1]], pair[0]['prompts'][1 - pair[1]]) ==
                          (second['setup'], second['prompt']), f'{where}: second case')

    def whole_grid(self, card, slots, row_of):
        text, rows = card['proposed'], card['proposed']['grid']['row'].split('\n')
        grid = row_of[slots[0]][0]
        self.need(grid['stem'] == text['prompt'] and grid.get('help', '') == text['context'], f"{card['id']}: heading")
        self.need([r['label'] for r in grid['rows']] == rows, f"{card['id']}: rows")
        self.need(list(grid['options'].items()) == [(a['code'], a['label']) for a in text['answers']], f"{card['id']}: answers")

    def unchanged(self):
        for slot, q in self.questions.items():
            if slot in self.trace['cards']:
                continue
            was = self.live.questions[slot]
            for key in ('stem', 'lead', 'help', 'options', 'ids', 'multi', 'exclusive'):
                self.need((q[key] or None) == (was[key] or None), f'{slot}: {key} differs from cases-2 without a card')

    # The shape of the survey ----------------------------------------------------------------------------------------

    def shape(self):
        q, children = self.questions, self.bank['children']
        opened = {c for slots in children.values() for c in slots}
        for slot, item in q.items():
            self.need(slot == item['slot'] and item['stem'], f'{slot}: incomplete')
            self.need(len(item['ids']) == len(set(item['ids'])) > 1, f'{slot}: answer codes repeat')
            self.need(item['ids'] == list(item['options']) or sorted(item['ids']) == sorted(item['options']), f'{slot}: codes and labels differ')
            self.need(len(set(item['options'].values())) == len(item['options']), f'{slot}: two answers read the same')
            self.need(set(item['exclusive']) <= set(item['ids']) and (item['multi'] or not item['exclusive']), f'{slot}: exclusive answers')
            self.need(all(item['multi'] and len(two) == 2 and set(two) <= set(item['ids']) for two in item.get('apart', [])), f'{slot}: answers kept apart')
            for test in itertools.chain(*(item.get('when') or [])):
                codes = [c for c in test['values'] if c != '$unless']
                self.need(codes and test['id'] in q and set(codes) <= set(q[test['id']]['ids']), f'{slot}: condition on a missing answer')
        self.need(set(children) <= set(q) and opened <= set(q), 'a follow-up or its opener is missing')
        self.need(set(self.bank['roots']) == set(q) - opened, 'roots and follow-ups overlap')
        home = {}
        for module in self.order['modules']:
            for slot in module['roots']:
                home.setdefault(slot, []).append(module['id'])
        self.need(set(home) == set(self.bank['roots']), 'modules and roots differ')
        self.facts['in two modules'] = sorted(s for s, m in home.items() if len(m) > 1)
        self.need(self.facts['in two modules'] == ['EC-16/D07g/endpoint', 'EC-16/D07g/transition'], 'a question is in two modules')
        ids = [m['id'] for m in self.order['modules']]
        orders, chapter = self.order['orders'], {m['id']: m['chapter'] for m in self.order['modules']}
        self.need(len(orders) == 128 == len({tuple(o) for o in orders}), 'orders')
        for n, order in enumerate(orders):
            self.need(sorted(order) == sorted(ids), f'order {n}: modules')
            last = {}
            for at, module in enumerate(order):
                self.need(at - last.get(chapter[module], -99) > 4, f'order {n}: {chapter[module]} comes back too soon')
                last[chapter[module]] = at
            for module in self.order['modules']:
                for needed in module['after']:
                    self.need(order.index(needed) < order.index(module['id']), f"order {n}: {module['id']} before {needed}")

    def groups(self):
        q = self.questions
        for pair in self.cards['pairs']:
            self.need(len(pair['slots']) == 2 and all(s in q for s in pair['slots']), f"pair {pair['id']}: half is missing")
            self.need(len(pair['switches']) == 2 and all(pair['switches']), f"pair {pair['id']}: second wording")
            self.need('prompts' not in pair or len(pair['prompts']) == 2 and all(pair['prompts']), f"pair {pair['id']}: prompts")
            self.need(pair['rule'] is None or pair['rule'] in q, f"pair {pair['id']}: rule")
        halves = [s for p in self.cards['pairs'] for s in p['slots']]
        self.need(len(halves) == len(set(halves)), 'a question is in two pairs')
        cards = {c['id']: c for c in self.packet['cards']}
        couples = [p['slots'] for p in self.manual['pairs']] + [p['slots'] for p in self.live.pairs]
        couples += [[s, s[:-1] + 'b'] for s, t in self.trace['cards'].items() if cards[t['card']].get('pair') and s.endswith('/a')]
        for couple in couples:
            here = [s for s in couple if s in q]
            self.need(not here or couple in [p['slots'] for p in self.cards['pairs']], f'{couple}: is not on one card')
        rows = [r['slot'] for g in self.cards['grids'] for r in g['rows']]
        self.need(len(rows) == len(set(rows)) and set(rows) <= set(q), 'grid rows')
        self.need(not set(rows) & set(halves), 'a question is in a pair and a grid')
        for grid in self.cards['grids']:
            for row in grid['rows']:
                item = q[row['slot']]
                self.need(set(item['ids']) == set(grid['options']), f"grid {grid['id']}: {row['slot']} has another scale")
            self.need(len({q[r['slot']]['multi'] for r in grid['rows']}) == 1, f"grid {grid['id']}: mixed controls")

    def paths(self, runs):
        """Random full surveys in every order: each question once, openers first, cards whole, every follow-up seen."""
        rng, seen, whole, split = random.Random(3), {}, set(), set()
        for n in range(runs):
            path = self.survey.route({}, n % 128, lambda slot, choices, used: self.pick(rng, slot, choices))
            self.need(not path['remaining'] and len(path['active']) == len(set(path['active'])), f'run {n}: incomplete')
            screens = self.survey.screens(path)
            self.need(sorted(s for c in screens for s in c['slots']) == sorted(path['active']), f'run {n}: a question is on no screen, or two')
            for pair in self.cards['pairs']:
                shown = [s for s in pair['slots'] if s in path['active']]
                if shown:
                    together = any(c['kind'] == 'pair' and set(pair['slots']) <= set(c['slots']) for c in screens)
                    (whole if together else split).add(pair['id'])
            for slot in path['active']:
                seen[slot] = seen.get(slot, 0) + 1
        self.need(not split, f'pairs shown in halves: {sorted(split)}')
        # Rare follow-ups are opened on purpose, in every order.
        for slot in self.questions:
            if seen.get(slot, 0) == runs:
                continue
            forced = self.force(slot)
            if forced is None:
                self.problems.append(f'{slot}: no answers can open it')
                continue
            for index in range(128):
                path = self.survey.route(forced, index)
                self.need(slot in path['active'], f'{slot}: not shown in order {index}')
        self.facts['shown to everyone'] = sum(v == runs for v in seen.values())

    def pick(self, rng, slot, choices):
        q = self.questions[slot]
        if not q['multi']:
            return rng.choice(choices)
        alone = [c for c in choices if c in q['exclusive']]
        free = [c for c in choices if c not in alone]
        if alone and (not free or rng.random() < .2):
            return [rng.choice(alone)]
        picked = rng.sample(free, rng.randint(1, len(free)))
        for one, other in q.get('apart', []):
            if one in picked and other in picked:
                picked.remove(other)
        return picked

    def force(self, slot, held=None):
        """Answers that open a question, found by working back through its conditions."""
        held, q = dict(held or {}), self.questions[slot]
        for group in q.get('when') or [[]]:
            trial = self.satisfy(group, held)
            if trial is None:
                continue
            parents = [p for p, c in self.bank['children'].items() if slot in c]
            for parent in [None] if slot in self.bank['roots'] else parents:
                if parent is None:
                    return trial
                # A follow-up is visited from its opener, so the opener has to be open and answered.
                opened = self.force(parent, trial)
                if opened is not None and (q.get('when') is None or self.survey.opens(slot, opened) or self.soft(slot, opened)):
                    opened.setdefault(parent, 'skip')
                    for source in q.get('endorsedFrom', {}).values():
                        opened.setdefault(source, 'a')
                    return opened
        return None

    def soft(self, slot, answers):
        return any(all(t['values'][0] == '$unless' or self.survey.meets(t, answers) for t in g) for g in self.questions[slot]['when'])

    def satisfy(self, group, held):
        held = dict(held)
        for test in group:
            codes, item = test['values'], self.questions[test['id']]
            if codes[0] == '$unless':
                options = [c for c in item['ids'] if c not in codes[1:]]
            else:
                options = codes
            if test['id'] in held:
                if not self.survey.meets(test, held):
                    return None
                continue
            held[test['id']] = [options[0]] if item['multi'] else options[0]
            opened = self.force(test['id'], held)
            if opened is None:
                return None
            held = opened
        return held

    # Readers, old answers and copy ----------------------------------------------------------------------------------

    def readers(self, extra):
        """Every answer code that a rule, band or prompt reads still exists, or is on the list of removed codes."""
        found = []

        def read(kind, name, slot, codes):
            now = set(self.questions.get(slot, {}).get('ids', []))
            lost = [c for c in codes if c not in now]
            if lost:
                found.append((kind, name, slot, lost))

        # In the catalog a condition is [slot, [answer codes]], nested in lists of alternatives.
        def conditions(value):
            if isinstance(value, list) and len(value) == 2 and isinstance(value[0], str) and isinstance(value[1], list):
                yield value
            elif isinstance(value, list):
                for child in value:
                    yield from conditions(child)

        for rules in load('src/lib/d8/catalog.json')['rules'].values():
            for name, rule in rules.items():
                for side in ('support', 'oppose'):
                    for slot, codes in conditions(rule.get(side) or []):
                        self.facts['rule conditions read'] = self.facts.get('rule conditions read', 0) + 1
                        read('rule', name, slot, codes)
        source = (ROOT / 'src/app/d8/application-prompts.ts').read_text(encoding='utf-8')
        named = {'agree': ['a', 'sa'], 'disagree': ['d', 'sd']}
        for side in 'lr':
            for slot, codes in re.findall(rf"\b{side}:'([^']+)', {side}c:(\[[^\]]*\]|\w+)", source):
                self.facts['prompt conditions read'] = self.facts.get('prompt conditions read', 0) + 1
                read('prompt', 'application-prompts.ts', slot, named.get(codes) or re.findall(r"'([^']+)'", codes))
        readings = load('src/app/d8/genome-readings.json')
        for name, band in readings['bands'].items():
            read('band', name, band['slot'], list(band.get('map') or band.get('codes') or []))
        for prompt in readings['prompts']:
            read('prompt', prompt['id'], prompt['l'], prompt['lc'])
            read('prompt', prompt['id'], prompt['r'], prompt['rc'])
        for case in readings['cases']:
            for side, slot in enumerate((case['p'], case['c'])):
                read('prompt', case['id'], slot, [flag[side] for flag in case['flags']])
        for slot, item in (extra or {}).items():
            for profile, claim, role, quality, side, codes, size in item.get('rules', []):
                read('rule', claim, slot, codes)
            if item.get('hand') and slot in self.live.questions:
                lost = [c for c in self.live.questions[slot]['ids'] if c not in self.questions.get(slot, {}).get('ids', [])]
                for file, line, *_ in item['hand']:
                    if lost:
                        found.append(('check', f'{file}:{line}', slot, lost))
        report = {}
        for kind, name, slot, lost in found:
            if slot not in self.live.questions:
                continue  # Retired before this edition.
            listed = self.removed.get(slot, {}).get('removed', [])
            for code in lost:
                if code in self.live.questions[slot]['ids']:
                    self.need(code in listed, f'{kind} {name} reads {slot}={code}, which is gone and not on the list')
            report.setdefault(slot, {}).setdefault(kind, set()).add(name)
        self.facts['questions whose removed answers are still read'] = len(report)
        return {slot: {k: sorted(v) for k, v in kinds.items()} for slot, kinds in sorted(report.items())}

    def old_answers(self):
        for source, short in self.carry.items():
            full = self.carry_full[source]
            self.need(set(short['ask']) == {s for s, e in full.items() if e['result'] == 'ask'} and
                      {s: e['codes'] for s, e in short['some'].items()} == {s: e['codes'] for s, e in full.items() if e['result'] == 'some'},
                      f'{source}: the two tables of old answers differ')
        for source, table in self.carry_full.items():
            bank = self.live.questions if source == 'cases-2' else self.live.base
            self.need(set(table) == set(bank), f'{source}: some old questions are missing')
            for slot, entry in table.items():
                ids = self.live.questions[slot]['ids'] if source == 'cases-2' else bank[slot]['ids']
                self.need(set(entry['codes']) == set(ids) | {'skip', 'unsure'}, f'{source} {slot}: some old answers are missing')
                kept = {c: to for c, to in entry['codes'].items() if to}
                target = self.questions.get(entry.get('to', slot))
                self.need(bool(kept) == (entry['result'] in ('carry', 'some')), f'{source} {slot}: result and codes disagree')
                self.need(not kept or target and all(to in target['ids'] or c == to in ('skip', 'unsure') for c, to in kept.items()),
                          f'{source} {slot}: carries to an answer that does not exist')
                card = self.trace['cards'].get(entry.get('to', slot))
                for code, to in kept.items():
                    same = code == to or card and card['card'] in self.manual['carry']
                    self.need(same, f'{source} {slot}={code}: turned into {to} without a card that says so')

    def unseen(self):
        """Nobody's answer carries past a choice they were never shown, unless the choice was looked at and recorded."""
        ruled, reviewed = self.manual['ask_again']['cards'], self.manual['carry_reviewed']['cards']
        for source, table in self.carry_full.items():
            for slot, entry in table.items():
                kept = {to for code, to in entry['codes'].items() if to and code not in ('skip', 'unsure')}
                name = entry.get('to') or entry.get('replaced_by') or slot
                card = self.trace['cards'].get(name, {}).get('card')
                if card in ruled:
                    self.need(not any(entry['codes'].values()), f'{source} {slot}: card {card} was ruled to be asked again')
                if not kept:
                    continue
                q = self.questions[name]
                for code in set(q['ids']) - kept:
                    label, shown = q['options'][code], code in entry['codes']
                    if q['multi']:
                        self.need(shown, f'{source} {slot}: carries past a box nobody was shown: {label}')
                    if shown or not label.startswith(CATCH_ALL):
                        self.need(reviewed.get(card, {}).get('choices', {}).get(code) == label,
                                  f'{source} {slot}: card {card} needs a review: an old answer carries beside {label!r}')

    def copy(self):
        text = [(s, t) for s, q in self.questions.items() for t in (q['lead'], q['stem'], q['help'], *q['options'].values())]
        text += [(m['id'], m['lead']) for m in self.order['modules']] + [(g['id'], g['stem']) for g in self.cards['grids']]
        for where, value in text:
            self.need(not value or not COUNT.search(value), f'{where}: counts questions: {value}')

    def reading(self):
        out = []
        for slot, q in self.questions.items():
            words = ' '.join(x for x in (q['lead'], q['stem'], q['help']) if x).replace('**', '')
            answers = ' '.join(q['options'].values()) if tuple(q['ids']) != AGREE else ''
            out.append({'slot': slot, 'card': self.trace['cards'].get(slot, {}).get('card', ''),
                        'words': count(words) + count(answers), 'question_words': count(words),
                        'sentences': sentences(words), 'grade': grade(words)})
        return out

    def run(self, extra=None, runs=256):
        self.approved()
        self.unchanged()
        self.shape()
        self.groups()
        if runs:
            self.paths(runs)
        self.impact = self.readers(extra)
        self.old_answers()
        self.unseen()
        self.copy()
        return self


def count(text):
    return len(re.findall(r"[A-Za-z0-9$%’'.,-]*[A-Za-z0-9][A-Za-z0-9%’'-]*", text))


def sentences(text):
    return max(1, len(re.findall(r'[.!?:](?=\s|$)', text)))


def syllables(word):
    word = re.sub(r'[^a-z]', '', word.lower())
    groups = len(re.findall(r'[aeiouy]+', word))
    return max(1, groups - (word.endswith('e') and not word.endswith('le') and groups > 1))


def grade(text):
    """Flesch-Kincaid grade level, with a rough syllable count."""
    words = re.findall(r"[A-Za-z’']+", text)
    if not words:
        return 0
    return round(.39 * len(words) / sentences(text) + 11.8 * sum(map(syllables, words)) / len(words) - 15.59, 1)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--readers')
    parser.add_argument('--reading')
    parser.add_argument('--impact')
    options = parser.parse_args()
    extra = json.load(open(options.readers, encoding='utf-8')) if options.readers else None
    check = Check().run(extra)
    rows = check.reading()
    if options.reading:
        with open(options.reading, 'w', newline='', encoding='utf-8') as file:
            writer = csv.DictWriter(file, rows[0])
            writer.writeheader()
            writer.writerows(rows)
    if options.impact:
        with open(options.impact, 'w', encoding='utf-8') as file:
            json.dump(check.impact, file, indent=1, ensure_ascii=False)
    grades, words = sorted(r['grade'] for r in rows), sorted(r['words'] for r in rows)
    print(json.dumps(check.facts, indent=1))
    print(f'Reading grade: median {grades[len(grades) // 2]}, mean {sum(grades) / len(grades):.1f}, above 12: {sum(g > 12 for g in grades)}. '
          f'Words on screen: median {words[len(words) // 2]}, longest {words[-1]}.')
    for problem in check.problems:
        print('PROBLEM', problem)
    print('FAILED' if check.problems else 'OK')
    return bool(check.problems)


if __name__ == '__main__':
    sys.exit(main())
