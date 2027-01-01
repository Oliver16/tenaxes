"""The second scorer package: same results as the frozen one until its delta says otherwise."""
import importlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

import d8_runtime
from . import _Edition, _cases_2_answers, _cases_2_schema, _cases_3_scorer, score
from .test_freeze import answer_sets, text

ROOT = Path(__file__).parents[1]
PACKAGE = ROOT / 'd8_runtime/_cases3'
# A later edition that still asks the cases-2 questions.
REHEARSAL = {'cases-3': _Edition(True, _cases_2_schema, _cases_2_answers, _cases_3_scorer)}


def build(out, delta=None):
    command = [sys.executable, str(ROOT / 'scripts/build-d8-cases3-scorer.py'), str(out)]
    if delta is not None:
        path = Path(out).with_suffix('.json')
        path.write_text(json.dumps(delta), encoding='utf-8')
        command.append(str(path))
    return subprocess.run(command, capture_output=True, text=True)


def contents(folder):
    return {p.name: p.read_bytes() for p in Path(folder).iterdir() if p.is_file()}


class Cases3ScorerTests(unittest.TestCase):
    def test_the_package_is_what_the_script_builds(self):
        with tempfile.TemporaryDirectory() as folder:
            result = build(Path(folder) / 'built')
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(contents(Path(folder) / 'built'), contents(PACKAGE))

    def test_no_released_edition_uses_it(self):
        # cases-3 is registered without a scorer, and refuses to score, until this package is joined to it.
        with self.assertRaises(NotImplementedError):
            score({}, 'cases-3')
        self.assertTrue(all(e.scorer is d8_runtime._frozen_scorer
                            for name, e in d8_runtime._EDITIONS.items() if name != 'cases-3'))

    def test_an_empty_delta_scores_every_golden_set_identically(self):
        delta = json.loads((ROOT / 'scripts/cases-3/scorer-delta.json').read_text(encoding='utf-8'))
        if any(delta.values()):
            self.skipTest('The delta has changes. Compare against an empty build instead.')
        with patch.dict(d8_runtime._EDITIONS, REHEARSAL):
            self.assertIsNot(_cases_3_scorer(), d8_runtime._frozen_scorer())
            for name, on, answers in answer_sets():
                if on != 'earlier':
                    self.assertEqual(text(score(answers, 'cases-3')), text(score(answers, 'cases-2')), name)

    def test_a_delta_changes_the_rule_in_every_table_and_refuses_what_it_cannot_apply(self):
        slot = 'S5a.b/Common/1'
        options = {slot: {'mode': 'single', 'options': {'fair': '', 'hard_to_beat': '', 'closed': ''}}}
        nominal = 'S5a.a/Common/1=nominal'
        shut = f'{slot}=hard_to_beat|closed'
        rules = {
            'EA.2': {'positive': f'{shut} OR {nominal} OR S5a.c/Common/1=veto|block'},
            'RD.1': {'negative': f'S5a.a/Common/1=nominal|monopoly OR {shut}'},
        }
        answers = {'S5a.a/Common/1': 'open', slot: 'hard_to_beat', 'S5a.c/Common/1': 'transfer', 'G5.a/Common/1': 'advisory'}
        with tempfile.TemporaryDirectory() as folder:
            result = build(Path(folder) / 'trial_scorer', {'options': options, 'rules': rules, 'code': {}})
            self.assertEqual(result.returncode, 0, result.stderr)
            sys.path.insert(0, folder)
            try:
                evaluate = importlib.import_module('trial_scorer.export89').evaluate89
            finally:
                sys.path.remove(folder)
            today = score({**answers, slot: 'tilted'}, 'cases-2')
            self.assertEqual([today[p]['grade'] for p in ('AUTH.EA', 'AUTH.RD')], ['full', 'full'])
            trial = evaluate(answers)
            self.assertEqual([trial[p]['grade'] for p in ('AUTH.EA', 'AUTH.RD')], ['full', 'shared'])
            self.assertEqual(len(trial), 82)
            empty = {'options': {}, 'rules': {}, 'code': {}}
            for bad in (
                {**empty, 'required': {}},
                {**empty, 'rules': {'NOT.1': {'positive': nominal}}},
                {**empty, 'rules': {'RD.1': {'negative': slot + '=invented'}}},
                {**empty, 'options': {'NEW/home-buyers': {'mode': 'single', 'options': {'a': ''}}}},
                {**empty, 'code': {'engine.py': [['no such text', '']]}},
            ):
                result = build(Path(folder) / 'refused', bad)
                self.assertNotEqual(result.returncode, 0, bad)
                self.assertIn('Stopped:', result.stderr)


if __name__ == '__main__':
    unittest.main()
