"""The cases-3 question bank: built from the approved packet, complete, and refused for release while cards are undecided."""
import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOOLS = ROOT / 'scripts/cases-3'
sys.path.insert(0, str(TOOLS))

import build  # noqa: E402
from burden import Update, people  # noqa: E402
from check_bank import Check  # noqa: E402
from common import OUT, dump, write  # noqa: E402
from route import Survey, released  # noqa: E402

PACKET = json.loads((TOOLS / 'packet/packet.json').read_text(encoding='utf-8'))
MANUAL = json.loads((TOOLS / 'manual.json').read_text(encoding='utf-8'))


class Cases3Bank(unittest.TestCase):
    def check(self, packet, pending):
        built = build.Build(copy.deepcopy(packet), copy.deepcopy(MANUAL), pending)
        with tempfile.TemporaryDirectory() as folder:
            for key, value in built.files().items():
                write(Path(folder) / OUT[key].name, value)
            return built, Check(Path(folder), packet).run()

    def test_the_files_are_what_the_script_builds(self):
        open_cards = json.loads(OUT['bank'].read_text(encoding='utf-8'))['pending']
        command = [sys.executable, str(TOOLS / 'build.py'), '--check'] + (['--allow-pending'] if open_cards else [])
        run = subprocess.run(command, capture_output=True, text=True)
        self.assertEqual(run.returncode, 0, run.stderr)

    def test_the_checks_pass(self):
        self.assertEqual(Check().run().problems, [])

    def test_a_release_is_refused_while_a_card_is_undecided(self):
        packet = copy.deepcopy(PACKET)
        for decision in packet['decisions']:
            if decision['id'] == '124':
                decision['status'] = 'pending'
        with self.assertRaises(build.Stop) as stop:
            build.Build(packet, copy.deepcopy(MANUAL), False)
        self.assertEqual(stop.exception.code, 2)
        self.assertIn('EC-18/Common/1', str(stop.exception))

    def test_part_6_replaces_earlier_cards(self):
        built, check = self.check(PACKET, False)
        self.assertEqual(check.problems, [])
        files = built.files()
        self.assertTrue(files['bank']['release'])
        self.assertNotIn('EC-01/Common/1/Preference', files['bank']['questions'])
        self.assertIn('no_party', files['bank']['questions']['NEW/districts-pair/b']['ids'])

    def test_each_kind_of_owner_keeps_its_question(self):
        grid = next(g for g in json.loads(OUT['cards'].read_text(encoding='utf-8'))['grids'] if g['id'] == 'owners-ideal')
        subject = {'EC-01/Common/1': "don't work there", 'EC-01/Common/2': 'run them', 'EC-01/Common/3': 'workers',
                   'EC-01/Common/4': 'government', 'EC-01/Common/5': 'community trust',
                   'NEW/owners-customers': 'customers', 'NEW/owners-common': 'in common'}
        self.assertEqual({r['slot'] for r in grid['rows']}, set(subject))
        for row in grid['rows']:
            self.assertIn(subject[row['slot']], row['label'])

    def test_changed_text_is_never_built(self):
        packet = copy.deepcopy(PACKET)
        card = next(c for c in packet['cards'] if c['id'] == '124')
        card['proposed']['answers'][0]['label'] += '.'
        with self.assertRaisesRegex(build.Stop, '124: the text is not the revision'):
            build.Build(packet, copy.deepcopy(MANUAL), True)

    def test_a_correction_changes_only_what_its_card_shows(self):
        def stops(words, change, packet=PACKET):
            manual = copy.deepcopy(MANUAL)
            change(manual)
            with self.assertRaisesRegex(build.Stop, words):
                build.Build(copy.deepcopy(packet), manual, True)
        # The owner approved these cards with the condition on them, so the build is held to both.
        decided = 'the text and the condition of {} are not the revision'
        stops('QD-07: ' + decided.format('S6.b/Explore/1'), lambda m: m['gates']['S6.b/Explore/1']['when'][0][0]['values'].append('n'))
        stops('QD-06: ' + decided.format('EN-10/Explore/1'), lambda m: m['gates'].pop('EN-10/Explore/1'))
        packet = copy.deepcopy(PACKET)
        next(c for c in packet['cards'] if c['id'] == 'QD-11')['proposed']['context'] += ' '
        stops('QD-11: ' + decided.format('NEW/guaranteed-services'), lambda m: None, packet)
        stops('QD-01: changes more of PH-04/Common/1', lambda m: m['revises']['QD-01'].update(takes=[]))
        # Two cards correct a whole grid, and its other row keeps its own question.
        q = json.loads(OUT['bank'].read_text(encoding='utf-8'))['questions']
        now, later, jobs, policy = (q[s] for s in ('PH-04/Common/1', 'PH-04/Common/2', 'S5b.d.appointments/Common/1', 'S5b.d.policy/Common/1'))
        self.assertEqual(now['help'], later['help'])
        self.assertTrue(later['stem'].endswith('In the long run'))
        self.assertEqual(jobs['options'], policy['options'])
        self.assertIn('voters', jobs['ids'])
        self.assertIn('treasury', jobs['help'])

    def test_a_condition_on_a_missing_answer_stops_the_build(self):
        manual = copy.deepcopy(MANUAL)
        del manual['gates']['S1.c/Clarify/1']
        with self.assertRaisesRegex(build.Stop, 'S1.c/Clarify/1: its condition reads'):
            build.Build(copy.deepcopy(PACKET), manual, True)

    def test_an_answer_never_carries_past_a_choice_nobody_saw(self):
        def built(change):
            manual = copy.deepcopy(MANUAL)
            change(manual)
            return build.Build(copy.deepcopy(PACKET), manual, True)
        carry = {'codes': {'income': 'income'}, 'words': ''}
        with self.assertRaisesRegex(build.Stop, '148: has a carry rule, but was ruled'):
            built(lambda m: m['carry'].update({'148': carry}))
        with self.assertRaisesRegex(build.Stop, 'EN-01/Common/1/Conditions: a checklist answer carries past boxes'):
            built(lambda m: (m['ask_again']['cards'].pop('148'), m['carry'].update({'148': carry})))
        # A card that says every answer carries is held to the same rule.
        with self.assertRaisesRegex(build.Stop, 'EN-07.D/Explore/1: a checklist answer carries past boxes'):
            built(lambda m: m['ask_again']['cards'].pop('175'))
        # A new single choice is listed until someone has looked at it, and again if its words change.
        self.assertEqual(built(lambda m: None).review, {})
        self.assertEqual(list(built(lambda m: m['carry_reviewed']['cards'].pop('610')).review), ['610'])
        reword = lambda m: m['carry_reviewed']['cards']['610']['choices'].update(edge='Older words')
        self.assertEqual(list(built(reword).review), ['610'])
        check = Check()
        del check.manual['carry_reviewed']['cards']['610']
        check.carry_full['cases-2']['EN-01/Common/1/Conditions']['codes']['income'] = 'income'
        check.unseen()
        for text in ('card 610 needs a review', 'card 148 was ruled to be asked again', 'a box nobody was shown'):
            self.assertTrue(any(text in p for p in check.problems), text)

    def test_the_checks_notice_damage(self):
        def damaged(change):
            check = Check()
            change(check)
            check.run(runs=0)
            return check.problems
        label = lambda c: c.questions['EC-18/Common/1']['options'].update(open='Never')
        half = lambda c: c.cards['pairs'].pop()
        code = lambda c: c.removed['S1.b/Common/1']['removed'].remove('sa')
        closed = lambda c: c.questions['NEW/until-then'].update(when=[[{'id': 'S1.c/D08/state', 'values': ['gone']}]])
        carried = lambda c: c.carry_full['cases-2']['EC-11/D08b/health']['codes'].update(stateless='oppose')
        for name, change in dict(label=label, half=half, code=code, closed=closed, carried=carried).items():
            with self.subTest(name):
                self.assertTrue(damaged(change))

    def test_old_answers_are_kept_asked_again_or_retired(self):
        update = Update()
        kept, again, retired = update.split({
            'EC-11/D08b/health': 'stateless', 'EC-11/D08b/school': 'neither', 'EC-06/Common/1': ['1', '2'],
            'S2.a/Common/1': ['protect'], 'EC-16/Common/1': '2', 'EC-13/Common/1': 'extensive',
            'PH-04/Common/1': 'skip', 'S2.c/Common/1': ['safety']}, 'cases-2')
        self.assertEqual(kept, {'EC-11/D08b/school': 'neither', 'S2.a/Common/1': 'protect', 'NEW/tax-base': 'flat'})
        self.assertEqual(again, {'EC-11/D08b/health', 'EC-06/Common/1', 'EC-13/Common/1', 'PH-04/Common/1'})
        self.assertEqual(retired, {'S2.c/Common/1'})
        # "Neither should get it" splits "for citizens only", and nobody unsure had seen it.
        for source in ('cases-1', 'cases-2'):
            kept = {v: update.split({'BE-11/Common/1': v}, source)[0] for v in ('equal', 'conditional', 'different', 'excluded', 'unsure')}
            self.assertEqual([v for v, k in kept.items() if k], ['equal', 'conditional', 'different'])

    def test_an_update_leaves_nothing_unanswered_or_invalid(self):
        update, survey = Update(), Survey.built()
        for index, path in people(released(), 24, 5):
            kept, _, _ = update.split(path['used'], 'cases-2')
            self.assertTrue(all(survey.valid(slot, value) for slot, value in kept.items()))
            route = survey.route(kept, index)
            self.assertEqual(len(route['active']), len(set(route['active'])))
            self.assertTrue(route['remaining'])


if __name__ == '__main__':
    unittest.main()
