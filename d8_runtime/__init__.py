"""Production entry point for already routed Draft 08.9 answers."""
from functools import cache
import json
from pathlib import Path
from threading import RLock
from ._frozen.export89 import evaluate89
from ._frozen.engine import q
from ._frozen.run83 import items

VERSION = '08.9'
EDITIONS = frozenset(('cases-1', 'cases-2'))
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


def validate(answers, edition=None):
    """Check each supplied slot without fabricating unasked or pilot responses."""
    if edition is not None and (not isinstance(edition, str) or edition not in EDITIONS):
        raise ValueError('Unrecognized survey edition')
    schema = _cases_2_schema() if edition == 'cases-2' else _SCHEMA
    if not isinstance(answers, dict) or len(answers) > len(schema):
        raise ValueError('Expected a slot-keyed answer object')
    for slot, value in answers.items():
        if slot not in schema:
            raise ValueError('Unrecognized answer slot')
        if value in ('skip', 'unsure'):
            continue
        multi, allowed, exclusive = schema[slot]
        if multi:
            if (not isinstance(value, list) or not 0 < len(value) <= len(allowed)
                    or any(not isinstance(x, str) or x not in allowed for x in value)
                    or len(set(value)) != len(value)
                    or len(value) > 1 and exclusive.intersection(value)):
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
    if edition == 'cases-2':
        # Only frozen response codes enter the frozen scorer. Edition-specific
        # choices are used by the separate, qualitative result readings.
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
        answers = frozen
    with _GUARD:
        return evaluate89(answers)


__all__ = ['score', 'validate', 'VERSION', 'EDITIONS']
