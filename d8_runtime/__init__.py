"""Production entry point for already routed Draft 08.9 answers."""
from threading import RLock
from ._frozen.export89 import evaluate89
from ._frozen.engine import q
from ._frozen.run83 import items

VERSION = '08.9'
_GUARD = RLock()
_SCHEMA = {t['slot']: (t['multi'], frozenset(t['options']),
                       frozenset(items.get(int(n), {}).get('exclusive') or []))
           for n, t in q.items()}


def validate(answers):
    """Check each supplied slot without fabricating unasked or pilot responses."""
    if not isinstance(answers, dict) or len(answers) > len(_SCHEMA):
        raise ValueError('Expected a slot-keyed answer object')
    for slot, value in answers.items():
        if slot not in _SCHEMA:
            raise ValueError('Unrecognized answer slot')
        if value in ('skip', 'unsure'):
            continue
        multi, allowed, exclusive = _SCHEMA[slot]
        if multi:
            if (not isinstance(value, list) or not 0 < len(value) <= len(allowed)
                    or any(not isinstance(x, str) or x not in allowed for x in value)
                    or len(set(value)) != len(value)
                    or len(value) > 1 and exclusive.intersection(value)):
                raise ValueError(f'Invalid selection for {slot}')
        elif not isinstance(value, str) or value not in allowed:
            raise ValueError(f'Invalid option for {slot}')


def score(answers):
    """Score supplied routed slots, including historical partial records.

    The upstream bank must enforce route eligibility before this call. The
    engine captures intermediate evidence with a temporary module patch, so
    concurrent calls within a worker must not overlap.
    """
    validate(answers)
    with _GUARD:
        return evaluate89(answers)


__all__ = ['score', 'validate', 'VERSION']
