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


HOLDERS = json.loads((ROOT / 'scripts/cases-3/holders.json').read_text(encoding='utf-8'))   # a sincere holder of each view
PROFILES = build_script().written()   # with the shared beliefs filled in


def grades(answers):
    return {p: r['grade'] for p, r in cases3.score(answers).items() if p in PROFILES}   # the issue stances have their own tests


class ReleasedEditions(unittest.TestCase):
    def test_08_9_and_cases_2_score_exactly_as_before(self):
        kinds = [name.split(':')[0] for name in GOLDEN['sets']]
        self.assertEqual([kinds.count(k) for k in ('replay', 'pair', 'broad')], [42, 235, 300])
        for name, (first, second) in GOLDEN['expected'].items():
            answers = survey(name)
            self.assertEqual(fingerprint(score(original(answers))), first, name)
            self.assertEqual(fingerprint(score(answers, 'cases-2')), second, name)

    def test_the_new_scorer_does_not_touch_the_old_one(self):
        before = text(score(original(survey('replay:replay:Target0'))))
        cases3.score(HOLDERS['ECON.03'])
        self.assertEqual(text(score(original(survey('replay:replay:Target0')))), before)
        self.assertNotIn('_cases3', (HERE / '_frozen/export89.py').read_text(encoding='utf-8'))


