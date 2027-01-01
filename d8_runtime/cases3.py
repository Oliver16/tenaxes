"""The cases-3 edition of the scorer. `d8_runtime/__init__.py` lists editions.

The answers are not reduced to older codes: every rule reads them as they are. The bank enforces routing beforehand.
"""
from functools import cache
import json
from pathlib import Path
from threading import RLock

_GUARD = RLock()


@cache
def bank():
    return json.loads(Path(__file__).with_name('cases-3-bank.json').read_text(encoding='utf-8'))['questions']


@cache
def schema():
    """slot -> (checklist, allowed codes, codes that exclude the others), as the registry in `__init__.py` wants it."""
    return {slot: (q['multi'], frozenset(q['ids']), frozenset(q['exclusive'])) for slot, q in bank().items()}


@cache
def apart():
    """slot -> pairs of boxes that clear each other. A registry that only reads `schema` must check these as well."""
    return {slot: [frozenset(pair) for pair in q['apart']] for slot, q in bank().items() if q.get('apart')}


@cache
def scorer():
    """Loaded on first use, so the released editions never pay for the second model file."""
    from ._cases3.export89 import evaluate89
    from ._cases3.stances import evaluate
    # The 82 profiles, then the issue stances. Neither reads the other.
    return lambda answers: {**evaluate89(answers), **evaluate(answers)}


def validate(answers):
    """Check each supplied slot. Same rules as the released editions, on the cases-3 answers."""
    known = schema()
    if not isinstance(answers, dict) or len(answers) > len(known):
        raise ValueError('Expected a slot-keyed answer object')
    for slot, value in answers.items():
        if slot not in known:
            raise ValueError('Unrecognized answer slot')
        if value in ('skip', 'unsure'):
            continue
        multi, allowed, exclusive = known[slot]
        if multi:
            if (not isinstance(value, list) or not 0 < len(value) <= len(allowed)
                    or any(not isinstance(x, str) or x not in allowed for x in value)
                    or len(set(value)) != len(value)
                    or len(value) > 1 and exclusive.intersection(value)
                    or any(pair <= set(value) for pair in apart().get(slot, ()))):
                raise ValueError(f'Invalid selection for {slot}')
        elif not isinstance(value, str) or value not in allowed:
            raise ValueError(f'Invalid option for {slot}')


def score(answers):
    validate(answers)
    with _GUARD:
        return scorer()(dict(answers))
