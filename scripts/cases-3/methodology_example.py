"""The arithmetic of the worked example on the methodology page, taken from the scorer's own functions.

    python3 scripts/cases-3/methodology_example.py            write src/app/methodology/example-cases-3.json
    python3 scripts/cases-3/methodology_example.py --check    fail if it is not what this script writes

The person is the one on the public sample page. If that person or the rules change, run this again and reread the
example's sentences in src/app/methodology/cases-3.tsx: a test fails when the result they describe no longer holds."""
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from d8_runtime._cases3 import export89 as scorer  # noqa: E402

PROFILE = 'ECON.09'
OUT = ROOT / 'src/app/methodology/example-cases-3.json'


def example():
    person = json.loads((ROOT / 'src/app/sample/example-cases-3.json').read_text(encoding='utf-8'))
    shown = scorer.offered(person['answers'], scorer.TABLES['when'], scorer.TABLES['sources'])
    answers = scorer.quiet(shown, scorer.TABLES['exclusive'])
    beliefs = scorer.TABLES['profiles'][PROFILE]['beliefs']
    found = {k: scorer.read(b, answers) for k, b in beliefs.items()}
    used = {s for k, b in beliefs.items() if b['role'] == 'defining' for side in found[k][1] for s in side}
    asked = lambda b: any(all(t[0] in shown for t in line) for line in b['support'])
    rows = []
    for k, b in beliefs.items():
        slots = sorted({s for side in found[k][1] for s in side})
        row = {'id': k, 'role': b.get('kind', b['role']), 'weight': scorer.WEIGHT[b['strength']], 'value': found[k][0], 'slots': slots}
        if b['role'] == 'common':
            row.update(asked=asked(b), counted=sorted(set(slots) - used))
        rows.append(row)
    common = [r for r in rows if r['role'] == 'common']
    total, favor, beyond = scorer.settled_in_common(beliefs, found)
    return {'profile': PROFILE, 'grade': scorer.score(scorer.TABLES['profiles'][PROFILE], answers, shown)['grade'], 'beliefs': rows,
            'supported': sum(r['weight'] for r in common if r['value'] == 1), 'asked': sum(r['asked'] for r in common),
            'settled': round(total, 4), 'favor': round(favor, 4), 'beyond': len(beyond)}


if __name__ == '__main__':
    text = json.dumps(example(), ensure_ascii=False, indent=1) + '\n'
    if '--check' in sys.argv:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            sys.exit('example-cases-3.json is out of date. Run scripts/cases-3/methodology_example.py')
        print('ok')
    else:
        OUT.write_text(text, encoding='utf-8')
