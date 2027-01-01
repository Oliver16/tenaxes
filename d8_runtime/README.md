# Draft 08.9 scoring package

Use Python 3.12 and the standard library. Deploy the package directory including the relative model file _frozen/model.json. Do not ship research fixtures. No model or answer data is fetched at runtime.

Call d8_runtime.score(answers) with a dictionary of **server-routed** slot IDs and accepted response codes. Values are strings or lists of strings as defined by the bank. The scalar codes skip and unsure are valid for both single and multiple choice. Unknown slots, invalid options, duplicates and incompatible exclusive choices raise ValueError. Missing answers remain absent, including the three earlier research questions on historical paths.

The caller owns authentication, body limits, route eligibility and completion checks. Validation in Python checks the supplied answer shape only. Return the resulting 82 profile records to the authorized consumer. Preserve grade, kind, display, policy, review, research_only and publishable flags. A numeric value is not a probability.

Within one Python process calls are serialized because the reference code temporarily captures the evidence used during a score. Independent workers can run concurrently. The package performs no writes of respondent data. The command python -m d8_runtime accepts one object or an array of objects on standard input. Add --jsonl to process one object per line.

The reproducible builder scripts/package-d8.py projects functions and model tables from the locked source tree. Run it from the repo root on Python 3.12 only when rebuilding. The emitted modules use relative imports in place of research module search paths. The loader restores sets, tuples and integer keys from plain JSON. Do not edit generated rules directly. Run python -m unittest d8_runtime.test_runtime and the full frozen panel parity check after rebuilding.

## The cases-3 scorer

`_cases3/` is a second copy of the scorer with the cases-3 rules. `scripts/cases-3/build_scorer.py` writes it, and `src/lib/d8/cases-3-catalog.json`, from `_frozen/`, `cases-3-bank.json` and four files beside the script:

| File | Holds |
|---|---|
| `rules.txt` | Every rule that changed and the 29 new typical beliefs, with the card behind each |
| `checks.py` | Every change to code, with the exact old text and the card |
| `older.py` | What the hand-written checks see when a question has new answers. No rule reads it |
| `scorer_slots.py` | The seven rows of the ownership grid |

Run it after a change to any of them, or to the bank. It stops if a rule reads an answer the survey does not have. `--check` fails if the package is out of date, and `--empty FOLDER` builds a copy with no change at all. `_frozen/` is never edited, and the released editions never load `_cases3/`.

`cases3.py` has `schema`, `apart`, `scorer`, `validate` and `score`. `cases-3-golden.json.gz` holds 577 synthetic surveys with the scores 08.9 and cases-2 gave them on `main` at 834b29d. `cases-3-opposed.json.gz` holds the seven surveys that showed the engine fault. Both are synthetic.

Run python -m unittest d8_runtime.test_freeze after any change. It compares 882 scored answer sets across the released editions with recorded fingerprints. See src/lib/d8/freeze/README.md.
