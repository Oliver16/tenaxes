"""The issue stances: graded by the same rules as the profiles, opposed pairs kept apart, and no way to reach the 83 profiles."""
import itertools
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

from . import cases3
from ._cases3 import export89, stances as scorer

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts/cases-3'))
import stances as built  # noqa: E402

read = lambda path: json.loads((ROOT / path).read_text(encoding='utf-8'))
SOURCE, APP, BANK = read('scripts/cases-3/stances.json'), read('src/lib/d8/cases-3-stances.json'), cases3.bank()
ACROSS, IDEOLOGIES, STANCES = read('src/app/d8/reconcile-cases-3.json'), export89.TABLES['profiles'], scorer.STANCES['profiles']
OWN, CARRY, TERMS, RIFLE = 'SO-09/Common/1', 'SO-09/Clarify/1', 'SO-09/Repair/CarryLicense', 'NEW/ar15'


def grades(answers):
    return {p: r['grade'] for p, r in cases3.score({k: v for k, v in answers.items() if v}).items()}


def both(a, b):
    every = {**IDEOLOGIES, **STANCES}
    return built.both((a, every[a]), (b, every[b]), BANK, ACROSS)


class Guns(unittest.TestCase):
    def test_every_combination_of_answers(self):
        licensed, free = ('licensed', 'exceptions', 'prohibited'), ('permitted', 'check_only')
        terms = (None, ['training'], ['check', 'training'], ['reason'], ['training', 'reason'])
        for own, carry, rifle in itertools.product((None, 'skip', 'unsure', *BANK[OWN]['ids']), (None, 'skip', 'unsure', *BANK[CARRY]['ids']), (None, 'skip', 'unsure', *BANK[RIFLE]['ids'])):
            for how in terms if carry == 'licensed' else (None,):
                got = grades({OWN: own, CARRY: carry, TERMS: how, RIFLE: rifle})
                control = own in licensed and carry in licensed and rifle in ('no', 'licensed')
                rights = own in free and (carry == 'permitted' or carry == 'licensed' and 'reason' not in (how or ())) and rifle == 'same'
                self.assertEqual((got['ST.GUNCONTROL'] == 'full', got['ST.GUNRIGHTS'] == 'full'), (control, rights), (own, carry, how, rifle))
                # All three answered some other way: a match with neither.
                if not control and not rights and not {own, carry, rifle} & {None, 'skip', 'unsure', 'other'}:
                    self.assertFalse({got['ST.GUNCONTROL'], got['ST.GUNRIGHTS']} & {'full', 'qualified'}, (own, carry, how, rifle))

    def test_named_cases(self):
        control = grades({OWN: 'licensed', CARRY: 'licensed', RIFLE: 'licensed'})
        self.assertEqual((control['ST.GUNCONTROL'], control['ST.GUNRIGHTS']), ('full', 'hidden'))
        for carry in ({CARRY: 'permitted'}, {CARRY: 'licensed', TERMS: ['check', 'training']}):
            rights = grades({OWN: 'check_only', **carry, RIFLE: 'same'})
            self.assertEqual((rights['ST.GUNRIGHTS'], rights['ST.GUNCONTROL'] in ('full', 'qualified')), ('full', False))
        between = grades({OWN: 'check_only', CARRY: 'licensed', TERMS: ['training'], RIFLE: 'licensed'})
        self.assertFalse({between['ST.GUNCONTROL'], between['ST.GUNRIGHTS']} & {'full', 'qualified'})


class Pairs(unittest.TestCase):
    def test_no_answers_fully_match_both_sides_of_a_listed_pair(self):
        self.assertTrue(APP['incompatible'])
        for a, b, why, questions in APP['incompatible']:
            self.assertIsNone(both(a, b), (a, b))
            self.assertTrue(why.endswith('.') and all(q in BANK for q in questions))

    def test_the_search_finds_answers_where_there_are_some(self):
        for a, b in (('ST.GUNCONTROL', 'STANCE.IMMMORE'), ('ST.GUNRIGHTS', 'STANCE.IMMLESS'), ('ST.MERIT', 'ST.FREETRADE'), ('AUTH.SEC', 'STANCE.CHRISTIANNATION')):
            sheet = both(a, b)
            self.assertIsNotNone(sheet, (a, b))
            self.assertTrue({grades(sheet)[p] for p in (a, b) if p in STANCES} <= {'full'}, sheet)

    def test_a_pair_with_a_label_is_never_listed_as_a_contradiction(self):
        listed = {frozenset(x[:2]) for x in APP['incompatible']}
        for p, pair in APP['pairs'].items():
            other = pair['with']
            self.assertIn(other, {**STANCES, **IDEOLOGIES})
            if other in STANCES:
                self.assertEqual(APP['pairs'][other]['with'], p)
                self.assertEqual('label' in pair, 'label' in APP['pairs'][other])
            self.assertFalse('label' in pair and frozenset((p, other)) in listed, (p, other))


