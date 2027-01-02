"""The personal beliefs: faith, strange reports, official accounts and science. What each one needs, and what must not move it.

These are the scorer's own grades. src/app/d8/beliefs-cases-3.test.mjs checks the grades people see."""
import json
from pathlib import Path
import unittest

from . import cases3

ROOT = Path(__file__).resolve().parents[1]
STANCES = json.loads((ROOT / 'scripts/cases-3/stances.json').read_text(encoding='utf-8'))
APP = json.loads((ROOT / 'src/lib/d8/cases-3-stances.json').read_text(encoding='utf-8'))
BELIEFS = [p for p in STANCES if p.startswith('BELIEF.')]
FAITH = ('NEW/prayer-sick-friend', 'NEW/spirits-active', 'NEW/bible-miracles', 'NEW/spirits-appear')
BELIEVER = dict(zip(FAITH, ('power', 'both', 'all', 'no')))
NATURAL = dict(zip(FAITH, ('comfort', 'no', 'stories', 'no')))
PLAIN = {'NEW/aliens': 'elsewhere', 'NEW/something-real': ['none'], 'NEW/september-11': 'none', 'NEW/kennedy': 'alone', 'NEW/moon-landing': 'yes',
         'NEW/secret-group': 'sometimes', 'NEW/government-did': ['syphilis', 'lsd', 'cuba'], 'NEW/earth-shape': 'round', 'NEW/childhood-vaccines': 'safe',
         'NEW/covid-vaccines': 'worked'}
DEEP = {'NEW/aliens': 'hidden', 'NEW/something-real': ['bigfoot', 'psychics'], 'NEW/september-11': 'helped', 'NEW/kennedy': 'inside', 'NEW/moon-landing': 'staged',
        'NEW/secret-group': 'always', 'NEW/government-did': ['jets'], 'NEW/earth-shape': 'flat', 'NEW/childhood-vaccines': 'covered',
        'NEW/covid-vaccines': 'control', 'T6': 'leave_choice_to_worker'}


def matches(answers, *grades):
    got = cases3.score(answers)
    return {p[7:] for p in BELIEFS if got[p]['grade'] in (grades or ('full', 'scoped'))}


class Beliefs(unittest.TestCase):
    def test_who_matches_what(self):
        self.assertEqual(matches({**PLAIN, **BELIEVER}), {'FAITH', 'DOUBTER', 'OFFICIAL', 'SCIENCE'})
        self.assertEqual(matches({**PLAIN, **NATURAL}), {'NATURALISM', 'DOUBTER', 'OFFICIAL', 'SCIENCE'})
        self.assertEqual(matches({**DEEP, **NATURAL}), {'NATURALISM', 'PARANORMAL', 'RABBITHOLE', 'VACCINEDOUBT', 'FLATEARTH'})
        seeker = {**PLAIN, **dict(zip(FAITH, ('something', 'apart', 'events', 'experienced'))), 'NEW/something-real': ['astrology']}
        self.assertEqual(matches(seeker), {'SPIRITUAL', 'OFFICIAL', 'SCIENCE'})
        self.assertIn('PARANORMAL', matches({**seeker, 'NEW/aliens': 'visited'}))

    def test_faith_moves_nothing_outside_faith(self):
        outside = [f'BELIEF.{p}' for p in ('RABBITHOLE', 'OFFICIAL', 'VACCINEDOUBT', 'SCIENCE', 'COVIDONLY', 'FLATEARTH')]
        for base in (PLAIN, DEEP):
            rows = [cases3.score({**base, **faith}) for faith in (BELIEVER, NATURAL)]
            self.assertEqual(*[{p: row[p] for p in outside} for row in rows])
        for p in outside:
            self.assertFalse([s for s in FAITH if s in json.dumps(STANCES[p].get('beliefs') or STANCES[p]['finding'])], p)

    def test_criticism_of_the_covid_vaccines_is_not_vaccine_skepticism_or_conspiracy(self):
        for covid in ('played', 'oversold', 'harm'):
            got = matches({**PLAIN, 'NEW/covid-vaccines': covid}, 'full', 'qualified', 'scoped')
            self.assertIn('COVIDONLY', got)
            self.assertFalse(got & {'VACCINEDOUBT', 'RABBITHOLE'}, covid)

    def test_documented_programs_are_not_a_conspiracy_belief(self):
        odd = {**DEEP, 'NEW/aliens': 'visited', 'NEW/moon-landing': 'yes', 'NEW/earth-shape': 'round', 'NEW/childhood-vaccines': 'safe', 'NEW/covid-vaccines': 'worked'}
        self.assertIn('RABBITHOLE', matches(odd))
        self.assertNotIn('RABBITHOLE', matches({**odd, 'NEW/government-did': ['syphilis', 'lsd', 'cuba']}))

    def test_what_counts_as_a_hidden_truth(self):
        base = {**PLAIN, 'NEW/secret-group': 'often', 'NEW/kennedy': 'inside'}
        self.assertNotIn('RABBITHOLE', matches(base))
        for slot, code in (('NEW/aliens', 'hidden'), ('NEW/moon-landing', 'footage'), ('NEW/earth-shape', 'doubts'), ('NEW/government-did', ['jets'])):
            self.assertIn('RABBITHOLE', matches({**base, slot: code}), slot)
        # Not buying the official story of September 11, without saying what happened, is not a part in it.
        self.assertNotIn('RABBITHOLE', matches({**PLAIN, 'NEW/secret-group': 'often', 'NEW/moon-landing': 'footage', 'NEW/september-11': 'doubt'}))

    def test_every_graded_belief_rests_on_three_questions_and_opposites_never_both_match(self):
        for p in BELIEFS:
            if 'beliefs' in STANCES[p]:
                self.assertEqual(APP['kinds'][p], 'Personal belief')
                self.assertGreaterEqual(sum(b['role'] == 'defining' for b in STANCES[p]['beliefs'].values()), 3, p)
        for a, b, *_ in APP['incompatible']:
            if a in BELIEFS:
                for sheet in ({**PLAIN, **BELIEVER}, {**PLAIN, **NATURAL}, {**DEEP, **NATURAL}, {**DEEP, **BELIEVER}):
                    self.assertFalse({a[7:], b[7:]} <= matches(sheet), (a, b))

    def test_the_82_political_profiles_do_not_read_these_answers(self):
        none, some = cases3.score({}), cases3.score({k: v for k, v in {**DEEP, **BELIEVER}.items() if k != 'T6'})
        self.assertEqual({p: r for p, r in none.items() if p not in STANCES}, {p: r for p, r in some.items() if p not in STANCES})


if __name__ == '__main__':
    unittest.main()
