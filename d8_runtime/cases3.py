"""The cases-3 edition of the scorer. `d8_runtime/__init__.py` lists editions.

The answers are not reduced to older codes: every rule reads them as they are. The bank enforces routing beforehand.
"""
from functools import cache
import json
from pathlib import Path
from threading import RLock

_GUARD = RLock()


@cache
def schema():
    """slot -> (checklist, allowed codes, codes that exclude the others). The bank file wins once it exists."""
    here = Path(__file__).parent
    bank = here / 'cases-3-bank.json'
    if bank.exists():
        found = json.loads(bank.read_text(encoding='utf-8'))
        rows = found['questions']
        rows = rows.values() if isinstance(rows, dict) else rows
        return {q['slot']: (q['multi'], frozenset(q['ids']), frozenset(q['exclusive'])) for q in rows}
    found = json.loads((here / 'cases-3-codes.json').read_text(encoding='utf-8'))['questions']
    return {slot: (q['mode'] == 'multi', frozenset(q['ids']), frozenset(q['exclusive'])) for slot, q in found.items()}


@cache
def scorer():
    """Loaded on first use, so the released editions never pay for the second model file."""
    from ._cases3.export89 import evaluate89
    return evaluate89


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
                    or len(value) > 1 and exclusive.intersection(value)):
                raise ValueError(f'Invalid selection for {slot}')
        elif not isinstance(value, str) or value not in allowed:
            raise ValueError(f'Invalid option for {slot}')


def score(answers):
    validate(answers)
    with _GUARD:
        return scorer()(dict(answers))
