import importlib.util
import os
import runpy
import pathlib
import re
import tempfile
import unittest
from unittest import mock
import zipfile

spec = importlib.util.spec_from_file_location('internal_qa', pathlib.Path(__file__).resolve().parents[1] / 'scripts/check-internal-qa.py')
qa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(qa)
release_spec = importlib.util.spec_from_file_location('release_version', pathlib.Path(__file__).resolve().parents[1] / 'scripts/astro-release-version.py')
release = importlib.util.module_from_spec(release_spec)
release_spec.loader.exec_module(release)

MANIFEST = '''<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.orbisaideveloper.astro" android:versionCode="1"><uses-feature android:name="android.hardware.microphone" android:required="false"/><application android:allowBackup="false" android:usesCleartextTraffic="false"><activity-alias android:name=".AuthReturn" android:enabled="false"/></application></manifest>'''

class InternalQa(unittest.TestCase):
    def test_live_maya_gateway_guard_agrees_with_signed_workflow_and_offline_policy(self):
        root = pathlib.Path(__file__).resolve().parents[1]
        gradle = (root / 'android/app/build.gradle').read_text()
        validator = (root / 'scripts/validate-live-auth-config.mjs').read_text()
        workflow = (root / '.github/workflows/internal-signed.yml').read_text()
        offline = gradle.split('it.name == "preInternalQaBuild"', 1)[1].split('it.name == "preInternalAuthBuild"', 1)[0]
        live = gradle.split('it.name == "preInternalAuthBuild"', 1)[1].split("tasks.register('writeAstroSonarClasspath')", 1)[0]
        gateway = 'https://orbis-foundation.onrender.com/api/maya/request'
        self.assertIn(f'System.getenv("VITE_MAYA_GATEWAY_URL") != "{gateway}"', live)
        self.assertIn(f"env.VITE_MAYA_GATEWAY_URL==='{gateway}'", validator)
        self.assertIn(f"'live-auth' && '{gateway}' || ''", workflow)
        denied = re.search(r'\[([^\]]+)\]\.any', live)
        self.assertIsNotNone(denied)
        self.assertEqual(set(re.findall(r'"(VITE_[A-Z_]+)"', denied.group(1))),
                         {'VITE_MAYA_RESPONSE_REPORTS', 'VITE_ASTRO_LINK_HOST',
                          'VITE_MAYA_DESIGN_WORKSPACE', 'VITE_MAYA_PUBLISHED_URL',
                          'VITE_MAYA_PUBLISHED_REVISION'})
        self.assertIn('"VITE_MAYA_GATEWAY_URL"', offline)
        self.assertIn('Internal QA requires offline-only configuration', offline)
        self.assertIn('Release blocked: see docs/ANDROID-READINESS.md', gradle)

    def test_debug_identity_uses_stable_development_properties(self):
        root = pathlib.Path(__file__).resolve().parents[1]
        gradle = (root / 'android/app/build.gradle').read_text()
        check = (root / 'scripts/check-android.py').read_text()
        properties = (root / 'android/gradle.properties').read_text()
        for prop in ('astroDevVersionCode', 'astroDevVersionName'):
            self.assertIn(prop, gradle)
            self.assertIn(prop, check)
            self.assertIn(prop + '=', properties)
        self.assertIsNone(re.search(r'^\s*versionCode \d+$', gradle, re.MULTILINE))

    def test_debug_entrypoint_uses_exact_properties_and_rejects_ambiguity(self):
        source = pathlib.Path(__file__).resolve().parents[1] / 'scripts/check-android.py'
        with tempfile.TemporaryDirectory() as directory:
            root = pathlib.Path(directory)
            script = root / 'scripts/check-android.py'
            script.parent.mkdir()
            script.write_text(source.read_text())
            properties = root / 'android/gradle.properties'
            assets = root / 'android/app/src/main/assets/public'
            assets.mkdir(parents=True)
            (assets / 'index.html').write_text('fixture')
            apk = root / 'android/app/build/outputs/apk/debug/app-debug.apk'
            apk.parent.mkdir(parents=True)
            with zipfile.ZipFile(apk, 'w') as archive:
                archive.writestr('assets/public/index.html', 'fixture')
            valid = 'astroDevVersionCode=5\nastroDevVersionName=0.1.4\n'
            properties.write_text(valid)
            badging = ("package: name='com.orbisaideveloper.astro' versionCode='5' versionName='0.1.4' "
                       "targetSdkVersion:'36' application-debuggable application-label:'Astro Kundli'\n"
                       "uses-permission: name='android.permission.RECORD_AUDIO'\n"
                       "uses-feature-not-required: name='android.hardware.microphone'")
            with mock.patch.dict(os.environ, {'ANDROID_HOME': str(root)}), \
                 mock.patch('subprocess.check_output', return_value=badging), \
                 mock.patch('subprocess.run') as verify:
                runpy.run_path(str(script))
                self.assertEqual(verify.call_count, 1)
                for invalid in [valid + 'astroDevVersionCode=6\n',
                                valid.replace('astroDevVersionName=0.1.4', ''),
                                valid.replace('astroDevVersionCode=5', 'astroDevVersionCode='),
                                valid.replace('astroDevVersionCode=5', 'astroDevVersionCode=6')]:
                    properties.write_text(invalid)
                    with self.assertRaises(SystemExit):
                        runpy.run_path(str(script))

    def test_release_version_independent_inputs_and_floor(self):
        release.validate_version('6', '0.1.5', '5')
        release.validate_version('2100000000', '1.0.0', '20')
        for code, name, floor in [('5', '0.1.5', '5'), ('01', '0.1.5', '5'),
                                  ('2100000001', '1.0.0', '5'), ('6', 'bad;name', '5'),
                                  ('6', '0.1.5', '4'), ('6', '0.1.5', '7'),
                                  ('6', '0.1.5', '05'), ('6', '0.1', '5'),
                                  ('6১', '0.1.5', '5'), ('6', '০.1.5', '5'), ('6', '0.1.5', '5১')]:
            with self.subTest(code=code, name=name, floor=floor), self.assertRaises(ValueError):
                release.validate_version(code, name, floor)

    def test_latest_exact_main_push_must_be_green(self):
        sha = 'a' * 40
        base = dict(id=1, head_sha=sha, event='push', head_branch='main', run_number=1,
                    run_attempt=1, status='completed', conclusion='success')
        other = dict(base, head_sha='b' * 40, conclusion='failure', run_number=2)
        self.assertEqual(release.quality_receipt([{'workflow_runs': [base, other]}], sha)['id'], 1)
        for blocked in [dict(base, run_attempt=2, conclusion='failure'),
                        dict(base, run_number=2, status='queued', conclusion=None)]:
            with self.assertRaises(ValueError):
                release.quality_receipt([{'workflow_runs': [base]}, {'workflow_runs': [blocked]}], sha)
        for unrelated in [other, dict(base, event='workflow_dispatch'), dict(base, head_branch='test')]:
            with self.assertRaises(ValueError):
                release.quality_receipt([{'workflow_runs': [unrelated]}], sha)

    def test_existing_signed_candidate_reserves_version(self):
        name = 'astro-internal-auth-signed-' + 'a'*40 + '-6'
        pages = [{'artifacts': [{'name': name}]}]
        release.validate_artifacts(pages, '7')
        for code in ['5', '6']:
            with self.assertRaises(ValueError):
                release.validate_artifacts(pages, code)

    def test_exact_manifest_version_and_name_required(self):
        with tempfile.TemporaryDirectory() as directory:
            path = pathlib.Path(directory) / 'manifest.xml'
            path.write_text(MANIFEST.replace('versionCode="1"', 'versionCode="6" android:versionName="0.1.5"'))
            self.assertEqual(qa.manifest_check(path, expected_code='6', expected_name='0.1.5'), '6')
            for code, name in [('5', '0.1.5'), ('6', '0.1.4'), ('6', None)]:
                with self.assertRaises(ValueError):
                    qa.manifest_check(path, expected_code=code, expected_name=name)

    def test_python_tests_and_vitest_setup_are_sonar_test_sources(self):
        root = pathlib.Path(__file__).resolve().parents[1]
        properties = dict(
            line.split('=', 1)
            for line in (root / 'sonar-project.properties').read_text().splitlines()
            if line.startswith(('sonar.tests=', 'sonar.exclusions=', 'sonar.coverage.exclusions='))
        )
        for test_path in [*(root / 'tests').glob('test_*.py'), root / 'tests/setup.ts']:
            relative = test_path.relative_to(root).as_posix()
            with self.subTest(test=relative):
                self.assertIn(relative, properties['sonar.tests'].split(','))
                self.assertIn(relative, properties['sonar.exclusions'].split(','))
        self.assertTrue((root / 'tests/setup.ts').is_file())
        self.assertNotIn('tests/setup.ts', properties['sonar.coverage.exclusions'].split(','))
        self.assertFalse(any(x.startswith('src/') for x in properties['sonar.coverage.exclusions'].split(',')))

    def test_good_manifest(self):
        with tempfile.TemporaryDirectory() as d:
            path = pathlib.Path(d) / 'manifest.xml'
            path.write_text(MANIFEST)
            self.assertEqual(qa.manifest_check(path), '1')

    def test_rejects_unsafe_manifest(self):
        bad = [
            MANIFEST.replace('com.orbisaideveloper.astro', 'com.orbisaideveloper.khata'),
            MANIFEST.replace('versionCode="1"', 'versionCode="0"'),
            MANIFEST.replace('<application ', '<application android:debuggable="true" '),
            MANIFEST.replace('allowBackup="false"', 'allowBackup="true"'),
            MANIFEST.replace('usesCleartextTraffic="false"', 'usesCleartextTraffic="true"'),
            MANIFEST.replace('<application ', '<uses-permission android:name="android.permission.INTERNET"/><application '),
            MANIFEST.replace('<application ', '<uses-permission android:name="com.google.android.gms.permission.AD_ID"/><application '),
            MANIFEST.replace('<application ', '<uses-permission android:name="android.permission.RECORD_AUDIO"/><application '),
            MANIFEST.replace('enabled="false"', 'enabled="true"'),
            MANIFEST.replace('<activity-alias android:name=".AuthReturn" android:enabled="false"/>', ''),
        ]
        with tempfile.TemporaryDirectory() as d:
            path = pathlib.Path(d) / 'manifest.xml'
            for text in bad:
                with self.subTest(text=text):
                    path.write_text(text)
                    with self.assertRaises(ValueError):
                        qa.manifest_check(path)

    def test_live_auth_manifest_requires_network_but_no_ads_or_backup(self):
        with tempfile.TemporaryDirectory() as d:
            path = pathlib.Path(d) / 'manifest.xml'
            path.write_text(MANIFEST)
            with self.assertRaises(ValueError):
                qa.manifest_check(path, live=True)
            live = MANIFEST.replace('<application ', '<uses-permission android:name="android.permission.INTERNET"/><uses-permission android:name="android.permission.RECORD_AUDIO"/><application ')
            path.write_text(live)
            self.assertEqual(qa.manifest_check(path, live=True), '1')
            with self.assertRaises(ValueError):
                qa.manifest_check(path)
            for mutation in [live.replace('<uses-permission android:name="android.permission.RECORD_AUDIO"/>', ''), live.replace('allowBackup="false"', 'allowBackup="true"'), live.replace('enabled="false"', 'enabled="true"'), live.replace('<application ', '<uses-permission android:name="com.google.android.gms.permission.AD_ID"/><application ')]:
                path.write_text(mutation)
                with self.assertRaises(ValueError):
                    qa.manifest_check(path, live=True)

    def test_microphone_hardware_is_optional_for_both_candidate_modes(self):
        root = pathlib.Path(__file__).resolve().parents[1]
        source = qa.ET.parse(root / 'android/app/src/main/AndroidManifest.xml').getroot()
        feature = source.find("uses-feature[@{http://schemas.android.com/apk/res/android}name='android.hardware.microphone']")
        self.assertIsNotNone(feature)
        self.assertEqual(feature.get(qa.ANDROID + 'required'), 'false')
        optional = '<uses-feature android:name="android.hardware.microphone" android:required="false"/>'
        with tempfile.TemporaryDirectory() as d:
            path = pathlib.Path(d) / 'manifest.xml'
            for replacement in ['', optional.replace('false', 'true'), optional + optional]:
                path.write_text(MANIFEST.replace(optional, replacement))
                with self.assertRaisesRegex(ValueError, 'microphone hardware must be optional'):
                    qa.manifest_check(path)

    def test_payload_parity(self):
        with tempfile.TemporaryDirectory() as d:
            a, b = [pathlib.Path(d) / name for name in ('a.aab', 'b.aab')]
            for path in (a, b):
                with zipfile.ZipFile(path, 'w') as z:
                    for name in ('BundleConfig.pb', 'base/manifest/AndroidManifest.xml', 'base/dex/classes.dex'):
                        z.writestr(name, 'fixture')
                    if path == b:
                        z.writestr('META-INF/TEST.SF', 'synthetic-signature-marker')
            self.assertEqual(qa.payload(a), qa.payload(b))
            with zipfile.ZipFile(b, 'a') as z:
                z.writestr('base/assets/other', 'changed')
            self.assertNotEqual(qa.payload(a), qa.payload(b))

    def test_missing_bundle_content(self):
        with tempfile.TemporaryDirectory() as d:
            path = pathlib.Path(d) / 'invalid.aab'
            with zipfile.ZipFile(path, 'w') as z:
                z.writestr('only.txt', 'not an AAB')
            with self.assertRaises(ValueError):
                qa.payload(path)
