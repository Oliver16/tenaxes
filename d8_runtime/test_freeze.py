"""Golden scores. Released editions must keep giving the same bytes for the same answers.

The answer sets and expected values are in src/lib/d8/freeze (see its README). A failure here means that a saved
result would be scored differently today. Re-record only when that is the intention.
"""
from hashlib import sha256
import gzip
import json
import os
from pathlib import Path
import unittest

from . import score

FREEZE = Path(__file__).parents[1] / 'src/lib/d8/freeze'
RECORD = os.environ.get('D8_FREEZE_RECORD') == '1'
LETTER = {'full': 'F', 'qualified': 'Q', 'scoped': 'N', 'shared': 's', 'hidden': '-'}
# The results-view tests need complete score records, so these sets keep theirs in full.
VIEWED = (
    'replay:Target0', 'replay:Last12', 'plan:template/L', 'plan:noise5/L4', 'conflict:AUTH.DD+AUTH.RD',
    'conflict:AUTH.THEO+ECON.10', 'earlier/sample', 'earlier/all-random', 'earlier/plan:noise5/L2',
    'aimed:AUTH.PAT:support', 'aimed:AUTH.PH:support', 'aimed:ECON.03:support', 'sparse:2', 'sparse:3',
)


def answer_sets():
    data = json.loads((FREEZE / 'inputs.json').read_text(encoding='utf-8'))
    place = {c: i for i, c in enumerate(data['alphabet'])}
    slots = list(data['answers'].items())
    for name, on, row in data['sets']:
        answers = {}
        for (slot, seen), mark in zip(slots, row):
            if mark != '.':
                raw = seen[place[mark]]
                answers[slot] = raw[1:] if raw.startswith('=') else raw.split('|')
        yield name, on, answers


def text(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'), allow_nan=False)


def fingerprint(scores):
    return [sha256(text(scores).encode()).hexdigest()[:20], ''.join(LETTER[r['grade']] for r in scores.values())]


class FreezeTests(unittest.TestCase):
    maxDiff = None

    def test_released_editions_keep_their_scores(self):
        actual, kept, names = {}, {}, None
        for name, on, answers in answer_sets():
            row = actual[name] = {}
            if on != 'cases-2':
                scores = score(answers)
                row['original'] = fingerprint(scores)
                self.assertEqual(fingerprint(score(answers, 'cases-1')), row['original'], name)
            if on != 'earlier':
                scores = score(answers, 'cases-2')
                row['cases-2'] = fingerprint(scores)
            self.assertIn(names, (None, list(scores)))
            names = list(scores)
            if name in VIEWED:
                kept[name] = scores
        self.assertEqual(len(names), 82)
        self.assertEqual(set(kept), set(VIEWED))
        if RECORD:
            lines = ',\n'.join(json.dumps(k) + ':' + text(v) for k, v in actual.items())
            (FREEZE / 'scores.json').write_text(
                '{\n"profiles":' + text(names) + ',\n"sets":{\n' + lines + '\n}\n}\n', encoding='utf-8')
            (FREEZE / 'view-scores.json.gz').write_bytes(gzip.compress(text(kept).encode(), 9, mtime=0))
            return
        expected = json.loads((FREEZE / 'scores.json').read_text(encoding='utf-8'))
        self.assertEqual(names, expected['profiles'])
        self.assertEqual(list(actual), list(expected['sets']))
        for name, row in expected['sets'].items():
            self.assertEqual(actual[name], row, name)
        self.assertEqual(json.loads(gzip.decompress((FREEZE / 'view-scores.json.gz').read_bytes())), json.loads(text(kept)))


if __name__ == '__main__':
    unittest.main()