class Sources(unittest.TestCase):
    def test_the_package_and_the_catalog_are_what_the_script_builds(self):
        done = subprocess.run([sys.executable, str(ROOT / 'scripts/cases-3/build_scorer.py'), '--check'], capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stderr + done.stdout)

    def test_each_check_of_the_build_stops_on_what_it_is_for(self):
        script = build_script()
        checks, pairs, load = script.checks, script.pairs, script.load
        good = [load(f) for f in (script.BUILT, script.CATALOG, script.ACROSS)]
        broken = lambda change: [change(*(copy := json.loads(json.dumps(good)))), copy][1]

        def stops(change, words, bank=BANK):
            with self.assertRaises(SystemExit) as stopped:
                checks.run(*broken(change), bank, script.need)
            self.assertIn(words, str(stopped.exception))
        belief = lambda t, p, k: t['profiles'][p]['beliefs'][k]
        checks.run(*good, BANK, script.need)
        stops(lambda t, c, a: [b.update(support=[[['S5a.a/Common/1', ['open']]]]) for b in t['profiles']['AUTH.CIV']['beliefs'].values() if b['role'] == 'defining'], 'fewer than three questions')
        stops(lambda t, c, a: belief(t, 'AUTH.ABS', 'ABS.1')['oppose'].append([['S5b.b/Common/1', ['hereditary']]]), 'counts for one defining belief and against one')
        stops(lambda t, c, a: a['incompatible'].append(['AUTH.SUB', 'OUT.15', 'Made up.', ['S1.a/Common/1']]), 'no answer is behind')
        stops(lambda t, c, a: None, 'no rule across profiles reads', {**BANK, 'NEW/made-up': BANK['S1.a/Common/1']})
        stops(lambda t, c, a: belief(t, 'AUTH.ABS', 'ABS.5').update({s: belief(t, 'AUTH.ABS', 'ABS.1')[s] for s in ('support', 'oppose')}), 'exactly the same answers')
        stops(lambda t, c, a: c['rules']['AUTH.CL']['ECON.02.571'].pop('alone'), 'ticked alone')
        stops(lambda t, c, a: c['rules']['OUT.04']['OUT.04.353'].pop('unless'), 'anything but this answer')
        stops(lambda t, c, a: c['rules']['CULT.08']['CULT.08.659']['unless']['oppose'].reverse(), 'anything but this answer')
        # A belief that no longer contradicts another takes its pairs off the generated list, and the build says so.
        tables, _, across = broken(lambda t, c, a: [b.update(support=[], oppose=[]) for b in t['profiles']['AUTH.ABS']['beliefs'].values()])
        with self.assertRaises(SystemExit) as stopped:
            pairs.assembled(tables['profiles'], across, BANK, script.need)
        self.assertIn('no answer now separates', str(stopped.exception))
        self.assertEqual(pairs.assembled(good[0]['profiles'], good[2], BANK, script.need), good[2]['incompatible'])

    def test_a_shared_belief_is_written_once(self):
        script = build_script()
        profiles, shared = script.load(script.HERE / 'profiles.json'), script.load(script.HERE / 'beliefs.json')
        # A second copy of the same answers in another profile stops the build.
        profiles['AUTH.ABS']['beliefs']['ABS.1'] = {**{k: v for k, v in profiles['AUTH.ABS']['beliefs']['ABS.1'].items() if k != 'shared'}, **shared['monarch']}
        original = script.load
        script.load = lambda path: {'profiles.json': profiles, 'beliefs.json': shared}.get(path.name) or original(path)
        with self.assertRaises(SystemExit) as stopped:
            script.written()
        self.assertIn('Put it in beliefs.json once', str(stopped.exception))

    def test_approved_sentences_go_to_the_right_place(self):
        sys.path.insert(0, str(ROOT / 'scripts/cases-3'))
        from apply_sentences import apply
        fresh = lambda: [json.loads((ROOT / 'scripts/cases-3' / f).read_text(encoding='utf-8')) for f in ('profiles.json', 'beliefs.json')]
        entry = lambda p, k, new: {'profile': p, 'id': k, 'new': new}
        profiles, shared = fresh()
        refused, gone, changed, also = apply([entry('AUTH.ABS', 'ABS.1', 'Made up.'), entry('AUTH.ABS', 'ABS.2', 'Also made up.'), entry('AUTH.ABS', 'ABS.99', 'Nowhere.')], profiles, shared)
        self.assertEqual((refused, gone, changed, also), ([], ['AUTH.ABS ABS.99: Nowhere.'], 2, ['monarch: also changes AUTH.CM CM.1']))
        self.assertEqual((shared['monarch']['claim'], profiles['AUTH.ABS']['beliefs']['ABS.2']['claim']), ('Made up.', 'Also made up.'))
        self.assertNotIn('claim', profiles['AUTH.ABS']['beliefs']['ABS.1'])
        profiles, shared = fresh()
        refused, *_ = apply([entry('AUTH.ABS', 'ABS.1', 'One.'), entry('AUTH.CM', 'CM.1', 'Another.'), entry('AUTH.ABS', 'ABS.2', 'Third.')], profiles, shared)
        self.assertEqual((len(refused), [profiles, shared]), (1, fresh()))   # and nothing changed

    def test_a_usual_case_is_not_required_in_the_other_two_modes(self):
        from d8_runtime._cases3 import export89
        default = export89.MODE
        self.assertEqual(default, 'irreducible-plus-evidence')
        restraint = {'W2b.a/Common/1': 'sd', 'W2b.c/P87/purposes': 'us_only', 'W2b.c/D07e/threshold': 'sa', 'W2b.a/Common/2': 'sd', 'W2a.b/Common/1': 'no_commitment', 'W2b.a/Cases/1': 'd'}

        def grades(answers):
            rows = []
            for export89.MODE in export89.MODES:
                row = export89.evaluate89(answers)['AUTH.RES']
                rows.append((row['grade'], row['unsettled'], row['against']))
            return rows
        try:
            self.assertEqual(grades(restraint), [('full', [], [])] * 3)
            # Striking first is a case. It takes the match away when every belief is required, and is only named otherwise.
            strict, *others = grades({**restraint, 'W2b.a/Common/2': 'a'})
            self.assertIn(strict[0], ('shared', 'hidden'))
            self.assertEqual(others, [('full', [], ['RES.2'])] * 2)
            strict, *others = grades({k: v for k, v in restraint.items() if k != 'W2b.a/Common/2'})
            self.assertEqual((strict[1], others), (['RES.2'], [('full', [], [])] * 2))
            # The threshold for force is not a case. Rejecting it takes the match away in every mode.
            for grade, *_ in grades({**restraint, 'W2b.c/D07e/threshold': 'sd'}):
                self.assertIn(grade, ('shared', 'hidden'))
        finally:
            export89.MODE = default

    def test_the_written_rules_are_what_the_scorer_runs(self):
        done = subprocess.run([sys.executable, str(ROOT / 'scripts/cases-3/profile_rules.py'), '--check'], capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stderr)

    def test_no_rule_reads_an_answer_the_survey_does_not_have(self):
        script = build_script()
        headings, build = script.load(script.HERE / 'headings.json'), lambda profiles, bank: script.compiled(profiles, bank, headings, 'by-kind')
        build(PROFILES, BANK)
        # An answer that goes from the bank, or a code that never was in it, stops the build.
        for slot, code in (('S5a.b/Common/1', 'hard_to_beat'), ('NEW/leaving-religion', 'theirs'), ('NEW/guaranteed-services', 'routine')):
            with self.assertRaises(SystemExit):
                build(PROFILES, {**BANK, slot: {**BANK[slot], 'ids': [c for c in BANK[slot]['ids'] if c != code]}})
        with self.assertRaises(SystemExit):
            script.parse('PH-01/Common/1 = most', BANK, 'a rule')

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
        # It has two irreducible beliefs. With one of them open, as much is open as supported, and that is no match for any profile.
        self.assertEqual(grade('OUT.09', {**root, 'PH-07/D07k/continuity': 'n'}), 'shared')
        right = {'BE-07/Common/1': 'c', 'BE-08/Common/1': 'broad', 'BE-18/Repair/LargeMigration': 'a', 'S3.e/Common/1': 'a', 'SO-08/D07b/general': 'harsher',
                 'G6.a/Common/1': 'a', 'G6.a/Common/3': 'a', 'G6.c/D07e/will': 'a', 'S5a.a/Common/1': 'open', 'S5a.c/Common/1': 'transfer', 'BE-17/Common/1': 'sd'}
        self.assertEqual(grade('SOC.03', right), 'full')
        # A fascist rejects elections. A mainstream conservative does not set ordinary people against a corrupt elite.
        self.assertIn(grade('SOC.03', {**right, 'S5a.a/Common/1': 'monopoly', 'S5a.c/Common/1': 'block'}), ('shared', 'hidden'))
        self.assertIn(grade('SOC.03', {**right, 'G6.a/Common/1': 'd', 'G6.a/Common/3': 'd'}), ('shared', 'hidden'))

    def test_the_published_catalog_reads_only_real_answers(self):
        catalog = json.loads((ROOT / 'src/lib/d8/cases-3-catalog.json').read_text(encoding='utf-8'))
        self.assertEqual(len(catalog['names']), 83)
        self.assertEqual(sum(map(len, catalog["rules"].values())), 1233)
        for rules in catalog['rules'].values():
            for rule, row in rules.items():
                for side in ('support', 'oppose'):
                    for group in row[side]:
                        for slot, codes in group:
                            self.assertIn(slot, ASKED, rule)
                            self.assertLessEqual(set(codes), set(ASKED[slot]['ids']), (rule, slot))

    def test_no_rule_reads_an_answer_that_takes_no_position(self):
        """Neutral, "something else", "another …", "it depends" and "no preference" count for nothing."""
        from ._cases3.answers import quiet
        catalog = json.loads((ROOT / 'src/lib/d8/cases-3-catalog.json').read_text(encoding='utf-8'))
        read = {(slot, code) for rules in catalog['rules'].values() for row in rules.values() for side in ('support', 'oppose')
                for group in row[side] for slot, codes in group for code in codes}
        silent = {(slot, code) for slot, q in BANK.items() for code in q['ids'] if not quiet({slot: [code] if q['multi'] else code})}
        self.assertEqual(read & silent, set())
        # Every answer with such a label is either silent or listed here because it says something definite.
        loose = re.compile(r'something else$|someone else$|another |other$|it (should )?depends|neutral$|neither agree|i have no|no general rule|i don.t favor', re.I)
        definite = {(s, c) for s, q in BANK.items() for c in q['ids'] if loose.match(q['options'][c])} - silent
        self.assertEqual(definite, {('S5a.c/Common/1', 'veto'), ('S5a.d/Common/1', 'other'), ('S5b.c/D08/royal', 'other'), ('G3.a/Common/1', '4'), ('C8.a/Explore/1', 'inapplicable'), ('NEW/districts-pair/a', 'no_party'), ('NEW/districts-pair/b', 'no_party')})

    def test_an_answer_without_a_position_scores_as_a_skip(self):
        from ._cases3.answers import quiet
        # "Another arrangement" can open a follow-up, and that one counts.
        opens = {x['id'] for q in BANK.values() for group in q.get('when') or [] for x in group}
        for p, sheet in list(HOLDERS.items())[::8]:
            for slot in [s for s in sheet if s not in opens]:
                silent = [c for c in BANK[slot]['ids'] if not BANK[slot]['multi'] and not quiet({slot: c})]
                for code in silent:
                    self.assertEqual(text(cases3.score({**sheet, slot: code})), text(cases3.score({**sheet, slot: 'skip'})), (p, slot, code))
        self.assertEqual(quiet({'EC-24/Common/1': ['elected', 'other'], 'EC-01/Common/1': 'allow', 'BE-09/Common/1': 'other', 'T1': 'skip'}),
                         {'EC-24/Common/1': ['elected'], 'EC-01/Common/1': 'allow', 'BE-09/Common/1': 'other'})

    def test_one_profile_was_added_and_every_ordinary_one_rests_on_three_questions(self):
        from ._frozen._model import TABLES as OLD
        self.assertEqual(set(PROFILES), {*OLD['candidate.P'], 'AUTH.NS'})
        rules = json.loads((ROOT / 'scripts/cases-3/profile-rules.json').read_text(encoding='utf-8'))['profiles']
        for p in rules:
            if p['kind'] != 'Finding':
                self.assertGreaterEqual(p['counts']['questions_that_can_count'], 3, p['name'])


