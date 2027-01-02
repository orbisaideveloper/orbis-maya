"""Host regression for the fail-closed native report verifier; no execution evidence fabricated."""
import pathlib
import subprocess
import sys
import tempfile
import unittest

CHECKER = pathlib.Path(__file__).resolve().parents[1] / 'scripts/check-native-coverage.py'


class NativeCoverageGateTest(unittest.TestCase):
    def check_report(self, report):
        with tempfile.TemporaryDirectory() as root:
            root_path = pathlib.Path(root)
            package = root_path / 'android/app/src/main/java/com/example'
            package.mkdir(parents=True)
            (package / 'Demo.java').write_text('class Demo {}', encoding='utf-8')
            path = root_path / 'report.xml'
            path.write_text(report, encoding='utf-8')
            return subprocess.run([sys.executable, str(CHECKER), str(path)], cwd=root,
                                  capture_output=True, text=True, check=False)

    def test_complete(self):
        report = '<report><package name="com/example"><sourcefile name="Demo.java"><counter type="LINE" missed="0" covered="10"/><counter type="BRANCH" missed="0" covered="2"/></sourcefile></package></report>'
        result = self.check_report(report)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn('100% lines and branches', result.stdout)

    def test_uncovered_line_or_branch_fails(self):
        for counter in ('LINE', 'BRANCH'):
            with self.subTest(counter=counter):
                line_missed = int(counter == 'LINE')
                branch_missed = int(counter == 'BRANCH')
                report = f'<report><package name="com/example"><sourcefile name="Demo.java"><counter type="LINE" missed="{line_missed}" covered="10"/><counter type="BRANCH" missed="{branch_missed}" covered="2"/></sourcefile></package></report>'
                result = self.check_report(report)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(f'Native {counter} coverage below 100%', result.stderr)

    def test_failure_identifies_exact_missed_lines_and_branches(self):
        report = '<report><package name="com/example"><sourcefile name="Demo.java"><line nr="12" mi="3" ci="0" mb="0" cb="0"/><line nr="19" mi="1" ci="3" mb="1" cb="1"/><counter type="LINE" missed="1" covered="1"/><counter type="BRANCH" missed="1" covered="1"/></sourcefile></package></report>'
        result = self.check_report(report)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('Native LINE coverage below 100%', result.stderr)
        self.assertIn('lines=12', result.stderr)
        self.assertIn('Native BRANCH coverage below 100%', result.stderr)
        self.assertIn('lines=19', result.stderr)

    def test_missing_production_source_fails(self):
        result = self.check_report('<report/>')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('inventory mismatch', result.stderr)

    def test_empty_line_report_fails(self):
        result = self.check_report('<report><package name="com/example"><sourcefile name="Demo.java"/></package></report>')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('Missing executable line coverage', result.stderr)


if __name__ == '__main__':
    unittest.main()
