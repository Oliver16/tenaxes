"""Write approved belief sentences into the right place: a shared belief in beliefs.json, any other in profiles.json.

    python3 scripts/cases-3/apply_sentences.py FILE --check    say what would happen and write nothing
    python3 scripts/cases-3/apply_sentences.py FILE            write them

FILE is a JSON list of {"profile": "AUTH.CL", "id": "CL.3", "new": "The sentence."}. Nothing is written if two profiles that share a
belief are given different sentences, or an entry is empty. Entries whose belief no longer exists are listed and left out. A sentence
for a shared belief changes every profile that holds it, and those not named in FILE are listed.
Afterwards run build_scorer.py, holders.py and profile_rules.py."""
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent


def apply(entries, profiles, shared):
    """Changes `profiles` and `shared` in place, unless it finds a refusal. Returns what it refused, what is gone, what it set, and who else is affected."""
    wanted, gone, refused = {}, [], []
    for e in entries:
        p, rule, new = e['profile'], e['id'], (e.get('new') or '').strip()
        belief = profiles.get(p, {}).get('beliefs', {}).get(rule)
        if belief is None:
            gone.append(f'{p} {rule}: {new}')
        elif not new:
            refused.append(f'{p} {rule}: the sentence is empty')
        else:
            place = ('shared', belief['shared']) if 'shared' in belief else (p, rule)
            wanted.setdefault(place, {}).setdefault(new, []).append(f'{p} {rule}')
    for (where, rule), sentences in wanted.items():
        if len(sentences) > 1:
            refused.append(f'{rule}{" is one shared belief and" if where == "shared" else ""} is given {len(sentences)} sentences: ' + '; '.join(f'“{s}” for {", ".join(who)}' for s, who in sentences.items()))
    also, changed = [], 0
    if not refused:
        for (where, rule), sentences in wanted.items():
            (new, who), = sentences.items()
            belief = shared[rule] if where == 'shared' else profiles[where]['beliefs'][rule]
            changed += belief['claim'] != new
            belief['claim'] = new
            if where == 'shared':
                others = [f'{p} {k}' for p, x in profiles.items() for k, b in x.get('beliefs', {}).items() if b.get('shared') == rule and f'{p} {k}' not in who]
                also += [f'{rule}: also changes {", ".join(others)}'] if others else []
    return refused, gone, changed, also


if __name__ == '__main__':
    if len(sys.argv) not in (2, 3) or sys.argv[2:] not in ([], ['--check']):
        sys.exit(__doc__)
    files = [HERE / 'profiles.json', HERE / 'beliefs.json']
    data = [json.loads(f.read_text(encoding='utf-8')) for f in files]
    refused, gone, changed, also = apply(json.loads(Path(sys.argv[1]).read_text(encoding='utf-8')), *data)
    for title, rows in (('No longer exists, left out', gone), ('Shared with profiles that the file does not name', also), ('Refused', refused)):
        if rows:
            print(f'{title} ({len(rows)}):', *rows, sep='\n  ')
    if refused:
        sys.exit('Nothing was written.')
    if sys.argv[2:]:
        print(changed, 'sentences would change')
    else:
        for file, value in zip(files, data):
            file.write_text(json.dumps(value, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
        print(changed, 'sentences changed. Now run build_scorer.py, holders.py and profile_rules.py')
