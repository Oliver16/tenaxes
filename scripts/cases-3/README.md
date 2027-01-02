# The cases-3 question bank

The bank is generated. Nothing in these files is edited by hand:
`d8_runtime/cases-3-bank.json`, `src/lib/d8/cases-3-order.json`, `src/lib/d8/cases-3-carry.json`,
`src/app/d8/cases-3-cards.json` and `record/`.

| | |
| --- | --- |
| `packet/packet.json` | Approved cards and decisions, and the wording fixes and cards the owner approved later, copied from the review folder |
| `manual.json` | What the cards say only in words: new slot names, who sees a question, pairs, modules, which questions a later card corrects (`revises`), which old answers carry, which are always asked again, and which were reviewed. Each entry names its card |
| `build.py` | Builds the files. Stops with a list if anything does not fit, or if a card is undecided |
| `check_bank.py` | Compares the files with the approved cards, independently of the build |
| `burden.py` | What an update asks of one person, and time estimates |
| `record/trace.json` | The card behind each question, and totals |
| `record/carry-full.json` | Where every old answer goes. The app loads a shorter table with the same content |
| `record/removed-codes.json` | Every answer code that is gone. Anything that reads one has to change |

```
python3 scripts/cases-3/build.py --packet FOLDER   # refresh the packet and build
python3 scripts/cases-3/check_bank.py
```

An old answer carries only if the person would be saying the same thing to the same question:

1. A general question that became a specific case is asked again. Such cards are under `ask_again`, and the build stops if one gets a carry rule. A script cannot recognize a new one.
2. A new or reworded choice beside a carried answer may split it. The build lists these, and `check_bank.py` fails, until `carry_reviewed` names those choices in the same words. "Something else" and the like do not count.
3. A checklist answer never carries onto a question with a box the old one lacked. The build stops.

# The cases-3 matching rules

| To change | Edit | Written for you |
| --- | --- | --- |
| A profile, or a belief only it holds | `profiles.json` | |
| The sentence or the answers of a belief that two or more profiles hold | `beliefs.json`, once. Each profile points at it with `"shared": "its-id"` and keeps its own belief id, role, kind, strength, reason and sources | |
| Rule-outs, limits and the other tables across profiles | `src/app/d8/reconcile-cases-3.json` | |
| Which profiles cannot both match | Nothing. `pairs.py` works it out from the irreducible beliefs and the rule-outs | `incompatible` in `reconcile-cases-3.json` |
| The sentence and questions shown for such a pair | `pair-reasons.json` | |
| A pair the rules do not find | `pair-exceptions.json`, with a reason | |
| A pair the rules find and the scorer does not use | `pair-candidates.json`. To use it, move it to `pair-reasons.json` | |
| A profile's name, description, "matches when" line or sources | `cases-3-profile-texts.json` and `cases-3-profile-sources.json` in `src/lib/d8/`, only with the owner's approval. Then update the checksum in `cases-3-profiles.test.mjs`. Readers never see the names in `profiles.json` | |
| A question that no rule reads | `unscored.json`, with a reason | |
| What a check lets through | `check-exceptions.json`, with a reason | |
| How a full match is decided | `settings.json` | |
| What a tradition’s quarter of common beliefs is counted over, and whether other profiles are held to the 60 percent | `common_quarter_of` and `common_for_all` in `settings.json` | |

Every irreducible belief is needed for a full match, and one left open still allows a qualified one. `"never_open": true` on an irreducible belief
rules that out too: without support for it the profile is no match at all. Only the racial belief of National Socialism and the shared moral order of Social conservatism have it. A profile that the
released editions do not have goes into `ADDED` in `build_scorer.py`.

To give one profile its own version of a shared belief, replace `shared` in that profile with `claim`, `support` and `oppose`. The build stops
if two profiles hold exactly the same answers in two places, so a second copy cannot creep back. Two beliefs with the same support and a
different `oppose` are two beliefs.

After a change, in this order:

```
python3 scripts/cases-3/build_scorer.py      # the scorer's tables, the published catalog and the pair list. Runs every check
python3 scripts/cases-3/holders.py           # a sincere holder and the smallest full match of each view
python3 scripts/cases-3/profile_rules.py     # every rule in words, profile-rules.json
python3 scripts/cases-3/grades.py compare FILE   # did a grade move? Record FILE before you start, outside the repo
```

`checks.py` holds the checks, and `python3 scripts/cases-3/checks.py` prints what each one counted. `build_scorer.py --check` runs them
without writing, and pytest runs that. They stop the build when:

1. an ordinary profile has fewer than three questions behind its defining beliefs;
2. one answer on its own counts both for and against the defining beliefs of a profile;
3. a contradictory pair has no answer behind it and no written reason, or an edit adds or removes a pair;
4. a question is read by no rule and is not in `unscored.json`, or is in it and is read;
5. two beliefs of one profile rest on exactly the same answers;
6. the catalog loses a “ticked alone” condition (`A = x!`). The catalog lists those boxes in `alone`;
7. the catalog loses an “anything but this answer” condition (`A != x`). The catalog lists those answers in `unless`, line by line.

# Drafts from the admin pages

`/admin/profiles` and `/admin/questions` show these rules, and an edit there saves a draft in the table `d8_rule_drafts`. No survey or
scorer reads that table. `/admin/drafts` lists the drafts and downloads the approved ones:

```
python3 scripts/cases-3/apply_drafts.py FILE --check   # do everything, then put every file back
python3 scripts/cases-3/apply_drafts.py FILE           # keep the result if every check passes
```

Question text goes into `packet/packet.json`, which then lists the edit under `admin_edits`. `sync_packet.py` stops if the review folder
would undo one. The script refuses a draft whose text has changed since, and every draft once the edition is released. A draft that makes
two profiles contradict each other, or starts to read a `NEW/` question without a heading, needs `pair-reasons.json` or `headings.json`
changed by hand first. `admin_facts.py` prints what the pages should show, and a test compares the two.

`apply_sentences.py FILE --check` shows what a list of approved sentences would change, and without `--check` writes them where they belong.

# The issue stances

Stances on single issues, in files of their own, so the profiles never read them. `stances.py` holds their rules and checks, and `build_scorer.py` runs it.

```
python3 scripts/cases-3/convert_stances.py FOLDER   # FOLDER holds stances-1.json and stances-2.json. Writes stances.json
python3 scripts/cases-3/build_scorer.py             # everything below, with every check
python3 scripts/cases-3/stances.py                  # each pair, and answers that fully match both if there are any
```

To change a stance, edit the proposal files and convert again. `stance-pairs.json` holds the sentence for each pair that involves a stance, and is edited by hand.

| Written for you | Read by |
| --- | --- |
| `d8_runtime/_cases3/stances.json` | the scorer |
| `src/lib/d8/cases-3-stances.json` | the results page and the methodology page |
| `src/lib/d8/cases-3-stance-sources.json` | nothing yet, like the sources of the profiles |

- A stance is graded like a profile that is not a tradition. Its common beliefs never move its grade. A finding has one sentence and no grade.
- A contradiction is listed only if no answers can fully match both. The build tries every way to support both, and stops if `stance-pairs.json` and the result differ. It also stops if two stances shown as opposites could both match.
- Only a stance is lowered by a contradiction, never a profile. A pair with a `pair_label` is shown with that label and never “In conflict.”
- `unscored.json` is about the profiles, so a question that only a stance reads stays in it.
