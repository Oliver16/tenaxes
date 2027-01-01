import http.client
from http.server import HTTPServer
import json
from pathlib import Path
import re
import threading
import unittest
from unittest.mock import patch

from api.d8_score import handler
from . import EDITIONS, VERSION, is_modular, score, validate


class SavedScoreTests(unittest.TestCase):
    def test_private_factory_title_is_distinct_from_collective_title(self):
        slot = 'EC-02/D08b/title'
        answers = json.loads((Path(__file__).parents[1] / 'src/app/sample/example.json').read_text())['answers']
        for key in json.loads(Path(__file__).with_name('cases-2-retired.json').read_text()):
            answers.pop(key, None)
        expected = score({**answers, slot: 'investors'}, 'cases-2')
        for code in ('working', 'private'):
            with self.assertRaises(ValueError):
                validate({slot: code}, 'cases-1')
            self.assertEqual(score({**answers, slot: code}, 'cases-2'), expected)

    def test_edition_choices_are_validated_and_keep_frozen_scores(self):
        answers = {'EC-02/Cases/1': ['workers'], 'S1.b/P87/duty': 'none'}
        expected = score(answers)
        self.assertEqual(len(expected), 82)
        self.assertEqual(score(answers, 'cases-1'), expected)
        additions = {
            'NEW/home-buyers': 'cap',
            'NEW/duty-own-government': 'not-earned',
            'NEW/duty-abusive-government': 'lost',
            'EC-02/Cases/1': ['workers', 'management'],
        }
        self.assertEqual(score(answers | additions, 'cases-2'), expected)
        self.assertEqual(score({'EC-02/Cases/1': ['management']}, 'cases-2'), score({}))
        for edition in (None, 'cases-1'):
            with self.subTest(edition=edition), self.assertRaises(ValueError):
                validate(additions, edition)
            with self.subTest(edition=edition), self.assertRaises(ValueError):
                validate({'EC-02/Cases/1': ['management']}, edition)
        retired = {'EC-01/D07c/today-investor': 'a'}
        validate(retired)
        validate(retired, 'cases-1')
        with self.assertRaises(ValueError):
            validate(retired, 'cases-2')

    def test_choice_validation_rejects_invalid_answers_in_every_edition(self):
        bad = [
            {'EC-01/Common/1': 'invented'},
            {'EC-01/Common/1': ['a']},
            {'EC-02/Cases/1': ['workers', 'workers']},
            {'EC-02/Cases/1': [False]},
            {'invented': 'a'},
        ]
        for edition in (None, 'cases-1', 'cases-2'):
            for answers in bad:
                with self.subTest(edition=edition, answers=answers), self.assertRaises(ValueError):
                    validate(answers, edition)
        with self.assertRaises(ValueError):
            validate({'NEW/duty-own-government': 'lost'}, 'cases-2')

    def test_scored_mirrors_keep_both_halves_in_the_same_rule(self):
        tests = [
            (
                ('P2a', 'P2b'), 'AUTH.CON',
                {'S5b.a/Common/1': 'binding', 'S5b.a/Common/2': 'binding'}, 50,
            ),
            (
                ('P6a', 'P6b'), 'AUTH.CON',
                {'S5b.a/Common/1': 'binding', 'S5b.a/Common/2': 'binding'}, 50,
            ),
            (('P7a', 'P7b'), 'AUTH.CIV', {'S2.a/Common/1': ['protect']}, 33.3),
        ]
        for (left, right), profile, premise, mean in tests:
            with self.subTest(pair=left):
                agree = score(premise | {left: 'sa', right: 'sa'}, 'cases-2')[profile]
                split = score(premise | {left: 'sa', right: 'sd'}, 'cases-2')[profile]
                reversed_answers = score(premise | {right: 'sd', left: 'sa'}, 'cases-2')[profile]
                swapped = score(premise | {left: 'sd', right: 'sa'}, 'cases-2')[profile]
                self.assertEqual(agree['Core'], 100)
                self.assertEqual(split['Core'], mean)
                self.assertEqual(split, reversed_answers)
                self.assertEqual(swapped['Core'], mean)
                self.assertEqual(swapped['grade'], split['grade'])
                pair_evidence = {e['slot']: e for e in split['evidence'] if e['slot'] in (left, right)}
                self.assertEqual({k: e['value'] for k, e in pair_evidence.items()}, {left: 100, right: -100})
                self.assertEqual(pair_evidence[left]['weight'], pair_evidence[right]['weight'])

    def test_the_frozen_paternalism_rule_keeps_its_narrow_application(self):
        answers = {
            'S4.a/Common/1': 'relevant',
            'S4.a/Cases/1': 'd',
            'S4.a/Cases/2': 'a',
            'S4.a/Clarify/1': 'a',
        }
        p = score(answers, 'cases-2')['AUTH.PAT']
        self.assertEqual(p['grade'], 'scoped')
        self.assertFalse(p['publishable'])
        self.assertIn('PAT.3', p['split']['oppose'])
        self.assertEqual(set(p['applications'][p['policy']]), set(answers))
        self.assertEqual(score(answers | {'S4.a/Cases/2': 'd'}, 'cases-2')['AUTH.PAT']['grade'], 'hidden')

    def test_speech_mirror_can_change_grade_on_a_complete_response(self):
        sample = Path(__file__).resolve().parents[1] / 'src/app/sample/example.json'
        answers = json.loads(sample.read_text(encoding='utf-8'))['answers']
        self.assertEqual(score(answers)['AUTH.CIV']['grade'], 'full')
        self.assertEqual(score(answers | {'P7a': 'sa', 'P7b': 'd'})['AUTH.CIV']['grade'], 'hidden')


