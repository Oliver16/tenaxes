"""Accept a routed answer object, a batch array or a JSON Lines stream."""
import argparse
import json
import sys
from . import score


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--jsonl', action='store_true')
    args = parser.parse_args()

    def emit(value):
        sys.stdout.write(json.dumps(value, separators=(',', ':'), allow_nan=False) + '\n')
        sys.stdout.flush()

    if args.jsonl:
        for line in sys.stdin.buffer:
            if line.strip():
                emit(score(json.loads(line)))
    else:
        value = json.load(sys.stdin.buffer)
        emit([score(answers) for answers in value] if isinstance(value, list) else score(value))


if __name__ == '__main__':
    main()
