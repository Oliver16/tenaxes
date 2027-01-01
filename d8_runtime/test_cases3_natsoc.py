"""National Socialism: every required belief for a full match, and no match of any kind without the belief that races differ in worth."""
import itertools
import json
from pathlib import Path
import unittest

from . import cases3
from ._cases3 import export89

ID, TABLES, BANK = 'AUTH.NS', export89.TABLES['profiles'], cases3.bank()
RACE = 'C4a.a/Common/1'
FASCIST = {'C8.a/D07b/nation-first': 'a', 'C8.b/D07b/rebirth': 'a', 'S5a.a/Common/1': 'monopoly'}
ANCESTRY = {'NEW/american-claim': 'ancestry_person', 'BE-13/Common/1': 'necessary'}
WHOLE = {**FASCIST, **ANCESTRY, RACE: 'a'}
grade = lambda answers: cases3.score(answers)[ID]['grade']


class NationalSocialism(unittest.TestCase):
    def test_all_five_supported_is_a_full_match(self):
        self.assertEqual(grade(WHOLE), 'full')
        other_way = {**FASCIST, **ANCESTRY, 'BE-16/Common/1': 'd', 'BE-16/D07b/principle': ['race']}
        self.assertEqual(grade(other_way), 'full')

    def test_no_match_without_the_racial_belief(self):
        for given in ({}, {RACE: 'skip'}, {RACE: 'unsure'}, {RACE: 'n'}):
            self.assertEqual(grade({**FASCIST, **given}), 'shared')
            self.assertEqual(grade({**FASCIST, **ANCESTRY, **given}), 'shared')
        for no in ('d', 'sd'):
            self.assertEqual(grade({**WHOLE, RACE: no}), 'shared')
            self.assertEqual(grade({**WHOLE, RACE: no, 'BE-16/Common/1': 'd', 'BE-16/D07b/principle': ['race']}), 'shared')   # both ways
        # The usual cases do not stand in for it.
        usual = {'C4a.b/Common/1': 'sd', 'BE-09/Clarify/1': 'required', 'BE-12/D07g/return': 'sa'}
        self.assertEqual(grade({**FASCIST, **ANCESTRY, **usual}), 'shared')

    def test_every_mix_of_supported_opposed_and_open_beliefs(self):
        beliefs = {'NS.nation-first': ('C8.a/D07b/nation-first', 'a', 'd'), 'NS.rebirth': ('C8.b/D07b/rebirth', 'a', 'd'), 'NS.no-rivals': ('S5a.a/Common/1', 'monopoly', 'open'),
                   'NS.racial-rank': (RACE, 'a', 'd'), 'NS.ancestry': ('BE-13/Common/1', 'necessary', 'irrelevant')}
        for state in itertools.product('yn-', repeat=5):
            answers = {slot: yes if s == 'y' else no for s, (slot, yes, no) in zip(state, beliefs.values()) if s != '-'}
            if state[4] == 'y':
                answers['NEW/american-claim'] = 'ancestry_person'
            got = grade(answers)
            self.assertEqual(got == 'full', state == ('y',) * 5, state)
            if got in ('full', 'qualified'):
                self.assertTrue(state[3] == 'y' and 'n' not in state, state)

    def test_racial_hierarchy_alone_is_only_the_existing_finding(self):
        got = cases3.score({RACE: 'sa', 'C4a.b/Common/1': 'sd'})
        self.assertEqual((got['AUTH.RAC']['grade'], got[ID]['grade'] in ('full', 'qualified')), ('scoped', False))

    def test_it_holds_the_same_beliefs_as_fascism_and_ethnic_nationalism(self):
        lines = lambda p, k: [TABLES[p]['beliefs'][k][x] for x in ('kind', 'support', 'oppose')]
        for own, p, theirs in (('NS.nation-first', 'AUTH.FAS', 'FAS.1'), ('NS.rebirth', 'AUTH.FAS', 'FAS.3'), ('NS.no-rivals', 'AUTH.FAS', 'FAS.5'), ('NS.ancestry', 'CULT.06', 'CULT.06.578')):
            self.assertEqual(lines(ID, own), lines(p, theirs))
        self.assertNotIn('tradition', TABLES[ID])

    def test_only_two_profiles_have_a_belief_that_may_never_be_open(self):
        marked = [(p, k) for p, t in TABLES.items() for k, b in t.get('beliefs', {}).items() if b.get('never_open')]
        self.assertEqual(marked, [(ID, 'NS.racial-rank'), ('SOC.02', 'SOC.02.228')])


if __name__ == '__main__':
    unittest.main()