class Apart(unittest.TestCase):
    def test_no_stance_is_in_any_rule_of_the_83_profiles(self):
        ids = set(STANCES)
        self.assertEqual((len(IDEOLOGIES), ids & set(IDEOLOGIES)), (83, set()))
        strings = lambda value: {value} if isinstance(value, str) else set().union(*map(strings, value)) if isinstance(value, list) \
            else set(value).union(*map(strings, value.values())) if isinstance(value, dict) else set()
        for path in ('d8_runtime/_cases3/tables.json', 'src/app/d8/reconcile-cases-3.json', 'src/lib/d8/cases-3-catalog.json', *(f'scripts/cases-3/{name}.json' for name in
                     ('profiles', 'beliefs', 'pair-reasons', 'pair-exceptions', 'pair-candidates', 'check-exceptions', 'unscored', 'settings', 'headings'))):
            self.assertEqual(strings(read(path)) & ids, set(), path)
        # And each listed pair has a stance in it, so the list for stances says nothing about two profiles.
        self.assertTrue(all({a, b} & ids for a, b, *_ in APP['incompatible']))

    def test_the_profiles_are_scored_as_if_there_were_no_stances(self):
        for answers in ({OWN: 'licensed', 'BE-07/Common/1': 'a', 'EC-18/Common/1': ['open']}, {'W2b.c/P87/purposes': 'never', 'EC-10/Common/1': 'sa'}, {}):
            whole = cases3.score(answers)
            self.assertEqual({p: whole[p] for p in IDEOLOGIES}, export89.evaluate89(answers))
            self.assertEqual(len(whole), 83 + len(STANCES))


class Rules(unittest.TestCase):
    def test_every_stance_was_built(self):
        self.assertEqual(set(SOURCE), set(STANCES))
        self.assertEqual(len([s for s in STANCES.values() if 'finding' in s]), sum('finding' in r for r in SOURCE.values()))
        for p, r in SOURCE.items():
            self.assertEqual([APP['texts'][p][k] for k in ('name', 'description', 'matches_when')], [r['name'], r['description'], r['matches_when']])

    def test_a_common_belief_never_changes_a_grade(self):
        sheet = {OWN: 'check_only', CARRY: 'permitted', RIFLE: 'same'}
        stance = {'beliefs': {k: dict(b) for k, b in STANCES['ST.GUNRIGHTS']['beliefs'].items()}, 'headings': STANCES['ST.GUNRIGHTS']['headings']}
        (common,) = [k for k, b in stance['beliefs'].items() if b['role'] == 'common']
        stance['beliefs'][common]['oppose'] = [[['NEW/fee-handgun', ['d', 'sd']]]]
        for for_all in (False, True):   # the setting that holds every other profile to its common beliefs
            with patch.object(export89, 'FOR_ALL', for_all, create=True):
                for answer in (None, 'a', 'd'):
                    answers = {**sheet, **({'NEW/fee-handgun': answer} if answer else {})}
                    self.assertEqual(scorer.graded(stance, answers, answers)['grade'], 'full', (for_all, answer))

    def test_an_answer_without_a_position_matches_nothing(self):
        for answer in ('skip', 'unsure'):
            self.assertEqual({r['grade'] for r in cases3.score({s: answer for s in BANK}).values()}, {'hidden'})

    def test_a_finding_needs_every_answer_on_its_line_and_has_no_grade(self):
        pairs = ['NEW/court-ruling-pair/a', 'NEW/court-ruling-pair/b', 'NEW/districts-pair/a', 'NEW/districts-pair/b']
        row = lambda *codes: cases3.score(dict(zip(pairs, codes)))['FINDING.SAMERULES']
        self.assertEqual([row(*c)['grade'] for c in (('a', 'sa', 'd', 'd'), ('a', 'd', 'a', 'a'), ('a', 'a', 'd'))], ['scoped', 'hidden', 'hidden'])
        # Favoring neither party on both maps treats the parties alike. On one map only, it says nothing about the other.
        self.assertEqual([row(*c)['grade'] for c in (('a', 'a', 'no_party', 'no_party'), ('d', 'sd', 'no_party', 'no_party'), ('a', 'd', 'no_party', 'no_party'), ('a', 'a', 'no_party', 'a'))], ['scoped', 'scoped', 'hidden', 'hidden'])
        met = [(e['slot'], e['met']) for f in row('a', 'a', 'd', 'd')['fields'].values() for e in f['evidence']]
        self.assertEqual(sorted(met), [(s, True) for s in sorted(pairs)])
        for p, s in STANCES.items():
            if 'finding' in s:
                line = {slot: [codes[0]] if BANK[slot]['multi'] else codes[0] for slot, codes, *_ in s['finding'][0]}
                self.assertEqual(cases3.score(line)[p]['grade'], 'scoped', p)


if __name__ == '__main__':
    unittest.main()
