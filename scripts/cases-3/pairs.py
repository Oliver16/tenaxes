"""Which profiles cannot both match, worked out from their beliefs.

    python3 scripts/cases-3/pairs.py    list what the rules find and which answer is behind it. It changes nothing

Two profiles cannot both match when a whole supporting line of an irreducible belief of one is a whole opposing line of an
irreducible belief of the other, or meets one of its rule-outs (`blocks` in reconcile-cases-3.json). “Is” means that anyone who gives
the first line has given the second. Opposing a usual case only lowers a match to qualified, so it makes no pair.

build_scorer.py writes the pairs into `incompatible` in src/app/d8/reconcile-cases-3.json. Nobody edits that list. Three files feed it:
    pair-reasons.json       the sentence and the questions shown for each generated pair
    pair-exceptions.json    pairs the rules do not find, kept by hand, each with its reason
    pair-candidates.json    pairs the rules find and the scorer does not use, because using them could move a grade. The owner decides
Pairs listed in `impossible` or `mixes` in reconcile-cases-3.json are already dealt with there.
The build stops when a pair appears or disappears after an edit, and says which file to change."""
import itertools
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def meets(line, against, bank):
    """Whoever gives every answer of `line` has given every answer of `against`."""
    def met(slot, codes, other_than=False):
        for given, have, *loose in line:
            if given == slot and not loose:
                if other_than:
                    return not bank[slot]['multi'] and not set(have) & set(codes)
                if all(c in codes or c.rstrip('!') in codes for c in have):
                    return True
        return False
    return all(met(*term) for term in against)


def found(profiles, tables, bank):
    """(a, b), in order -> what is behind it: (who supports, which belief, its line, the line against the other, every way or not)."""
    plain = [p for p in profiles if 'beliefs' in profiles[p] and p not in tables['findings']]
    firm = {p: [(k, b) for k, b in profiles[p]['beliefs'].items() if b.get('kind') == 'irreducible'] for p in plain}
    against = {p: [line for _, b in firm[p] for line in b['oppose']] + [[[x['slot'], x['codes']] for x in rule['all']] for rule in tables['blocks'].get(p, [])] for p in plain}
    out = {}
    for a, b in itertools.permutations(plain, 2):
        for rule, belief in firm[a]:
            hits = [next((no for no in against[b] if meets(line, no, bank)), None) for line in belief['support']]
            for line, no in zip(belief['support'], hits):
                if no:
                    out.setdefault(tuple(sorted((a, b))), []).append((a, rule, line, no, all(hits)))
    return out


def assembled(profiles, tables, bank, need):
    """The list the matching step reads: the generated pairs with their reasons, and the exceptions."""
    read = lambda name: json.loads((HERE / name).read_text(encoding='utf-8'))['pairs']
    reasons, exceptions, candidates = read('pair-reasons.json'), read('pair-exceptions.json'), [tuple(x) for x in read('pair-candidates.json')]
    key = lambda row: tuple(row[:2])
    rows, listed = reasons + exceptions, [*map(key, reasons), *map(key, exceptions), *candidates]
    elsewhere = {tuple(sorted(x[:2])) for x in tables['impossible'] + tables['mixes']}
    need(len(set(listed)) == len(listed) and all(a < b for a, b in listed), 'a pair is listed twice, or its two ids are not in order')
    need(not elsewhere & set(listed), f'these pairs are also in `impossible` or `mixes`: {sorted(elsewhere & set(listed))}')
    need(all(a in profiles and b in profiles for a, b in listed), 'a pair names a profile that does not exist')
    need(all(len(x) == 4 and x[2].strip() and x[3] and all(s in bank for s in x[3]) for x in rows), 'every pair needs a reason and at least one question the survey asks')
    generated = set(found(profiles, tables, bank)) - elsewhere
    new, gone = generated - set(listed), (set(map(key, reasons)) | set(candidates)) - generated
    need(not new, f'the beliefs now contradict each other in {len(new)} new pairs: {sorted(new)}. Give each a reason in pair-reasons.json, or hold it back in pair-candidates.json')
    need(not gone, f'no answer now separates {sorted(gone)}. Take each out of pair-reasons.json or pair-candidates.json, or keep it in pair-exceptions.json')
    extra = generated & set(map(key, exceptions))
    need(not extra, f'the rules now find {sorted(extra)}. Move each from pair-exceptions.json to pair-reasons.json')
    return sorted(rows)


if __name__ == '__main__':
    from build_scorer import ROOT, load, need
    profiles, tables, bank = load(ROOT / 'd8_runtime/_cases3/tables.json')['profiles'], load(ROOT / 'src/app/d8/reconcile-cases-3.json'), load(ROOT / 'd8_runtime/cases-3-bank.json')['questions']
    names, used = load(ROOT / 'src/lib/d8/cases-3-catalog.json')['names'], {tuple(x[:2]) for x in tables['incompatible']}
    elsewhere = {tuple(sorted(x[:2])): w for w in ('impossible', 'mixes') for x in tables[w]}
    text = lambda line: ' AND '.join(f"{t[0]} {'!=' if len(t) > 2 else '='} {'|'.join(t[1])}" for t in line)
    for pair, hits in sorted(found(profiles, tables, bank).items()):
        who, rule, line, no, every = max(hits, key=lambda h: h[4])
        print('used' if pair in used else elsewhere.get(pair, 'candidate'), *(names[p] for p in pair), 'every way' if every else 'one way', f'{names[who]}: {text(line)}', sep='\t')
    assembled(profiles, tables, bank, need)
