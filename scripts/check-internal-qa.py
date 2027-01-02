#!/usr/bin/env python3
"""Validate a narrow, non-networked Astro Internal QA bundle."""
import hashlib
import os
import pathlib
import sys
import xml.etree.ElementTree as ET
import zipfile

ANDROID = '{http://schemas.android.com/apk/res/android}'
PACKAGE = 'com.orbisaideveloper.astro'

def require(condition, message):
    if not condition:
        raise ValueError(message)

def manifest_check(path, live=False, expected_code=None, expected_name=None):
    root = ET.parse(path).getroot()
    require(root.get('package') == PACKAGE, 'wrong package')
    code = root.get(ANDROID + 'versionCode', '')
    require(code.isdecimal() and 0 < int(code) <= 2100000000, 'invalid version code')
    require((expected_code is None) == (expected_name is None), 'incomplete expected version')
    if expected_code is not None:
        require(code == expected_code, 'unexpected version code')
        require(root.get(ANDROID + 'versionName') == expected_name, 'unexpected version name')
    app = root.find('application')
    require(app is not None, 'missing application')
    require(app.get(ANDROID + 'debuggable', 'false') == 'false', 'debuggable')
    require(app.get(ANDROID + 'allowBackup') == 'false', 'backup enabled')
    require(app.get(ANDROID + 'usesCleartextTraffic') == 'false', 'cleartext enabled')
    permissions = {item.get(ANDROID + 'name') for item in root if item.tag.startswith('uses-permission')}
    require('com.google.android.gms.permission.AD_ID' not in permissions, 'advertising permission')
    require(('android.permission.INTERNET' in permissions) == live, 'incorrect network permission for candidate mode')
    require(('android.permission.RECORD_AUDIO' in permissions) == live, 'incorrect microphone permission for candidate mode')
    microphones = [item for item in root.findall('uses-feature') if item.get(ANDROID + 'name') == 'android.hardware.microphone']
    require(len(microphones) == 1 and microphones[0].get(ANDROID + 'required') == 'false', 'microphone hardware must be optional')
    aliases = [item for item in app.findall('activity-alias') if item.get(ANDROID + 'name', '').endswith('.AuthReturn')]
    require(len(aliases) == 1 and aliases[0].get(ANDROID + 'enabled') == 'false', 'auth link enabled or missing')
    return code

def payload(path):
    with zipfile.ZipFile(path) as archive:
        require(archive.testzip() is None, 'corrupt bundle')
        files = [item for item in archive.infolist() if not item.is_dir()]
        require(len({item.filename for item in files}) == len(files), 'duplicate archive entries')
        data = {item.filename: hashlib.sha256(archive.read(item)).hexdigest() for item in files
                if not item.filename.upper().startswith('META-INF/')}
        require('BundleConfig.pb' in data and 'base/manifest/AndroidManifest.xml' in data and
                'base/dex/classes.dex' in data, 'missing Android bundle content')
        return data

def main(args):
    live = bool(args and args[0] == '--live-auth')
    if live:
        args = args[1:]
    require(len(args) in (2, 3), 'usage: [--live-auth] manifest unsigned [signed]')
    code = manifest_check(
        pathlib.Path(args[0]), live=live,
        expected_code=os.environ.get('ORBIS_ASTRO_RELEASE_CODE'),
        expected_name=os.environ.get('ORBIS_ASTRO_RELEASE_NAME'))
    original = payload(pathlib.Path(args[1]))
    if len(args) == 3:
        require(original == payload(pathlib.Path(args[2])), 'signed payload differs')
        print('Internal QA payload parity: PASS')
    label = 'Internal Auth' if live else 'Internal QA'
    print(f'{label} manifest and bundle: PASS (versionCode {code})')

if __name__ == '__main__':
    main(sys.argv[1:])
