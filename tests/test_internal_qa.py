import importlib.util
import pathlib
import re
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location('internal_qa', pathlib.Path(__file__).resolve().parents[1] / 'scripts/check-internal-qa.py')
qa = importlib.util.module_from_spec(spec)
spec.loader.exec_module(qa)

MANIFEST = '''<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.orbisaideveloper.astro" android:versionCode="1"><application android:allowBackup="false" android:usesCleartextTraffic="false"><activity-alias android:name=".AuthReturn" android:enabled="false"/></application></manifest>'''

class InternalQa(unittest.TestCase):
    def test_debug_identity_matches_android_source_version(self):
        root = pathlib.Path(__file__).resolve().parents[1]
        gradle = (root / 'android/app/build.gradle').read_text()
        code = re.search(r'^\s*versionCode (\d+)$', gradle, re.MULTILINE).group(1)
        name = re.search(r'^\s*versionName "([^"]+)"$', gradle, re.MULTILINE).group(1)
        check = (root / 'scripts/check-android.py').read_text()
        self.assertIn(f"versionCode='{code}' versionName='{name}'", check)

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
            live = MANIFEST.replace('<application ', '<uses-permission android:name="android.permission.INTERNET"/><application ')
            path.write_text(live)
            self.assertEqual(qa.manifest_check(path, live=True), '1')
            with self.assertRaises(ValueError):
                qa.manifest_check(path)
            for mutation in [live.replace('allowBackup="false"', 'allowBackup="true"'), live.replace('enabled="false"', 'enabled="true"'), live.replace('<application ', '<uses-permission android:name="com.google.android.gms.permission.AD_ID"/><application ')]:
                path.write_text(mutation)
                with self.assertRaises(ValueError):
                    qa.manifest_check(path, live=True)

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
