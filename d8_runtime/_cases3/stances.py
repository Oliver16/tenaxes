"""Grade the issue stances (stances.json, built by scripts/cases-3/stances.py) by the rules in export89.py.

A stance is graded as a profile that is not a tradition: its common beliefs are shown on the card and never move its grade, whatever the
settings say about other profiles. A finding has no grade. It reads single answers and says what they say."""
from inspect import signature
import json
from pathlib import Path

from . import export89
from .answers import offered, quiet

STANCES = json.loads(Path(__file__).with_name('stances.json').read_text(encoding='utf-8'))
export89.TABLES['headings'] = {**STANCES['headings'], **export89.TABLES['headings']}
# The next round of the scorer also hands `score` the questions the survey put to this person.
WITH_SHOWN = len(signature(export89.score).parameters) > 2
GRADE = ('grade', 'baseline', 'policy', 'eligible', 'publishable', 'display')


def graded(stance, answers, shown):
    score = lambda profile: export89.score(profile, answers, *([shown] if WITH_SHOWN else []))
    alone = score({**stance, 'beliefs': {k: b for k, b in stance['beliefs'].items() if b['role'] != 'common'}})
    return {**score(stance), **{k: alone[k] for k in GRADE}}


def finding(stance, answers):
    """One line can need several answers, and two lines can read one question. So each question is listed once, and counts as met with its line."""
    row = export89.finding(stance['finding'], answers)
    for field in row['fields'].values():
        once = {}
        for e in field['evidence']:
            once[e['slot']] = {**e, 'met': e['met'] or once.get(e['slot'], e)['met']}
        field['evidence'] = list(once.values())
    return row


def evaluate(given):
    shown = offered(given, export89.TABLES['when'], export89.TABLES['sources'])
    answers = quiet(shown, export89.TABLES['exclusive'])
    return {name: finding(s, answers) if 'finding' in s else graded(s, answers, shown) for name, s in STANCES['profiles'].items()}


def everything(given):
    """What the edition returns: the 82 profiles, then the issue stances. Neither reads the other."""
    return {**export89.evaluate89(given), **evaluate(given)}
