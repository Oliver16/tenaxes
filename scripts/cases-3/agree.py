"""Print synthetic cases-3 surveys and the path route.py gives each, as JSON. The app's router must agree: cases-3-join.test.mjs."""
import json
import random
import sys

from burden import people
from route import Survey


def main(count):
    survey, rng, out = Survey.built(), random.Random(4), []
    for n, (index, path) in enumerate(people(survey, count, 9)):
        answers = dict(path['used'])
        if n % 3 == 1:  # Drafts with gaps.
            for slot in rng.sample(list(answers), 60):
                del answers[slot]
        path = survey.route(answers, index)
        out.append({'answers': answers, 'order': index, 'active': path['active'], 'remaining': path['remaining'],
                    'screens': [[s['kind'], sorted(s['slots'])] for s in survey.screens(path)]})
    json.dump(out, sys.stdout)


if __name__ == '__main__':
    main(int(sys.argv[1]))
