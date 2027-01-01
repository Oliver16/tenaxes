# Freeze tests

These tests hold everything a person can already have saved or shared to its current behaviour: a result or draft in the original edition (08.9), `cases-1` or `cases-2`. They were recorded from `main` at 2c623f4, before the editions were given a registry.

| File | What it pins |
|---|---|
| `inputs.json` | 676 synthetic answer sets, one character per question. No real person's answers. `cases-2` sets run in that edition, `earlier` sets are complete surveys in the original and `cases-1`, and `all` sets are short ones that are valid in every edition |
| `scores.json` | For each set, a fingerprint of the exact scorer output and one letter per profile: F full, Q qualified, N narrow, s shared, - none |
| `view-scores.json.gz` | Complete score records for 14 of the sets, used to build results views |
| `views.json` | Fingerprints of survey wording, screens, results views, shared links, comparisons, the survey update and the admin report |
| `files.json` | SHA-256 of each released edition's data files and of every file in `d8_runtime/_frozen` |

Checked by `freeze.test.mjs` and `d8_runtime/test_freeze.py`.

A failure means an existing result, draft or link would now look or score differently. Find the cause first. To record a change that is intended, run both commands and review the diff:

    D8_FREEZE_RECORD=1 python3 -m unittest d8_runtime.test_freeze
    D8_FREEZE_RECORD=1 npm test -- src/lib/d8/freeze/freeze.test.mjs

A new edition adds its own entries. It must not change the existing ones.
