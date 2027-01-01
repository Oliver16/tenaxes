"""The cases-3 scorer: older editions untouched, every rule answerable, and the decisions the owner approved."""
import gzip
import hashlib
import importlib.util
import json
from pathlib import Path
import random
import re
import subprocess
import sys
import tempfile
import unittest

import d8_runtime
from . import cases3, score

HERE = Path(__file__).parent
ROOT = HERE.parent
BANK = json.loads((HERE / 'cases-3-bank.json').read_text(encoding='utf-8'))['questions']
ASKED = {slot: {'mode': 'multi' if q['multi'] else 'single', 'ids': q['ids'], 'exclusive': q['exclusive'], 'apart': q.get('apart', [])} for slot, q in BANK.items()}
GOLDEN = json.loads(gzip.decompress((HERE / 'cases-3-golden.json.gz').read_bytes()))
LETTER = {'full': 'F', 'qualified': 'Q', 'scoped': 'N', 'shared': 's', 'hidden': '-'}
RANK = '-sNQF'
DEMOCRATIC = 'AUTH.RD AUTH.CD AUTH.CL AUTH.SL CULT.02 CULT.07 ECON.03 ECON.04 ECON.17 SOC.04 OUT.01'.split()


def build_script():
    spec = importlib.util.spec_from_file_location('build_cases3_scorer', ROOT / 'scripts/cases-3/build_scorer.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def survey(name):
    row = GOLDEN['sets'][name]
    return {slot: seen[i] for slot, seen, i in zip(GOLDEN['slots'], GOLDEN['seen'], row) if i >= 0}


def original(answers):
    """The same survey as far as 08.9 knows the question and the choice."""
    out = {}
    for slot, value in answers.items():
        if slot not in d8_runtime._SCHEMA:
            continue
        allowed = d8_runtime._SCHEMA[slot][1]
        if isinstance(value, list):
            value = [x for x in value if x in allowed]
        if value and (value in ('skip', 'unsure') or isinstance(value, list) or value in allowed):
            out[slot] = value
    return out


def text(scores):
    return json.dumps(scores, ensure_ascii=False, separators=(',', ':'))


def fingerprint(scores):
    return [hashlib.sha256(text(scores).encode()).hexdigest()[:20], ''.join(LETTER[r['grade']] for r in scores.values())]


def random_survey(seed, skip=.1):
    r = random.Random(seed)
    out = {}
    for slot, q in ASKED.items():
        if r.random() < skip:
            out[slot] = r.choice(('skip', 'unsure'))
        elif q['mode'] == 'multi':
            free = [x for x in q['ids'] if x not in q['exclusive'] and not any(x == pair[1] for pair in q['apart'])]
            out[slot] = [r.choice(q['ids'])] if r.random() < .3 or not free else r.sample(free, r.randint(1, len(free)))
        else:
            out[slot] = r.choice(q['ids'])
    return out


def grades(answers):
    return {p: r['grade'] for p, r in cases3.score(answers).items()}


class ReleasedEditions(unittest.TestCase):
    def test_08_9_and_cases_2_score_exactly_as_before(self):
        kinds = [name.split(':')[0] for name in GOLDEN['sets']]
        self.assertEqual([kinds.count(k) for k in ('replay', 'pair', 'broad')], [42, 235, 300])
        for name, (first, second) in GOLDEN['expected'].items():
            answers = survey(name)
            self.assertEqual(fingerprint(score(original(answers))), first, name)
            self.assertEqual(fingerprint(score(answers, 'cases-2')), second, name)

    def test_a_copy_without_changes_scores_the_same(self):
        script = build_script()
        with tempfile.TemporaryDirectory() as folder:
            script.build(Path(folder) / 'same', empty=True)
            same, _ = script.load(Path(folder) / 'same', 'cases3_same')
            for name in list(GOLDEN['sets'])[::10]:
                answers = original(survey(name))
                self.assertEqual(text(same.evaluate89(dict(answers))), text(score(answers)), name)

    def test_the_new_scorer_does_not_touch_the_old_one(self):
        before = text(score(original(survey('replay:replay:Target0'))))
        cases3.score(random_survey(1))
        self.assertEqual(text(score(original(survey('replay:replay:Target0')))), before)
        self.assertNotIn('_cases3', (HERE / '_frozen/export89.py').read_text(encoding='utf-8'))


class Sources(unittest.TestCase):
    def test_the_package_and_the_catalog_are_what_the_script_builds(self):
        done = subprocess.run([sys.executable, str(ROOT / 'scripts/cases-3/build_scorer.py'), '--check'], capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stderr + done.stdout)

    def test_a_usual_case_is_not_required_in_the_other_two_modes(self):
        from d8_runtime._cases3 import export89, rebuilt
        default = rebuilt.MODE
        self.assertEqual(default, 'irreducible-plus-evidence')
        restraint = {'W2b.a/Common/1': 'sd', 'W2b.c/P87/purposes': 'never', 'W2b.c/D07e/threshold': 'sa', 'W2b.a/Common/2': 'sd', 'W2a.b/Common/1': 'no_commitment', 'W2b.a/Cases/1': 'd'}

        def grades(answers):
            rows = []
            for rebuilt.MODE in rebuilt.MODES:
                row = export89.evaluate89(answers)['AUTH.RES']
                rows.append((row['grade'], row['unsettled'], row.get('against', [])))
            return rows
        try:
            self.assertEqual(grades(restraint), [('full', [], [])] * 3)
            # Striking first is a case. It takes the match away when every belief is required, and is only named otherwise.
            strict, *others = grades({**restraint, 'W2b.a/Common/2': 'a'})
            self.assertIn(strict[0], ('shared', 'hidden'))
            self.assertEqual(others, [('full', [], ['RES.2'])] * 2)
            strict, *others = grades({k: v for k, v in restraint.items() if k != 'W2b.a/Common/2'})
            self.assertEqual((strict[1], others), (['RES.2'], [('full', [], [])] * 2))
            # The purposes of force are not a case. Rejecting them takes the match away in every mode.
            for grade, *_ in grades({**restraint, 'W2b.c/P87/purposes': 'wide'} if 'wide' in BANK['W2b.c/P87/purposes']['ids'] else {**restraint, 'W2b.c/D07e/threshold': 'sd'}):
                self.assertIn(grade, ('shared', 'hidden'))
        finally:
            rebuilt.MODE = default

    def test_the_written_rules_are_what_the_scorer_runs(self):
        done = subprocess.run([sys.executable, str(ROOT / 'scripts/cases-3/profile_rules.py'), '--check'], capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stderr)
        said = (ROOT / 'scripts/cases-3/profile-rules.json').read_text(encoding='utf-8')
        for gap in ('cannot put', 'cannot say', 'did not put'):
            self.assertNotIn(gap, said)

    def test_no_rule_reads_an_answer_the_survey_does_not_have(self):
        script = build_script()
        from ._cases3._model import TABLES
        self.assertEqual(script.every_rule_is_answerable(TABLES, ASKED), [])
        broken = {**ASKED, 'S5a.b/Common/1': {**ASKED['S5a.b/Common/1'], 'ids': ['fair', 'edge', 'closed']}}
        self.assertTrue(script.every_rule_is_answerable(TABLES, broken))

    def test_the_scorer_lists_every_defining_belief_that_is_not_supported(self):
        catalog = json.loads((ROOT / 'src/lib/d8/cases-3-catalog.json').read_text(encoding='utf-8'))['rules']
        core = {p: {r['family'] for r in rules.values() if r['role'] == 'Core'} for p, rules in catalog.items()}
        empty = cases3.score({})
        for p, families in core.items():
            if p == 'AUTH.RAC':
                continue   # a finding, with no beliefs
            self.assertTrue(families and all(any(r['support'] for r in catalog[p].values() if r['family'] == f) for f in families), p)
            self.assertEqual({catalog[p][k]['family'] for k in empty[p]['unsettled']}, families, p)
        one = cases3.score({'S1.a/Common/1': 'denied'})['AUTH.PA']['unsettled']
        self.assertEqual(one, ['PA.2'])   # what a government may do is a usual case here, and not required

    def test_radicalism_and_the_radical_right_are_read_from_their_beliefs(self):
        grade = lambda p, a: cases3.score(a)[p]['grade']
        root = {'PH-04/Common/2': 'replace', 'PH-07/D07k/continuity': 'd', 'PH-06/Common/1': 'new', 'PH-07/Common/1': 'reform', 'PH-05/Common/2': 'reform'}
        self.assertEqual(grade('OUT.09', root), 'full')
        # One stray "replace" is not enough, and someone who would rather improve the system is not a radical.
        self.assertIn(grade('OUT.09', {'PH-04/Common/2': 'replace'}), ('shared', 'hidden'))
        self.assertIn(grade('OUT.09', {**root, 'PH-07/D07k/continuity': 'a'}), ('shared', 'hidden'))
        self.assertEqual(grade('OUT.09', {**root, 'PH-07/D07k/continuity': 'n'}), 'qualified')
        right = {'BE-07/Common/1': 'c', 'BE-08/Common/1': 'broad', 'BE-18/Repair/LargeMigration': 'a', 'S3.e/Common/1': 'a', 'SO-08/D07b/general': 'harsher',
                 'G6.a/Common/1': 'a', 'G6.a/Common/3': 'a', 'G6.c/D07e/will': 'a', 'S5a.a/Common/1': 'open', 'S5a.c/Common/1': 'transfer', 'BE-17/Common/1': 'sd'}
        self.assertEqual(grade('SOC.03', right), 'full')
        # A fascist rejects elections. A mainstream conservative does not set ordinary people against a corrupt elite.
        self.assertIn(grade('SOC.03', {**right, 'S5a.a/Common/1': 'monopoly', 'S5a.c/Common/1': 'block'}), ('shared', 'hidden'))
        self.assertIn(grade('SOC.03', {**right, 'G6.a/Common/1': 'd', 'G6.a/Common/3': 'd'}), ('shared', 'hidden'))
        for answers in (root, right):
            self.assertTrue(all(slot in BANK and set(codes) <= set(BANK[slot]['ids']) for r in cases3.scorer().__globals__['rebuilt'].RULES.values()
                                for rule in r.values() for side in rule[2:4] for line in side for slot, codes in line))

    def test_the_published_catalog_reads_only_real_answers(self):
        catalog = json.loads((ROOT / 'src/lib/d8/cases-3-catalog.json').read_text(encoding='utf-8'))
        self.assertEqual(len(catalog['names']), 82)
        self.assertEqual(sum(map(len, catalog["rules"].values())), 832)
        for rules in catalog['rules'].values():
            for rule, row in rules.items():
                for side in ('support', 'oppose'):
                    for group in row[side]:
                        for slot, codes in group:
                            self.assertIn(slot, ASKED, rule)
                            self.assertLessEqual(set(codes), set(ASKED[slot]['ids']), (rule, slot))

    def test_no_rule_reads_an_answer_that_takes_no_position(self):
        """Neutral, "something else", "another …", "it depends" and "no preference" count for nothing."""
        from ._cases3.older import quiet
        catalog = json.loads((ROOT / 'src/lib/d8/cases-3-catalog.json').read_text(encoding='utf-8'))
        read = {(slot, code) for rules in catalog['rules'].values() for row in rules.values() for side in ('support', 'oppose')
                for group in row[side] for slot, codes in group for code in codes}
        silent = {(slot, code) for slot, q in BANK.items() for code in q['ids'] if not quiet({slot: [code] if q['multi'] else code})}
        self.assertEqual(read & silent, set())
        # Every answer with such a label is either silent or listed here because it says something definite.
        loose = re.compile(r'something else$|someone else$|another |other$|it (should )?depends|neutral$|neither agree|i have no|no general rule|i don.t favor', re.I)
        definite = {(s, c) for s, q in BANK.items() for c in q['ids'] if loose.match(q['options'][c])} - silent
        self.assertEqual(definite, {('S5a.c/Common/1', 'veto'), ('S5a.d/Common/1', 'other'), ('S5b.c/D08/royal', 'other'), ('G3.a/Common/1', '4'), ('C8.a/Explore/1', 'inapplicable')})

    def test_an_answer_without_a_position_scores_as_a_skip(self):
        from ._cases3.older import quiet
        for seed in range(6):
            answers = random_survey(seed)
            # "Another arrangement" can open a follow-up, and that one counts.
            opens = {x['id'] for q in BANK.values() for group in q.get('when') or [] for x in group}
            skipped = {s: 'skip' if s not in opens and not quiet({s: v}) else v for s, v in answers.items()}
            self.assertEqual(text(cases3.score(answers)), text(cases3.score(skipped)))
        self.assertEqual(quiet({'EC-24/Common/1': ['elected', 'other'], 'EC-01/Common/1': 'allow', 'BE-09/Common/1': 'other', 'T1': 'skip'}),
                         {'EC-24/Common/1': ['elected'], 'EC-01/Common/1': 'allow', 'BE-09/Common/1': 'other'})

    def test_one_new_belief_can_be_switched_off(self):
        script = build_script()
        known = script.beliefs()
        self.assertEqual(len(known), 29)
        self.assertTrue(all(b['on'] and b['sources'] for b in known.values()))
        self.assertEqual({k for k, b in known.items() if b['mark'] != 'sourced'}, {'ECON.03.mixed-goal', 'ECON.04.outcomes', 'FAS.17'})
        script.beliefs = lambda: {**known, 'REST.enough': {**known['REST.enough'], 'on': False}}
        with tempfile.TemporaryDirectory() as folder:
            script.build(Path(folder) / 'one_off')
            _, tables = script.load(Path(folder) / 'one_off', 'cases3_one_off')
            from ._cases3._model import TABLES
            self.assertNotIn('REST.enough', tables['rc3.base'])
            self.assertEqual(set(TABLES['rc3.base']) - set(tables['rc3.base']), {'REST.enough'})

    def test_new_beliefs_are_typical_and_no_profile_was_added(self):
        from ._cases3._model import TABLES
        from ._frozen._model import TABLES as OLD
        self.assertEqual(set(TABLES['candidate.P']), set(OLD['candidate.P']))
        new = {r for p, ids in TABLES['candidate.P'].items() for r in set(ids) - set(OLD['candidate.P'][p])}
        self.assertEqual(len(new), 29)
        self.assertEqual({TABLES['rc3.base'][r]['role'] for r in new}, {'Typical'})


class Behavior(unittest.TestCase):
    def test_every_survey_scores_82_profiles(self):
        for seed in range(40):
            self.assertEqual(len(grades(random_survey(seed))), 82)
        self.assertEqual(set(grades({}).values()), {'hidden'})
        self.assertEqual(set(grades({slot: 'skip' for slot in ASKED}).values()), {'hidden'})

    def test_an_opposed_typical_belief_never_helps(self):
        """The engine fault: seven recorded surveys where opposing one typical belief raised the tradition in cases-2."""
        cases = json.loads(gzip.decompress((HERE / 'cases-3-opposed.json.gz').read_bytes()))
        self.assertEqual(len(cases), 7)
        for case in cases:
            before = grades(case['answers'])[case['profile']]
            after = grades({**case['answers'], case['slot']: case['answer']})[case['profile']]
            self.assertLessEqual(RANK.index(LETTER[after]), RANK.index(LETTER[before]), (case['profile'], case['slot']))
        self.assertIn('supported>=.25', (HERE / '_cases3/stable_score.py').read_text(encoding='utf-8'))
        self.assertIn('tc>=.25', (HERE / '_frozen/stable_score.py').read_text(encoding='utf-8'))

    def test_speech_cases_may_both_be_skipped(self):
        for a in ('skip', 'unsure', None):
            base = random_survey(3)
            for slot in ('S2.a/Common/1', 'S2.a/D07e/regeneration'):
                base.pop(slot, None)
                if a:
                    base[slot] = a
            self.assertEqual(len(grades(base)), 82)

    def test_philosophical_anarchism_needs_no_duty_and_no_duty_to_ones_own_government(self):
        """532 no duty AND (704 none OR (704 not_mine AND 694 none)). 533 is supporting evidence only."""
        law, own, today = 'S1.b/Common/1', 'NEW/duty-own-government', 'S1.b/P87/duty'
        for general in ('always', 'limits', 'no', 'other', None):
            for mine in ('yes', 'not_mine', 'none', 'other', None):
                for any_today in ('yes', 'none', None):
                    for wrong in ('always', 'harm_only', None):
                        answers = {k: v for k, v in {law: general, own: mine, today: any_today, 'S1.b/Clarify/1': wrong}.items() if v}
                        expected = general == 'no' and (mine == 'none' or mine == 'not_mine' and any_today == 'none')
                        got = grades(answers)['AUTH.PH'] in ('full', 'qualified')
                        self.assertEqual(got, expected, answers)

    def test_restricted_ballot_access_is_never_opposition(self):
        slot = 'S5a.a/Common/1'
        for name in list(GOLDEN['sets'])[:12]:
            answers = {s: v for s, v in survey(name).items() if s in ASKED and (v in ('skip', 'unsure')
                       or set(v if isinstance(v, list) else [v]) <= set(ASKED[s]['ids']) and isinstance(v, list) == (ASKED[s]['mode'] == 'multi'))}
            neutral, limited = grades({**answers, slot: 'unsure'}), grades({**answers, slot: 'restricted'})
            for p in DEMOCRATIC:
                self.assertGreaterEqual(RANK.index(LETTER[limited[p]]), RANK.index(LETTER[neutral[p]]), (name, p))

    def test_the_two_duty_cases_count_against_only_together(self):
        from ._cases3.older import older
        college, lawyer = 'S1.e/D07i/public-duty', 'NEW/tenant-lawyer'
        read = lambda a, b: older({college: a, lawyer: b})[college]
        self.assertEqual([read('a', 'd'), read('d', 'a'), read('sd', 'd'), read('d', 'skip'), read('d', 'n'), read('n', 'n')],
                         ['a', 'a', 'd', 'n', 'n', 'n'])

    def test_the_scorer_leaves_out_a_closed_follow_up(self):
        """At the scorer itself, whatever the web server sent."""
        one_party = {'S5a.a/Common/1': 'monopoly', 'S5a.d/D07b/one-party': 'a'}
        self.assertEqual(text(cases3.score({**one_party, 'S5a.a/D08b/rivals': 'yes'})), text(cases3.score(one_party)))
        sys.path.insert(0, str(ROOT / 'scripts/cases-3'))
        from route import Survey
        path, tried = Survey.built(), 0
        for seed in range(4):
            full = random_survey(seed)
            open_ = dict(full)
            while shut := [s for s in open_ if not path.opens(s, open_)]:
                open_ = {s: v for s, v in open_.items() if s not in shut}
            closed = {s: v for s, v in full.items() if s not in open_}
            tried += len(closed)
            self.assertEqual(text(cases3.score({**open_, **closed})), text(cases3.score(open_)))
        self.assertGreater(tried, 100)
        # A box that stands for something the person did not agree with was never offered.
        said = {'S1.e/Common/1': 'a', 'S1.e/Common/2': 'a', 'S1.e/Common/3': 'd'}
        self.assertEqual(text(cases3.score({**said, 'S1.e/Common/1/Priority': ['interference', 'independence']})), text(cases3.score({**said, 'S1.e/Common/1/Priority': ['interference']})))

    def test_checks_that_shut_out_holders_are_fixed(self):
        # Silencing only the other side counts for restricting dissent. Letting both sides speak counts against it.
        slots = ('P7a', 'P7b')
        from ._cases3.stable_score import newkeys
        from ._cases3.candidate import evidence
        read = lambda *said: evidence(newkeys['AUTH.9'], {'S2.a/Common/1': 'content', **dict(zip(slots, said))})[0]
        self.assertEqual([read('sa', 'd'), read('d', 'sa')], [1, 1])
        self.assertLess(evidence(newkeys['AUTH.9'], {'S2.a/Common/1': 'protect', 'P7a': 'sa', 'P7b': 'a'})[0], .5)
        # Stronger restorative answers are not weaker.
        repair = {'O5.b/Common/1': 'own_aim', 'O5.a/Common/2': 'sd'}
        for owner in ('voluntary', 'decides'):
            for offender in ('voluntary', 'required'):
                self.assertEqual(cases3.score({**repair, 'O5.c/Common/1': owner, 'O5.c/Clarify/1': offender})['AUTH.REST']['grade'], 'full', (owner, offender))
        # All three defining beliefs make Populism a full match, and two do not.
        people = {'G6.a/Common/1': 'sa', 'G6.a/Common/2': 'sa', 'G6.a/Common/3': 'sa', 'G6.b/D07b/one-will': 'sa', 'G6.c/D07e/will': 'sa'}
        self.assertEqual(cases3.score(people)['AUTH.POP']['grade'], 'full')
        self.assertNotEqual(cases3.score({**people, 'G6.c/D07e/will': 'skip'})['AUTH.POP']['grade'], 'full')

    def test_ownership_rows_read_ban_against_any_allow(self):
        from ._cases3.older import older
        row = 'EC-01/Common/1'
        self.assertEqual([older({row: c})[row] for c in ('ban', 'allow_not', 'allow', 'glad', 'unsure')], ['d', 'a', 'a', 'a', 'unsure'])
        base = random_survey(7)
        same = [cases3.score({**base, row: c}) for c in ('allow_not', 'allow')]
        # Only Mutualism tells them apart: putting up with outside owners is not accepting them.
        for p in same[0]:
            if p != 'ECON.12':
                self.assertEqual(text(same[0][p]), text(same[1][p]), p)
        from ._cases3._model import TABLES
        common = [terms for terms in TABLES['rc3.base']['ECON.11.965']['expr'][0] if any(slot == 'NEW/owners-common' for slot, _ in terms)]
        self.assertEqual([codes for terms in common for slot, codes in terms if slot == 'NEW/owners-common'], [{'glad'}])

    def test_no_party_says_nothing(self):
        a, b = 'NEW/districts-pair/a', 'NEW/districts-pair/b'
        for seed in range(5):
            base = random_survey(seed)
            out = [text({p: r['grade'] for p, r in cases3.score({**base, a: v, b: v}).items()}) for v in ('no_party', 'skip')]
            self.assertEqual(*out)

    def test_validation(self):
        cases3.validate({'EC-01/Common/1': 'glad', 'EC-18/Common/1': ['unfair', 'abusive'], 'S5a.b/Common/1': 'unsure'})
        for bad in ({'EC-01/Common/1': 'a'}, {'EC-01/Common/1/Preference': ['investor']}, {'EC-18/Common/1': 'open'},
                    {'EC-18/Common/1': ['open', 'managed']}, {'nope': 'a'}, {'EC-06/Common/1': ['1', '2']}, {'S5a.b/Common/1': 'tilted'}, []):
            with self.assertRaises(ValueError):
                cases3.validate(bad)
        # Answers that an edit closed are kept beside a draft and never scored.
        entry = {'P9a': {'value': 'a', 'gates': {'P9b': 'a'}}}
        cases3.validate({'P9b': 'd'})
        for payload in ({'P9b': 'd', '__closed': entry}, {'P9b': 'd', 'closed': entry}, {'P9b': 'd', **entry}):
            with self.assertRaises(ValueError):
                cases3.score(payload)


if __name__ == '__main__':
    unittest.main()
