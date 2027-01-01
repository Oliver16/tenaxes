"""Has any grade moved? Records every grade after the real matching step, for a fixed set of sincere answer sheets, and compares.

    python3 scripts/cases-3/grades.py record FILE FOLDER [REPO]    score the sheets with REPO (default: this one) and save them with their results
    python3 scripts/cases-3/grades.py compare FILE                 score the same saved sheets with this repo and list every difference

The sheets are the answer files in FOLDER, the holder of each view (holders.json) and its smallest full match (`fewest` in
profile-notes.json). FILE keeps the answers too, so a later change to the holders cannot change what is compared. Keep it out of the repo.
A moved grade fails the comparison. Differences in what a card rests on or asks next are counted and listed, and do not fail it."""
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
SCORE = "import json,sys\nfrom d8_runtime import cases3\nfor line in sys.stdin:\n    a=json.loads(line); cases3.validate(a); print(json.dumps({'a':a,'s':cases3.score(a)}))"
MATCH = """
const req=require('node:module').createRequire(process.cwd()+'/x.cjs'),{presentProfiles}=req('./src/app/d8/profile-presentation.ts')
require('node:readline').createInterface({input:process.stdin}).on('line',l=>{const d=JSON.parse(l),r=presentProfiles(d.a,d.s,'cases-3')
console.log(JSON.stringify(Object.fromEntries(Object.entries(r).map(([k,v])=>[k,{grade:v.grade,rests:v.rests??null,unsettled:v.unsettled??null,kind:v.conflict?.kind??null,slots:v.conflict?.slots??null,with:v.conflict?.with?.map(w=>w.id+' '+w.question)??null}]))))})
"""


def sheets(folder, repo):
    bank = json.loads((repo / 'd8_runtime/cases-3-bank.json').read_text(encoding='utf-8'))['questions']
    out = {}
    for file in sorted(Path(folder).glob('*.json')):
        sheet = json.loads(file.read_text(encoding='utf-8'))
        out['respondent ' + file.stem] = {s: v for s, v in sheet.get('answers', sheet).items() if s in bank}
    for name, rows in (('holder', json.loads((repo / 'scripts/cases-3/holders.json').read_text(encoding='utf-8'))),
                       ('fewest', json.loads((repo / 'scripts/cases-3/profile-notes.json').read_text(encoding='utf-8'))['fewest'])):
        out.update({f'{name} {p}': a for p, a in rows.items() if a})
    return out


def graded(rows, repo):
    lines = ''.join(json.dumps(a) + '\n' for a in rows.values())
    scored = subprocess.run([sys.executable, '-c', SCORE], cwd=repo, input=lines, capture_output=True, text=True, check=True).stdout
    done = subprocess.run(['node', '--import', 'tsx', '-e', MATCH], cwd=repo, input=scored, capture_output=True, text=True, check=True).stdout.splitlines()
    if len(done) != len(rows):
        sys.exit(f'{len(rows)} sheets went in and {len(done)} came out')
    return dict(zip(rows, map(json.loads, done)))


if __name__ == '__main__':
    if sys.argv[1:2] == ['record'] and len(sys.argv) in (4, 5):
        repo = Path(sys.argv[4]).resolve() if len(sys.argv) == 5 else ROOT
        rows = sheets(sys.argv[3], repo)
        commit = subprocess.run(['git', 'rev-parse', '--short', 'HEAD'], cwd=repo, capture_output=True, text=True).stdout.strip()
        Path(sys.argv[2]).write_text(json.dumps({'commit': commit, 'sheets': rows, 'results': graded(rows, repo)}, ensure_ascii=False), encoding='utf-8')
        print(len(rows), 'sheets recorded at', commit)
    elif sys.argv[1:2] == ['compare'] and len(sys.argv) == 3:
        old = json.loads(Path(sys.argv[2]).read_text(encoding='utf-8'))
        new, moved, other, count = graded(old['sheets'], ROOT), [], [], 0
        for name, before in old['results'].items():
            if set(before) - set(new[name]):
                sys.exit('Some of the profiles are gone')   # new ones, such as issue stances, have no earlier grade to compare
            for p, was in before.items():
                count += 1
                now = new[name][p]
                if was['grade'] != now['grade']:
                    moved.append(f"{name}: {p} {was['grade']} to {now['grade']}")
                other += [f'{name}: {p} {k} {was[k]} to {now[k]}' for k in was if k != 'grade' and was[k] != now[k]]
        print(f"{len(new)} sheets, {count} grades, against {old['commit']}: {len(moved)} moved, {len(other)} other differences", *moved, *other, sep='\n')
        sys.exit(bool(moved))
    else:
        sys.exit(__doc__)
