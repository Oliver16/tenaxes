"""Regenerate stances.json, the source of the issue stances, from the two proposal files the owner reviews.

    python3 scripts/cases-3/convert_stances.py FOLDER    FOLDER holds stances-1.json and stances-2.json

Nothing is reworded. A stance keeps its beliefs in the shape of profiles.json. A finding keeps its one sentence and the answers that show
it. Then run build_scorer.py, which stops on a question or an answer the survey does not have, and on a pair that needs a decision."""
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
TEXT = ('description', 'matches_when')
BELIEF = ('claim', 'role', 'kind', 'strength', 'why', 'support', 'oppose')


def record(r):
    out = {'name': r['name'], **{k: r[k] for k in TEXT}}
    if r.get('pair_with'):
        out['pair_with'] = r['pair_with']
    if r.get('pair_label'):
        out['pair_label'] = r['pair_label']
    if r.get('separating_answer'):
        out['separating_answer'] = r['separating_answer']
    if r['kind'] == 'finding':
        (belief,) = r['beliefs']
        lines = r.get('finding') or belief['support']
        if lines != belief['support']:
            sys.exit(f"{r['id']}: the finding and its belief name different answers")
        out.update(claim=belief['claim'], finding=lines)
    elif r['kind'] == 'Issue stance':
        out['beliefs'] = {b['id']: {k: b[k] for k in BELIEF if k in b} for b in r['beliefs']}
        if len(out['beliefs']) != len(r['beliefs']):
            sys.exit(f"{r['id']} has two beliefs with one id")
    else:
        sys.exit(f"{r['id']}: unknown kind {r['kind']}")
    return {**out, 'sources': r['sources']}


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    rows = [r for n in (1, 2) for r in json.loads((Path(sys.argv[1]) / f'stances-{n}.json').read_text(encoding='utf-8'))]
    if len({r['id'] for r in rows}) != len(rows):
        sys.exit('an id is used twice')
    # The personal beliefs are written in stances.json itself, so a new conversion keeps them.
    path = HERE / 'stances.json'
    kept = {k: r for k, r in json.loads(path.read_text(encoding='utf-8')).items() if k.startswith('BELIEF.')}
    path.write_text(json.dumps({**{r['id']: record(r) for r in rows}, **kept}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(len(rows), 'records,', sum(r['kind'] == 'finding' for r in rows), 'of them findings')
