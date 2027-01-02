import unittest

from d8_runtime import validate


class ClosedFollowUps(unittest.TestCase):
    def test_the_scorer_rejects_a_draft_envelope(self):
        entry = {'P9a': {'value': 'a', 'gates': {'P9b': 'a'}}}
        validate({'P9b': 'd'}, 'cases-2')
        for payload in ({'P9b': 'd', '__closed': entry}, {'P9b': 'd', 'closed': entry}, {'P9b': 'd', **entry}):
            with self.assertRaises(ValueError):
                validate(payload, 'cases-2')


if __name__ == '__main__':
    unittest.main()
