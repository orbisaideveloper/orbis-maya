"""Fail-closed SDK bootstrap checks; no fake SDK or coverage success."""
import os
import pathlib
import subprocess
import tempfile
import unittest

BOOTSTRAP = pathlib.Path(__file__).resolve().parents[1] / 'scripts/astro-sdk-bootstrap.sh'


class SdkBootstrapTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = pathlib.Path(self.temp.name) / 'sdk'
        self.env = {**os.environ, 'GITHUB_ACTIONS': 'false'}
        self.assertTrue(self.env.get('JAVA_HOME'), 'A verified JDK is required for host bootstrap tests')

    def run_bootstrap(self, mode, *args):
        return subprocess.run(['/bin/bash', str(BOOTSTRAP), str(self.root), mode, *map(str, args)],
                              env=self.env, capture_output=True, text=True, check=False)

    def test_rejects_unknown_mode_without_install(self):
        result = self.run_bootstrap('--unknown')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('unknown bootstrap mode', result.stderr)
        self.assertFalse(self.root.exists())

    def test_requires_jdk(self):
        self.env['JAVA_HOME'] = str(self.root / 'missing-java')
        result = self.run_bootstrap('--tools-only')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('verified JDK is required', result.stderr)
        self.assertFalse(self.root.exists())

    def test_refuses_full_install_outside_isolated_runner(self):
        result = self.run_bootstrap('--emulator')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('isolated GitHub CI operation', result.stderr)
        self.assertFalse(self.root.exists())

    def test_refuses_existing_root_including_inherited_sdk(self):
        self.root.mkdir()
        result = self.run_bootstrap('--tools-only')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('must be new', result.stderr)

    def test_corrupted_archive_fails_before_execution(self):
        archive = pathlib.Path(self.temp.name) / 'bad.zip'
        archive.write_bytes(b'not an approved archive')
        result = self.run_bootstrap('--tools-only', archive)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('SHA256 mismatch', result.stderr)
        self.assertFalse((self.root / 'cmdline-tools/latest/bin/sdkmanager').exists())


if __name__ == '__main__':
    unittest.main()
