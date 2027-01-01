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
FILES = ('approved-manifest.json', 'site/items.json', 'owner-authorized-fixes.json')
KEEP = ('id', 'part', 'row', 'slot', 'key', 'cls', 'carry', 'codes', 'rev', 'kind', 'proposed', 'pair')
# The parts that hold survey text. Part 5, for one, holds scoring decisions between profiles.
PARTS = (1, 2, 3, 4, 6, 13)
# Cards written in this repository and not on the review page. A refresh from the review folder keeps them.
HERE_ONLY = (15,)


def keep_admin_edits(incoming):
    """Stop if the review folder does not have a wording that was approved on the admin pages and applied here."""
    here = json.loads((HERE / 'packet/packet.json').read_text(encoding='utf-8'))
    mine, theirs = ({c['id']: c for c in packet['cards']} for packet in (here, incoming))
    text = lambda card: card and [card['proposed'], card.get('pair')]
    lost = sorted({e['slot'] for e in here.get('admin_edits', []) if text(theirs.get(e['card'])) != text(mine[e['card']])})
    if lost:
        raise SystemExit('The review folder would undo wording applied by apply_drafts.py. Bring it up to date first: ' + ', '.join(lost))
    return here.get('admin_edits', [])


def read(folder):
    source = Path(folder)
    raw = {name: (source / name).read_bytes() for name in FILES}
    manifest = json.loads(raw['approved-manifest.json'])
    items = json.loads(raw['site/items.json'])
    fixes = json.loads(raw['owner-authorized-fixes.json'])
    # Cards the owner approved on the review page after the manifest was written are recorded in that file. A profile text
    # approved there (`profile_texts`) is not survey text, and a card left out of it is not built.
    later = [c for approval in fixes.get('page_approvals', []) for c in approval['cards']]
    named = {c['card'] for c in later}
    cards = [{k: i[k] for k in KEEP if k in i} for i in items if i['part'] in PARTS or i['id'] in named]
    missing = {c['id'] for c in manifest['cards']} - {c['id'] for c in cards}
    if missing:
        raise SystemExit('The manifest names cards the packet does not hold: ' + ', '.join(sorted(missing)))
    decisions = [{k: c[k] for k in ('id', 'part', 'slot', 'status', 'rev')} for c in manifest['cards']]
    unknown = named - {c['id'] for c in cards}
    twice = named & {d['id'] for d in decisions}
    if unknown or twice:
        raise SystemExit('Page approvals that do not fit the packet: ' + ', '.join(sorted(unknown | twice)))
    decisions += [{'id': c['card'], 'part': c['part'], 'slot': c['slot'], 'status': 'build', 'rev': c['rev']} for c in later]
    # Small wording fixes the owner authorized after the cards: module headings, and the line that opens a second case.
    fixed = {
        'headings': [{k: h[k] for k in ('old', 'new')} for h in fixes['headings']],
        'when_second': [{k: w[k] for k in ('card', 'slot', 'half', 'setup') if k in w} for w in fixes['when_second']],
    }
    edits = keep_admin_edits({'cards': cards})
    here = json.loads((HERE / 'packet/packet.json').read_text(encoding='utf-8'))
    cards += [c for c in here['cards'] if c['part'] in HERE_ONLY]
    decisions += [d for d in here['decisions'] if d['part'] in HERE_ONLY]
    return {
        'source': {name: hashlib.sha256(data).hexdigest() for name, data in raw.items()},
        'generated': manifest['generated'],
        'decisions': decisions,
        'fixes': fixed,
        'cards': cards,
        **({'admin_edits': edits} if edits else {}),
    }


def save(packet):
    path = HERE / 'packet/packet.json'
    path.write_text(json.dumps(packet, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')


if __name__ == '__main__':
    save(read(sys.argv[1]))