class Behavior(unittest.TestCase):
    def test_every_survey_scores_83_profiles(self):
        for sheet in HOLDERS.values():
            self.assertEqual(len(grades(sheet)), 83)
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

    def test_what_the_quarter_of_common_beliefs_is_counted_over(self):
        """Ten common beliefs, two supported, one opposed, one shown and skipped, six never shown."""
        from unittest.mock import patch
        from ._cases3 import export89 as scorer
        belief = lambda role, slot, **more: dict(role=role, strength='full', support=[[[slot, ['a']]]], oppose=[[[slot, ['d']]]], **more)
        beliefs = {'core': belief('defining', 'core', kind='irreducible'), **{f'c{i}': belief('common', f'c{i}') for i in range(10)}}
        given = {'core': 'a', 'c0': 'a', 'c1': 'a', 'c2': 'd'}
        def grade(answers, of='all', for_all=False, tradition=True):
            with patch.object(scorer, 'QUARTER_OF', of), patch.object(scorer, 'FOR_ALL', for_all), patch.dict(scorer.TABLES['headings'], {k: 'x' for k in beliefs}):
                return scorer.score(dict(beliefs=beliefs, headings=['x'], tradition=tradition), answers, {**answers, 'c3': 'skip'})['grade']
        self.assertEqual([grade(given, of) for of in scorer.QUARTERS], ['shared', 'full', 'full'])
        # The 60 percent is the same under each, and a profile that is not a tradition meets it only when the setting says so.
        against = {**given, 'c1': 'd'}
        self.assertEqual([grade(against, of) for of in scorer.QUARTERS], ['shared'] * 3)
        self.assertEqual([grade(a, for_all=f, tradition=False) for a, f in ((against, False), (against, True), (given, True), ({'core': 'a'}, True))], ['full', 'qualified', 'full', 'full'])

    def test_speech_cases_may_both_be_skipped(self):
        for a in ('skip', 'unsure', None):
            base = dict(HOLDERS['AUTH.CIV'])
            for slot in ('S2.a/Common/1', 'S2.a/D07e/regeneration'):
                base.pop(slot, None)
                if a:
                    base[slot] = a
            self.assertEqual(len(grades(base)), 83)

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

    def test_an_everyday_answer_does_not_stand_for_a_defining_belief(self):
        """Stopping a speaker only for danger says nothing about unpopular views. Accepting two votes against the US denies self-rule."""
        civil = {**HOLDERS['AUTH.CIV'], 'S2.a/Common/1': 'safety_only'}
        self.assertEqual(grades({**civil, 'S2.a/Clarify/1': 'a'})['AUTH.CIV'], 'full')
        self.assertEqual(grades({**civil, 'S2.a/Clarify/1': 'n'})['AUTH.CIV'], 'hidden')
        nation = {**HOLDERS['CULT.04'], 'W1.a/Common/1': 'a'}
        self.assertIn(grades({**nation, 'W1.a/Explore/1': 'd'})['CULT.04'], ('full', 'qualified'))
        self.assertEqual(grades({**nation, 'W1.a/Explore/1': 'a'})['CULT.04'], 'shared')

    def test_the_entries_first_held_back(self):
        """Ranking family or faith above the country goes against fascism. Ranking them level does not. Two more answers show the racism finding."""
        read = lambda p, rule, answers: [e['value'] for e in cases3.score(answers)[p]['evidence'] if e['claim'] == rule]
        for slot, above in (('C8.a/Common/1', 'family'), ('C8.a/Explore/1', 'religion')):
            self.assertEqual(read('AUTH.FAS', 'FAS.1', {slot: above}), [-100.0], slot)
            self.assertEqual(read('AUTH.FAS', 'FAS.1', {slot: 'equal'}), [], slot)
        keep = {'PH-07/Common/2': 'replace', 'PH-07/Repair/family': 'reform', 'PH-07/Repair/religion': 'reform', 'PH-07/Repair/local-community': 'unchanged'}
        self.assertEqual(read('CULT.01', 'CULT.01.316', keep), [])   # replacing public schools alone
        self.assertEqual({v > 0 for v in read('CULT.01', 'CULT.01.316', {**keep, 'PH-07/Common/2': 'reform'})}, {True})
        self.assertEqual({v > 0 for v in read('CULT.01', 'CULT.01.316', {**keep, 'PH-07/Repair/family': 'replace'})}, {False})
        # The police question counts only beside denying that everyone has equal worth, so it never shows the finding alone (RAC-1).
        unequal = {'BE-16/Common/1': 'd'}
        for answers, grade in (({'BE-16/D07b/principle': ['race']}, 'scoped'), ({'BE-16/D07b/principle': ['sex']}, 'hidden'), ({'C4a.b/Explore/1': 'd'}, 'hidden'),
                               ({**unequal, 'C4a.b/Common/1': 'a', 'C4a.b/Explore/1': 'd'}, 'scoped'), ({**unequal, 'C4a.b/Common/1': 'a', 'C4a.b/Explore/1': 'a'}, 'hidden')):
            self.assertEqual(grades(answers)['AUTH.RAC'], grade, answers)

    def test_some_practices_are_not_an_earlier_order(self):
        # The approved description's own example is the French royalists, who wanted an earlier system of government back.
        # So going back to the basic way of life OR the basic system of government is the view. "Some practices" in both is not.
        for life, government, matches in (('restore', 'restore', True), ('restore', 'recover', True), ('recover', 'restore', True),
                                          ('recover', 'recover', False), ('build', 'build', False), ('build', 'recover', False)):
            grade = grades({**HOLDERS['OUT.11'], 'PH-06/Common/1': life, 'PH-06/Clarify/1': government})['OUT.11']
            self.assertEqual(grade in ('full', 'qualified'), matches, (life, government, grade))

    def test_an_answer_counts_only_for_the_belief_it_states(self):
        held = lambda p, rule, answers: [e['value'] for e in cases3.score(answers)[p]['evidence'] if e['claim'] == rule]
        for p, rule, slot, says, says_not in (
                ('ECON.10', 'ECON.10.920', 'EC-01/Common/1', 'allow', 'allow_not'), ('ECON.13', 'ECON.13.1053', 'EC-01/Common/4', 'allow', 'allow_not'),
                ('AUTH.CON', 'CON.majority', 'G6.c/Common/1', 'limited', 'compromise'), ('AUTH.MOR', 'MOR.2', 'S4.b/Common/1', 'sufficient', 'relevant'),
                ('AUTH.RES', 'RES.purposes', 'W2b.c/P87/purposes', 'us_only', 'never'), ('ECON.09', 'ECON.09.884', 'EC-15/D07b/size-breakup', 'a', 'n')):
            self.assertTrue(held(p, rule, {slot: says}), (rule, says))
            self.assertEqual(held(p, rule, {slot: says_not}), [], (rule, says_not))
        # Counting immorality, but not as enough, is part of legal moralism and not the whole of it.
        self.assertEqual(grades({**HOLDERS['AUTH.MOR'], 'S4.b/Common/1': 'relevant'})['AUTH.MOR'], 'shared')

    def test_restricted_ballot_access_is_never_opposition(self):
        slot = 'S5a.a/Common/1'
        for name in list(GOLDEN['sets'])[:12]:
            answers = {s: v for s, v in survey(name).items() if s in ASKED and (v in ('skip', 'unsure')
                       or set(v if isinstance(v, list) else [v]) <= set(ASKED[s]['ids']) and isinstance(v, list) == (ASKED[s]['mode'] == 'multi'))}
            neutral, limited = grades({**answers, slot: 'unsure'}), grades({**answers, slot: 'restricted'})
            for p in DEMOCRATIC:
                self.assertGreaterEqual(RANK.index(LETTER[limited[p]]), RANK.index(LETTER[neutral[p]]), (name, p))

    def test_the_two_duty_cases_count_against_only_together(self):
        college, lawyer = 'S1.e/D07i/public-duty', 'NEW/tenant-lawyer'
        says = lambda a, b: sorted({e['value'] > 0 for e in cases3.score({college: a, lawyer: b})['AUTH.SL']['evidence'] if e['slot'] in (college, lawyer)})
        self.assertEqual([says('a', 'd'), says('d', 'a'), says('sd', 'd'), says('d', 'skip'), says('d', 'n'), says('n', 'n')], [[True], [True], [False], [], [], []])

    def test_the_scorer_leaves_out_a_closed_follow_up(self):
        """At the scorer itself, whatever the web server sent."""
        one_party = {'S5a.a/Common/1': 'monopoly', 'S5a.d/D07b/one-party': 'a'}
        self.assertEqual(text(cases3.score({**one_party, 'S5a.a/D08b/rivals': 'yes'})), text(cases3.score(one_party)))
        sys.path.insert(0, str(ROOT / 'scripts/cases-3'))
        from route import Survey
        path, tried = Survey.built(), 0
        for sheet in HOLDERS.values():
            full = {**{s: BANK[s]['ids'][:1] if BANK[s]['multi'] else BANK[s]['ids'][0] for s in BANK}, **sheet}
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
        # Stronger restorative answers are not weaker.
        repair = {'O5.b/Common/1': 'own_aim', 'O5.a/Common/2': 'sd'}
        for owner in ('voluntary', 'decides'):
            for offender in ('voluntary', 'required'):
                self.assertEqual(cases3.score({**repair, 'O5.c/Common/1': owner, 'O5.c/Clarify/1': offender})['AUTH.REST']['grade'], 'full', (owner, offender))
        # All three defining beliefs make Populism a full match, and one left open a qualified one.
        people = {'G6.a/Common/1': 'sa', 'G6.a/Common/2': 'sa', 'G6.a/Common/3': 'sa', 'G6.b/D07b/one-will': 'sa', 'G6.c/D07e/will': 'sa'}
        self.assertEqual(cases3.score(people)['AUTH.POP']['grade'], 'full')
        self.assertEqual(cases3.score({**people, 'G6.c/D07e/will': 'skip'})['AUTH.POP']['grade'], 'qualified')

    def test_ownership_rows_read_ban_against_any_allow(self):
        row, base = 'EC-01/Common/1', HOLDERS['ECON.12']
        same = [cases3.score({**base, row: c}) for c in ('allow_not', 'allow')]
        # Only these tell them apart: putting up with outside owners is not accepting them.
        for p in same[0]:
            if p not in ('ECON.01', 'ECON.06', 'ECON.07', 'ECON.10', 'ECON.11', 'ECON.12', 'AUTH.CL', 'CULT.02'):
                self.assertEqual(text(same[0][p]), text(same[1][p]), p)
        # Banning common ownership is a no to a view that needs it. Putting up with it says nothing.
        common = lambda c: {e['value'] for e in cases3.score({'NEW/owners-common': c})['ECON.10']['evidence'] if e['claim'] == 'ECON.10.918'}
        self.assertEqual([common(c) for c in ('glad', 'allow', 'ban')], [set(), set(), {-100.0}])

    def test_an_empty_box_is_a_no_only_beside_a_real_one(self):
        land = lambda *boxes: {e['value'] for e in cases3.score({'EC-06/Common/1': list(boxes)})['ECON.06']['evidence'] if e['claim'] == 'ECON.06.744'}
        self.assertEqual(land('2'), {-100.0})      # private use only: "shared by a local community" was left empty
        self.assertEqual(land('2', '4'), set())
        self.assertEqual(land('6'), {100.0})       # "No one should own land"
        self.assertEqual(land('2', '5'), set())    # "another kind" could be the shared one
        self.assertEqual(land('5'), set())

    def test_no_party_says_nothing(self):
        a, b = 'NEW/districts-pair/a', 'NEW/districts-pair/b'
        for base in list(HOLDERS.values())[::16]:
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
