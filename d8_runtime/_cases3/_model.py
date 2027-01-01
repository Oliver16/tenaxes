import json
from pathlib import Path


def _decode(value):
    if '@map' in value:
        return dict(value['@map'])
    if '@set' in value:
        return set(value['@set'])
    if '@tuple' in value:
        return tuple(value['@tuple'])
    return value


with Path(__file__).with_name('model.json').open(encoding='utf8') as stream:
    TABLES = json.load(stream, object_hook=_decode)
