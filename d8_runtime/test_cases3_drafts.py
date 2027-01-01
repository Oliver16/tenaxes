"""scripts/cases-3/apply_drafts.py: approved admin drafts reach the sources of cases-3, and nothing else ever changes.

Each test works in a copy of the files the script needs."""
import copy
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts/cases-3'))

import apply_drafts as tool  # noqa: E402

BANK, CARDS = tool.read('d8_runtime/cases-3-bank.json')['questions'], tool.read('src/app/d8/cases-3-cards.json')
PROFILES, SHARED = tool.read('scripts/cases-3/profiles.json'), tool.read('scripts/cases-3/beliefs.json')


def draft(item, profile=None, **change):
    base = tool.belief_value(PROFILES[profile]['beliefs'][item], SHARED) if profile else tool.question_value(item, BANK, CARDS)
    return {'id': item, 'edition': 'cases-3', 'kind': 'belief' if profile else 'question', 'item': item, 'profile': profile, 'status': 'approved', 'note': 'A test',
            'base': base, 'value': {**copy.deepcopy(base), **change}, 'old_answers': None if profile else 'keep'}


class Drafts(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        skip = shutil.ignore_patterns('__pycache__', 'node_modules')
        for part in ('scripts/cases-3', 'd8_runtime', 'src', 'api'):
            shutil.copytree(ROOT / part, self.root / part, ignore=skip)
        for part in ('tsconfig.json', 'package.json'):
            shutil.copy(ROOT / part, self.root / part)
        os.symlink((ROOT / 'node_modules').resolve(), self.root / 'node_modules')
        # The tool edits only an unreleased edition. These tests are about how it edits, so the copy is put back to
        # unreleased when the repository has released cases-3. One test below releases it and expects a refusal.
        registry = self.root / 'src/lib/d8/editions.ts'
        text = registry.read_text(encoding='utf-8')
        opened = re.sub(r'(const cases3: Edition = \{.*?\breleased: )\w+', r'\1false', text, count=1, flags=re.S)
        self.assertRegex(opened, r'const cases3: Edition = \{[^}]*\breleased: false')
        registry.write_text(opened, encoding='utf-8')
        self.before = self.files()

    def files(self):
        return {str(p.relative_to(self.root)): p.read_bytes() for p in self.root.rglob('*') if p.is_file() and '__pycache__' not in p.parts and 'node_modules' not in p.parts}

    def changed(self):
        now = self.files()
        return {p for p in set(now) | set(self.before) if now.get(p) != self.before.get(p)}

    def run_tool(self, drafts, *options, **export):
        with tempfile.NamedTemporaryFile('w', suffix='.json') as file:
            json.dump({'format': 'polyaxis-drafts/1', 'drafts': drafts, **export}, file)
            file.flush()
            return subprocess.run([sys.executable, str(self.root / 'scripts/cases-3/apply_drafts.py'), file.name, *options], capture_output=True, text=True)

    def read(self, path):
        return json.loads((self.root / path).read_text(encoding='utf-8'))

    def refused(self, drafts, says, **export):
        done = self.run_tool(drafts, **export)
        self.assertEqual(done.returncode, 1, done.stdout)
        self.assertIn('Nothing was changed', done.stderr)
        self.assertIn(says, done.stderr)
        self.assertEqual(self.changed(), set())

    def test_it_refuses_and_leaves_every_file_alone(self):
        good = draft('S5a.a/Common/1', prompt='Who may run?')
        self.refused([{**good, 'edition': 'cases-2'}], 'only cases-3 can change')
        self.refused([{**good, 'status': 'draft'}], 'not approved')
        self.refused([good], 'not a file of approved drafts', format='something')
        self.refused([], 'not a file of approved drafts')
        stale = copy.deepcopy(good)
        stale['base']['prompt'] = 'An earlier wording'
        self.refused([stale], 'has changed since')
        self.refused([good, {**draft('ABS.1', 'AUTH.ABS', claim='A monarch should lead.'), 'base': {}}], 'has changed since')
        self.refused([draft('EC-01/Common/1', prompt='x')], 'holds a whole grid')
        # A rule that the survey cannot answer, and a belief that no longer has a second question behind it, stop the build.
        self.refused([draft('ABS.1', 'AUTH.ABS', support=['S5b.b/Common/1 = emperor'])], 'not one of its answers')
        gone = draft('S5a.a/Common/1')
        gone['value']['answers'] = [a for a in gone['value']['answers'] if a['code'] != 'open']
        self.refused([gone], 'stopped')
        one, other = (draft(b, p, claim=f'Sentence {n}.') for n, (p, b) in enumerate([(p, b) for p, x in PROFILES.items() for b, v in x['beliefs'].items() if v.get('shared') == 'monarch'][:2]))
        self.refused([one, other], 'to something else')

    def test_it_refuses_everything_once_the_edition_is_released(self):
        registry = self.root / 'src/lib/d8/editions.ts'
        text = registry.read_text(encoding='utf-8')
        closed = re.sub(r'(const cases3: Edition = \{.*?\breleased: )\w+', r'\1true', text, count=1, flags=re.S)
        self.assertNotEqual(closed, text)
        registry.write_text(closed, encoding='utf-8')
        self.before = self.files()
        self.refused([draft('S5a.a/Common/1', prompt='Who may run?')], 'is released')

    def test_wording_reaches_the_bank_through_the_packet(self):
        plain = draft('S5a.a/Common/1', prompt='Who may run against the party in power?')
        uncarded = next(s for s in BANK if s not in tool.read('scripts/cases-3/record/trace.json')['cards'] and not tool.question_value(s, BANK, CARDS)['second'])
        fresh = {**draft(uncarded, help='One more sentence of help.'), 'old_answers': 'ask_again'}
        done = self.run_tool([plain, fresh], '--check')
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual(self.changed(), set(), '--check puts everything back')
        done = self.run_tool([plain, fresh])
        self.assertEqual(done.returncode, 0, done.stderr)
        bank = self.read('d8_runtime/cases-3-bank.json')['questions']
        self.assertEqual({s for s in BANK if bank[s] != BANK[s]}, {'S5a.a/Common/1', uncarded})
        self.assertEqual(bank['S5a.a/Common/1']['stem'], plain['value']['prompt'])
        self.assertEqual(bank[uncarded]['help'], 'One more sentence of help.')
        self.assertIn(uncarded, self.read('src/lib/d8/cases-3-carry.json')['cases-2']['ask'])
        mine = ('scripts/cases-3/', 'd8_runtime/cases-3-bank.json', 'd8_runtime/_cases3/tables.json', 'src/lib/d8/cases-3-', 'src/app/d8/cases-3-cards.json')
        self.assertEqual([p for p in self.changed() if not p.startswith(mine)], [])
        again = self.run_tool([plain])
        self.assertIn('has changed since', again.stderr)
        # A refresh from the review folder would drop these edits, so it stops.
        code = "import sys; sys.path.insert(0, 'scripts/cases-3'); import sync_packet; sync_packet.keep_admin_edits({'cards': []})"
        lost = subprocess.run([sys.executable, '-c', code], capture_output=True, text=True, cwd=self.root)
        self.assertIn('S5a.a/Common/1', lost.stderr)
        self.assertEqual(lost.returncode, 1)

    def test_an_edit_to_a_decided_card_becomes_its_new_revision(self):
        packet = tool.read('scripts/cases-3/packet/packet.json')
        rev = lambda p: {d['id']: d['rev'] for d in p['decisions']}
        # QD-13 was decided together with its condition. QD-04 corrects the answers of two questions whose other text is on older cards.
        gated, first, other = 'EC-24/D07b/main-route', 'S5b.d.policy/Common/1', 'S5b.d.appointments/Common/1'
        self.assertTrue(BANK[gated].get('when'))
        answers = copy.deepcopy(BANK[first]['ids'])
        labels = [{'code': c, 'label': BANK[first]['options'][c] + ('.' if c == answers[0] else '')} for c in answers]
        self.refused([draft(first, answers=labels)], other)
        done = self.run_tool([draft(gated, help='One more sentence of help.'), draft(first, answers=labels, help='Help for one.'), draft(other, answers=labels)])
        self.assertEqual(done.returncode, 0, done.stderr)
        now, bank = self.read('scripts/cases-3/packet/packet.json'), self.read('d8_runtime/cases-3-bank.json')['questions']
        self.assertEqual({k for k, v in rev(now).items() if rev(packet)[k] != v}, {'QD-13', 'QD-04', '629'})
        self.assertEqual(bank[gated]['when'], BANK[gated]['when'])
        self.assertEqual([bank[s]['help'] for s in (gated, first, other)], ['One more sentence of help.', 'Help for one.', BANK[other]['help']])
        self.assertEqual({s for s in BANK if bank[s] != BANK[s]}, {gated, first, other})

    def test_it_never_settles_a_card_that_nobody_decided(self):
        path = self.root / 'scripts/cases-3/packet/packet.json'
        packet = json.loads(path.read_text(encoding='utf-8'))
        next(c for c in packet['cards'] if c['id'] == 'QD-13')['proposed']['context'] = 'Changed by nobody.'
        path.write_text(tool.dump(packet), encoding='utf-8')
        self.before = self.files()
        self.refused([draft('EC-24/D07b/main-route', prompt='A new question?')], 'not the revision that was decided')
        self.refused([draft('S5a.a/Common/1', prompt='Who may run?')], 'not the revision that was decided')

    def test_a_belief_changes_for_every_profile_that_shares_it_or_for_one(self):
        holders = [(p, b) for p, x in PROFILES.items() for b, v in x['beliefs'].items() if v.get('shared') == 'monarch']
        (p, b), (q, c) = holders[:2]
        done = self.run_tool([draft(b, p, claim='A country needs a monarch.')])
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn(PROFILES[q]['name'], done.stdout)
        rules = self.read('src/lib/d8/cases-3-catalog.json')['rules']
        self.assertEqual({rules[x][y]['claim'] for x, y in holders}, {'A country needs a monarch.'})
        self.assertNotIn('d8_runtime/_cases3/tables.json', self.changed(), 'a sentence alone moves no score')

    def test_a_rule_can_start_to_read_a_question(self):
        listed = lambda read: [s for g in read('scripts/cases-3/unscored.json').values() if isinstance(g, dict) for s in g['slots']]
        slot = next(s for s in listed(tool.read) if not s.startswith('NEW/'))
        p, b = next((p, b) for p, x in PROFILES.items() for b, v in x['beliefs'].items() if v['role'] == 'common' and 'shared' not in v)
        was = PROFILES[p]['beliefs'][b]
        done = self.run_tool([draft(b, p, support=was['support'] + [f'{slot} = {BANK[slot]["ids"][0]}'])])
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertNotIn(slot, listed(self.read))
        self.assertIn(slot, json.dumps(self.read('d8_runtime/_cases3/tables.json')['profiles'][p]))
        # Its own copy of a shared belief takes the place of the pointer.
        p, b = next((p, b) for p, x in PROFILES.items() for b, v in x['beliefs'].items() if v.get('shared') == 'monarch')
        own = {**PROFILES, p: {**PROFILES[p], 'beliefs': copy.deepcopy(PROFILES[p]['beliefs'])}}
        places = tool.belief_places(draft(b, p, shared=None, claim='Its own sentence.'), own, copy.deepcopy(SHARED))
        self.assertEqual(len(places), 3)
        self.assertNotIn('shared', own[p]['beliefs'][b])


if __name__ == '__main__':
    unittest.main()
