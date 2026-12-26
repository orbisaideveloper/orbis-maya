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
for package in root.iter('package'):
    for file in package.findall('sourcefile'):
        name = package.attrib['name'] + '/' + file.attrib['name']
        if name in expected:
            counters = {c.attrib['type']: (int(c.attrib['missed']), int(c.attrib['covered']))
                        for c in file.findall('counter')}
            if name in actual:
                sys.exit(f'Duplicate native coverage source: {name}')
            actual[name] = counters
if set(actual) != expected:
    sys.exit(f'Native coverage inventory mismatch: missing {sorted(expected - set(actual))}')
for name, counters in sorted(actual.items()):
    for metric in ('LINE', 'BRANCH'):
        missed, covered = counters.get(metric, (0, 0))
        if metric == 'LINE' and not covered:
            sys.exit(f'Missing executable line coverage: {name}')
        if missed:
            sys.exit(f'Native {metric} coverage below 100%: {name}, missed={missed}, covered={covered}')
        print(f'{name} {metric}: {covered}/{covered}')
print('Native production coverage: PASS (100% lines and branches)')
