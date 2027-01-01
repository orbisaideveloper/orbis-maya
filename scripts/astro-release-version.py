"""Fail-closed release request and certified source evidence checks."""
import json
import re
import sys


def validate_version(code, name, play_floor):
    if not re.fullmatch(r'[1-9]\d{0,9}', code, flags=re.ASCII) or int(code) > 2100000000:
        raise ValueError('Invalid requested versionCode')
    if not re.fullmatch(r'\d{1,9}\.\d{1,9}\.\d{1,9}', name, flags=re.ASCII):
        raise ValueError('Invalid requested versionName')
    if not re.fullmatch(r'0|[1-9]\d{0,9}', play_floor, flags=re.ASCII) or int(play_floor) >= int(code):
        raise ValueError('Requested code must exceed the verified highest Play code')
    # V5 has already been published; a stale zero/earlier receipt must not pass.
    if int(play_floor) < 5:
        raise ValueError('Play version floor is older than the certified V5 receipt')


def quality_receipt(pages, sha):
    if not re.fullmatch(r'[0-9a-f]{40}', sha):
        raise ValueError('Invalid source SHA')
    runs = [run for page in pages for run in page['workflow_runs']]
    matches = [run for run in runs if run['head_sha'] == sha and
               run['event'] == 'push' and run['head_branch'] == 'main']
    run = max(matches, key=lambda item: (item['run_number'], item['run_attempt']), default=None)
    if not run or run['status'] != 'completed' or run['conclusion'] != 'success':
        raise ValueError('Exact source latest Main Quality run is not green')
    return {key: run[key] for key in ('id', 'head_sha', 'run_number', 'run_attempt', 'status', 'conclusion')}


def validate_artifacts(pages, code):
    # Existing retained signing artifacts reserve codes; expired/missing records
    # cannot substitute for the mandatory independently verified Play floor.
    for page in pages:
        for artifact in page['artifacts']:
            match = re.fullmatch(r'astro-internal-(?:auth|qa)-signed-[0-9a-f]{40}-([1-9]\d{0,9})',
                                 artifact['name'], flags=re.ASCII)
            if match and int(match[1]) >= int(code):
                raise ValueError('Version code must exceed existing signed artifact codes')


if __name__ == '__main__':
    action, *args = sys.argv[1:]
    if action == 'version':
        validate_version(*args)
    elif action == 'quality':
        print(json.dumps(quality_receipt(json.load(sys.stdin), *args)))
    elif action == 'artifacts':
        validate_artifacts(json.load(sys.stdin), *args)
    else:
        raise ValueError('Unknown release validation action')
