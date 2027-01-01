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