class EditionListTests(unittest.TestCase):
    def test_the_site_and_the_scorer_know_the_same_editions(self):
        source = (Path(__file__).parents[1] / 'src/lib/d8/editions.ts').read_text(encoding='utf-8')
        listed = re.search(r'export const editions = \{(.*?)\}', source, re.S).group(1)
        names = {entry.split(':')[0].strip().strip("'") for entry in listed.split(',') if entry.strip()}
        self.assertEqual(names, EDITIONS | {'original'})
        self.assertEqual({name for name in EDITIONS if is_modular(name)}, {'cases-2', 'cases-3'})
        self.assertFalse(is_modular(None))
        for unknown in ('original', 'cases-9', ['cases-2']):
            with self.assertRaises(ValueError):
                is_modular(unknown)


class Cases3RegistryTests(unittest.TestCase):
    def test_cases_3_answers_are_checked_and_scored_by_their_own_rules(self):
        good = {'NEW/tax-base': 'flat', 'EC-06/Common/1': ['1', '3'], 'EC-01/Common/1': 'ban'}
        validate(good, 'cases-3')
        for bad in ({'EC-16/Common/1': '2'}, {'EC-06/Common/1': ['1', '2']}, {'EC-01/Common/1': 'a'}):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                validate(bad, 'cases-3')
        from .cases3 import score as alone
        self.assertEqual(score(good, 'cases-3'), alone(good))
        self.assertEqual(len(score(good, 'cases-3')), 83 + 68)   # the profiles, the issue stances and the personal beliefs


class ScorerHttpTests(unittest.TestCase):
    def test_edition_and_order_are_validated_at_the_http_boundary(self):
        secret = 'internal-test-secret-with-at-least-thirty-two-characters'
        server = HTTPServer(('127.0.0.1', 0), handler)
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()

        def post(body, token=secret):
            conn = http.client.HTTPConnection(*server.server_address, timeout=10)
            try:
                conn.request('POST', '/api/d8_score', json.dumps(body), {
                    'Content-Type': 'application/json',
                    'Authorization': 'Bearer ' + token,
                })
                reply = conn.getresponse()
                return reply.status, json.load(reply)
            finally:
                conn.close()

        old = {'version': VERSION, 'answers': {'S1.b/P87/duty': 'none'}}
        new = {**old, 'edition': 'cases-2', 'answers': {**old['answers'], 'NEW/home-buyers': 'cap'}}
        try:
            with patch.dict('os.environ', D8_SCORER_SECRET=secret):
                historical = post(old)
                self.assertEqual(historical, (200, {'version': VERSION, 'scores': score(old['answers'])}))
                self.assertEqual(post({**old, 'edition': 'cases-1'}), historical)
                self.assertEqual(post({**new, 'orderIndex': 0}), historical)
                self.assertEqual(post({**new, 'orderIndex': 127}), historical)
                for invalid in (None, False, 2.5, '5', -1, 128):
                    self.assertEqual(post({'orderIndex': invalid, **new})[0], 400)
                self.assertEqual(post(new)[0], 400)
                self.assertEqual(post({**old, 'orderIndex': 0})[0], 400)
                self.assertEqual(post({**new, 'edition': 'cases-1'})[0], 400)
                self.assertEqual(post({**new, 'edition': 'cases-9'})[0], 409)
                self.assertEqual(post({**new, 'version': '0'})[0], 409)
                self.assertEqual(post(old, token='wrong')[0], 403)
        finally:
            server.shutdown()
            server.server_close()
            worker.join()


if __name__ == '__main__':
    unittest.main()
