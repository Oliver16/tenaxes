"""Production entry point for already routed Draft 08.9 answers."""
from functools import cache
import json
from pathlib import Path
from threading import RLock
from typing import Callable, NamedTuple
from ._frozen.export89 import evaluate89
from ._frozen.engine import q
from ._frozen.run83 import items

VERSION = '08.9'
_GUARD = RLock()
_SCHEMA = {t['slot']: (t['multi'], frozenset(t['options']),
                       frozenset(items.get(int(n), {}).get('exclusive') or []))
           for n, t in q.items()}


@cache
def _cases_2_schema():
    with Path(__file__).with_name('cases-2-additions.json').open(encoding='utf-8') as source:
        additions = json.load(source)
    with Path(__file__).with_name('cases-2-option-extensions.json').open(encoding='utf-8') as source:
        extensions = json.load(source)
    with Path(__file__).with_name('cases-2-retired.json').open(encoding='utf-8') as source:
        retired = frozenset(json.load(source))
    schema = {**_SCHEMA, **{
        slot: (q['multi'], frozenset(q['options']), frozenset(q['exclusive']))
        for slot, q in additions.items()
    }}
    for slot, options in extensions.items():
        multi, allowed, exclusive = schema[slot]
        schema[slot] = multi, allowed.union(options), exclusive
    return {slot: definition for slot, definition in schema.items() if slot not in retired}


def _cases_2_answers(answers):
    """Only frozen response codes enter the frozen scorer.

    Edition-specific choices are used by the separate, qualitative result
    readings.
    """
    frozen = {}
    for slot, answer in answers.items():
        if slot not in _SCHEMA:
            continue
        # Only the collective-title checks use this slot. Both alternatives
        # specify private title. Preserve the actual choice in the band and
        # never infer support for nonworking investors on other questions.
        if slot == 'EC-02/D08b/title' and answer in ('working', 'private'):
            answer = 'investors'
        allowed = _SCHEMA[slot][1]
        if isinstance(answer, list):
            answer = [code for code in answer if code in allowed]
        if answer and (isinstance(answer, list) or answer in allowed or answer in ('skip', 'unsure')):
            frozen[slot] = answer
    return frozen


def _frozen_scorer():
    return evaluate89


@cache
def _cases_3_scorer():
    """Loaded on first use, so no released edition pays for the second model file."""
    from ._cases3.export89 import evaluate89 as evaluate
    return evaluate


@cache
def _cases_3_schema():
    with Path(__file__).with_name('cases-3-bank.json').open(encoding='utf-8') as source:
        bank = json.load(source)['questions']
    return {slot: (q['multi'], frozenset(q['options']), frozenset(q['exclusive']), q.get('apart', ()))
            for slot, q in bank.items()}


def _no_answers(answers):
    return answers


def _no_scorer():
    # An older scorer would read new answers by their old meaning. Saving fails instead, and the draft is kept.
    raise NotImplementedError('cases-3 has no scorer yet')


class _Edition(NamedTuple):
    modular: bool  # its answers come with one of the 128 module orders
    schema: Callable[[], dict]  # slot -> (multi, allowed codes, exclusive codes[, pairs kept apart])
    prepare: Callable[[dict], dict]  # valid answers -> what the scorer reads
    scorer: Callable[[], Callable]  # -> the package's evaluate89


_FIXED = _Edition(False, lambda: _SCHEMA, lambda answers: answers, _frozen_scorer)
# Matches src/lib/d8/editions.ts. The original edition has no marker.
# SEAM cases-3 scorer: cases-3 answers are checked, but not scored, until claude/cases-3-scorer is joined.
# Replace _no_answers and _no_scorer in its row with that branch's own.
_EDITIONS = {
    None: _FIXED,
    'cases-1': _FIXED,
    'cases-2': _Edition(True, _cases_2_schema, _cases_2_answers, _frozen_scorer),
    'cases-3': _Edition(True, _cases_3_schema, _no_answers, _no_scorer),
}
EDITIONS = frozenset(edition for edition in _EDITIONS if edition)


def _edition(edition):
    if edition is not None and (not isinstance(edition, str) or edition not in _EDITIONS):
        raise ValueError('Unrecognized survey edition')
    return _EDITIONS[edition]


def is_modular(edition):
    return _edition(edition).modular


def validate(answers, edition=None):
    """Check each supplied slot without fabricating unasked or pilot responses."""
    schema = _edition(edition).schema()
    if not isinstance(answers, dict) or len(answers) > len(schema):
        raise ValueError('Expected a slot-keyed answer object')
    for slot, value in answers.items():
        if slot not in schema:
            raise ValueError('Unrecognized answer slot')
        if value in ('skip', 'unsure'):
            continue
        multi, allowed, exclusive, *apart = schema[slot]
        if multi:
            if (not isinstance(value, list) or not 0 < len(value) <= len(allowed)
                    or any(not isinstance(x, str) or x not in allowed for x in value)
                    or len(set(value)) != len(value)
                    or len(value) > 1 and exclusive.intersection(value)
                    or any(set(pair) <= set(value) for pairs in apart for pair in pairs)):
                raise ValueError(f'Invalid selection for {slot}')
        elif not isinstance(value, str) or value not in allowed:
            raise ValueError(f'Invalid option for {slot}')


def score(answers, edition=None):
    """Score supplied routed slots, including historical partial records.

    The upstream bank must enforce route eligibility before this call. The
    engine captures intermediate evidence with a temporary module patch, so
    concurrent calls within a worker must not overlap.
    """
    validate(answers, edition)
    record = _edition(edition)
    answers, evaluate = record.prepare(answers), record.scorer()
    with _GUARD:
        return evaluate(answers)


__all__ = ['score', 'validate', 'is_modular', 'VERSION', 'EDITIONS']
