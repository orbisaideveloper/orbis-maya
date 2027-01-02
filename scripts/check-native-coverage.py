#!/usr/bin/env python3
"""Check genuine instrumented production coverage, not test source or generated classes."""
import pathlib
import sys
import xml.etree.ElementTree as ET

source = pathlib.Path('android/app/src/main/java')
expected = {p.relative_to(source).as_posix() for p in source.rglob('*.java')}
if not expected:
    sys.exit('No Android production Java sources found')
root = ET.parse(sys.argv[1]).getroot()
actual = {}
missed_lines = {}
for package in root.iter('package'):
    for file in package.findall('sourcefile'):
        name = package.attrib['name'] + '/' + file.attrib['name']
        if name in expected:
            counters = {c.attrib['type']: (int(c.attrib['missed']), int(c.attrib['covered']))
                        for c in file.findall('counter')}
            if name in actual:
                sys.exit(f'Duplicate native coverage source: {name}')
            actual[name] = counters
            missed_lines[name] = {
                'LINE': [line.attrib['nr'] for line in file.findall('line')
                         if int(line.attrib.get('mi', '0')) > 0 and int(line.attrib.get('ci', '0')) == 0],
                'BRANCH': [line.attrib['nr'] for line in file.findall('line') if int(line.attrib.get('mb', '0')) > 0],
            }
if set(actual) != expected:
    sys.exit(f'Native coverage inventory mismatch: missing {sorted(expected - set(actual))}')
failures = []
for name, counters in sorted(actual.items()):
    for metric in ('LINE', 'BRANCH'):
        missed, covered = counters.get(metric, (0, 0))
        if metric == 'LINE' and not covered:
            failures.append(f'Missing executable line coverage: {name}')
            continue
        if missed:
            details = ','.join(missed_lines[name][metric]) or 'not present in report'
            failures.append(f'Native {metric} coverage below 100%: {name}, missed={missed}, covered={covered}, lines={details}')
            continue
        print(f'{name} {metric}: {covered}/{covered}')
if failures:
    sys.exit('\n'.join(failures))
print('Native production coverage: PASS (100% lines and branches)')
