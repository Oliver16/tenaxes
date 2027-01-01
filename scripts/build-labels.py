"""Builds src/lib/labels.json and src/lib/label-slugs.json from the text in content/labels.

In the label files, each block starts with @profile|address|question. Then L is the opening, B a defining belief,
X what points away from it, V where its holders differ, and N a nearby label. [key] cites a line of sources.txt and
covers the words before it; [key@place] gives a different place in the same work. Anything with no note is Polyaxis's
own working definition. Run: python3 scripts/build-labels.py
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEXT = ROOT / 'content/labels'
NOTE = r'\[([a-z0-9-]+)(?:@([^\]]+))?\]'

works = {}
for line in (TEXT / 'sources.txt').read_text('utf-8').splitlines():
    key, text, url, at = line.split('|')
    assert key not in works, key
    works[key] = (text, url, at)

names = json.loads((ROOT / 'src/lib/d8/catalog.json').read_text('utf-8'))['names']
labels, cited = [], set()
blocks = '\n'.join((TEXT / f).read_text('utf-8') for f in ('economy-nation-environment.txt', 'government-society.txt'))
for block in re.split(r'^@', blocks, flags=re.M)[1:]:
    first, *lines = [l for l in block.split('\n') if l.strip()]
    profile, slug, question = first.split('|')
    order = []

    def runs(text):
        """[words, note, note, …] for each stretch of words, so a note sits right after what it supports."""
        out = []
        for part in re.split(r'((?:\s*\[[a-z0-9-]+(?:@[^\]]+)?\])+)', text):
            if part.strip().startswith('['):
                for key, at in re.findall(NOTE, part):
                    source = (key, at or works[key][2])
                    cited.add(key)
                    if source not in order:
                        order.append(source)
                    out[-1].append(order.index(source) + 1)
            elif part:
                out.append([part])
        return out

    label = dict(id=profile, slug=slug, question=question, lead=None, beliefs=[], away=None, differ=None, near=[], sources=[])
    for line in lines:
        kind, text = line[0], line[2:]
        if kind == 'B':
            label['beliefs'].append(runs(text))
        elif kind == 'N':
            other, text = text.split('|', 1)
            label['near'].append(dict(id=other, text=runs(text)))
        else:
            label[{'L': 'lead', 'X': 'away', 'V': 'differ'}[kind]] = runs(text)
    label['sources'] = [dict(text=works[k][0], url=works[k][1] or None, at=at) for k, at in order]
    labels.append(label)

assert sorted(l['id'] for l in labels) == sorted(names), 'every profile needs exactly one page'
assert not set(works) - cited, set(works) - cited
body = ',\n'.join(json.dumps(l, ensure_ascii=False, separators=(',', ':')) for l in labels)
(ROOT / 'src/lib/labels.json').write_text('[\n' + body + '\n]\n', 'utf-8')
plain = {re.sub(r' \([A-Z]{2}\)$', '', names[l['id']]): l['slug'] for l in labels}
(ROOT / 'src/lib/label-slugs.json').write_text(json.dumps(plain, ensure_ascii=False, indent=1) + '\n', 'utf-8')
print(len(labels), 'labels,', sum(len(l['sources']) for l in labels), 'citations,', len(works), 'works')
