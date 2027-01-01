"""Copy the approved review packet into the repository, without the reviewers' notes.

Usage: python3 scripts/cases-3/sync_packet.py FOLDER     (build.py --packet FOLDER does this and then builds)

Reads `approved-manifest.json` and `site/items.json`. Only the fields the build needs are kept. `proposed` and `pair`
are copied whole, so each card still hashes to its own revision and the build can prove that no wording changed.
"""
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
KEEP = ('id', 'part', 'row', 'slot', 'key', 'cls', 'carry', 'codes', 'rev', 'kind', 'proposed', 'pair')
# Part 5 holds scoring decisions between profiles. It has no survey text.
PARTS = (1, 2, 3, 4, 6)


def read(folder):
    source = Path(folder)
    raw = {name: (source / name).read_bytes() for name in ('approved-manifest.json', 'site/items.json')}
    manifest = json.loads(raw['approved-manifest.json'])
    items = json.loads(raw['site/items.json'])
    cards = [{k: i[k] for k in KEEP if k in i} for i in items if i['part'] in PARTS]
    missing = {c['id'] for c in manifest['cards']} - {c['id'] for c in cards}
    if missing:
        raise SystemExit('The manifest names cards the packet does not hold: ' + ', '.join(sorted(missing)))
    decisions = [{k: c[k] for k in ('id', 'part', 'slot', 'status', 'rev')} for c in manifest['cards']]
    return {
        'source': {name: hashlib.sha256(data).hexdigest() for name, data in raw.items()},
        'generated': manifest['generated'],
        'decisions': decisions,
        'cards': cards,
    }


def save(packet):
    path = HERE / 'packet/packet.json'
    path.write_text(json.dumps(packet, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


if __name__ == '__main__':
    save(read(sys.argv[1]))
