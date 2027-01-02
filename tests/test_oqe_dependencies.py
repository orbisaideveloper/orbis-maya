import base64
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

path = Path(__file__).resolve().parents[1] / "scripts/oqe/dependencies.py"
spec = importlib.util.spec_from_file_location("oqe_dependencies", path)
dep = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dep)

PIN = "a" * 64
SRI = "sha512-" + base64.b64encode(b"a" * 64).decode()


def xml(pin=PIN, metadata="true", extra=""):
    return f'''<verification-metadata xmlns="{dep.NS['m']}">
<configuration><verify-metadata>{metadata}</verify-metadata><verify-signatures>false</verify-signatures>{extra}</configuration>
<components><component group="example" name="component" version="1.0">
<artifact name="component-1.0.module"><sha256 value="{pin}"/></artifact>
</component></components></verification-metadata>'''


class DependencyTests(unittest.TestCase):
    def test_current_repo_static_manifests(self):
        root = path.parents[2]
        package, lock = (json.loads((root / p).read_text()) for p in dep.NPM_FILES)
        self.assertGreater(dep.npm_integrity(package, lock), 0)
        self.assertGreater(len(dep.gradle_pins((root / dep.GRADLE_XML).read_bytes())), 0)

    def test_npm_lock_drift_and_missing_integrity(self):
        package = {"name": "example", "dependencies": {"a": "1.0.0"}}
        lock = {"lockfileVersion": 3, "packages": {"": package.copy(), "node_modules/a": {
            "version": "1.0.0", "resolved": "https://registry.npmjs.org/a/-/a-1.0.0.tgz", "integrity": SRI}}}
        self.assertEqual(dep.npm_integrity(package, lock), 1)
        with self.assertRaisesRegex(ValueError, "LOCK_DRIFT"):
            dep.npm_integrity({**package, "dependencies": {"a": "2.0.0"}}, lock)
        lock["packages"]["node_modules/a"].pop("integrity")
        with self.assertRaisesRegex(ValueError, "MISSING_SRI"):
            dep.npm_integrity(package, lock)

    def test_untrusted_npm_source_rejected(self):
        package = {"name": "example"}
        lock = {"lockfileVersion": 3, "packages": {"": package, "node_modules/a": {
            "version": "1", "resolved": "https://unknown.example/a.tgz", "integrity": SRI}}}
        with self.assertRaisesRegex(ValueError, "UNPINNED_SOURCE"):
            dep.npm_integrity(package, lock)

    def test_strict_gradle_and_checksum_format(self):
        self.assertEqual(len(dep.gradle_pins(xml())), 1)
        for bad in [xml(metadata="false"), xml(pin="not-a-hash"), xml(extra="<trusted-artifacts/>")]:
            with self.assertRaises(ValueError):
                dep.gradle_pins(bad)

    def test_pin_component_and_artifact_duplicates_fail_closed(self):
        component = xml().split("<component group=", 1)[1].split("</component>", 1)[0]
        duplicate_component = xml().replace("</components>", "<component group=" + component + "</component></components>")
        duplicate_artifact = xml().replace("</component>", f'<artifact name="component-1.0.module"><sha256 value="{PIN}"/></artifact></component>')
        with self.assertRaisesRegex(ValueError, "COMPONENT_DUPLICATE"):
            dep.gradle_pins(duplicate_component)
        with self.assertRaisesRegex(ValueError, "PIN_INVALID"):
            dep.gradle_pins(duplicate_artifact)

    def test_short_and_invalid_npm_integrity_fail_closed(self):
        package = {"name": "example"}
        entry = {"version": "1", "resolved": "https://registry.npmjs.org/a/-/a-1.tgz"}
        for integrity, reason in [("sha512-YQ==", "INVALID_SRI"), ("sha512-!", "MISSING_SRI")]:
            lock = {"lockfileVersion": 3, "packages": {"": package.copy(), "node_modules/a": {**entry, "integrity": integrity}}}
            with self.assertRaisesRegex(ValueError, reason):
                dep.npm_integrity(package, lock)

    def test_missing_or_changed_metadata_pin_blocks(self):
        old = dep.gradle_pins(xml())
        for new in [{}, dep.gradle_pins(xml(pin="b" * 64))]:
            with self.assertRaisesRegex(ValueError, "PIN_REMOVED_OR_CHANGED"):
                dep.check_preserved(old, new)
        dep.check_preserved(old, {**old, ("g", "n", "1", "n.pom"): PIN})

    def test_dependency_trigger_is_not_ordinary_ui_edit(self):
        for p in ["package-lock.json", "android/app/build.gradle", "android/gradle/verification-metadata.xml",
                  "android/gradle/wrapper/gradle-wrapper.jar", "scripts/oqe/dependencies.py"]:
            self.assertTrue(dep.dependency_input(p))
        self.assertFalse(dep.dependency_input("src/HomeScreen.tsx"))

    def test_fresh_run_only_synthetic_config_and_no_cache_reuse(self):
        calls = []
        def execute(cmd, **kwargs):
            calls.append((cmd, dict(kwargs["env"])))
            home = Path(kwargs["env"]["GRADLE_USER_HOME"])
            self.assertTrue(home.is_dir())
            if len(calls) == 1:
                self.assertEqual(list(home.iterdir()), [])
            return subprocess.CompletedProcess(cmd, 0)
        with tempfile.TemporaryDirectory() as tmp:
            dep.fresh_native(Path(tmp), execute, {"ANDROID_HOME": "/fixture/sdk",
                "GRADLE_USER_HOME": "/stale/cache", "VITE_SUPABASE_ANON_KEY": "secret-fixture"}, check_toolchain=lambda env: None)
            self.assertEqual(len(calls), 4)
            self.assertTrue(all(c[1]["GRADLE_USER_HOME"] != "/stale/cache" for c in calls))
            self.assertTrue(all(c[1]["VITE_SUPABASE_ANON_KEY"] == "" for c in calls[:3]))
            self.assertEqual(calls[-1][1]["VITE_SUPABASE_ANON_KEY"], dep.AUTH_FIXTURE["VITE_SUPABASE_ANON_KEY"])
            self.assertTrue(all(c[1]["VITE_MAYA_GATEWAY_URL"] == "" for c in calls[:3]))
            self.assertEqual(calls[-1][1]["VITE_MAYA_GATEWAY_URL"], "https://orbis-foundation.onrender.com/api/maya/request")
            self.assertIn("--dependency-verification", calls[2][0])
            self.assertIn("strict", calls[2][0])
            self.assertIn(":app:oqeResolveTestPlatformMetadata", calls[2][0])
            self.assertFalse(Path(calls[0][1]["GRADLE_USER_HOME"]).exists())

    def test_failed_fresh_resolution_blocks_and_does_not_continue(self):
        calls = []
        def execute(cmd, **kwargs):
            calls.append(cmd)
            return subprocess.CompletedProcess(cmd, 1 if len(calls) == 3 else 0)
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaisesRegex(RuntimeError, "STAGE_FAILED"):
                dep.fresh_native(Path(tmp), execute, {"ANDROID_HOME": "/fixture/sdk"}, check_toolchain=lambda env: None)
        self.assertEqual(len(calls), 3)

    def test_wrapper_properties_preserve_values_and_last_assignment(self):
        text = "key=old\r\n\r\nno separator\nkey=a=b=c\n#key=ignored\nempty=\n spaced = value "
        self.assertEqual(dep.wrapper_properties(text), {
            "key": "a=b=c", "empty": "", " spaced ": " value ",
        })

    def test_wrapper_manifest_requires_pinned_official_distribution(self):
        fixture = "distributionUrl=https\\://services.gradle.org/distributions/gradle-8.14.3-bin.zip\nvalidateDistributionUrl=true\ndistributionSha256Sum=" + PIN
        self.assertIn("gradle-8.14.3", dep.wrapper_manifest(fixture))
        for bad in [fixture.replace(PIN, ""), fixture.replace("services.gradle.org", "untrusted.example"), fixture.replace("true", "false")]:
            with self.assertRaises(ValueError):
                dep.wrapper_manifest(bad)

    def test_sdk_missing_component_fails_early(self):
        with tempfile.TemporaryDirectory() as tmp:
            sdk = Path(tmp)
            with self.assertRaisesRegex(RuntimeError, "SDK_INCOMPLETE"):
                dep.sdk_files(sdk)
            for name in ("platforms/android-36/android.jar", "build-tools/36.0.0/aapt",
                         "build-tools/36.0.0/aapt2", "platform-tools/adb"):
                f = sdk / name
                f.parent.mkdir(parents=True, exist_ok=True)
                f.touch()
            dep.sdk_files(sdk)

    def test_proxy_is_explicit_and_credentials_rejected(self):
        self.assertEqual(dep.java_proxy_options({}), "")
        self.assertIn("-Dhttps.proxyPort=8080", dep.java_proxy_options({"HTTPS_PROXY": "http://proxy.example:8080"}))
        with self.assertRaisesRegex(ValueError, "UNSUPPORTED_PROXY"):
            dep.java_proxy_options({"HTTPS_PROXY": "http://alice:secret@example:8080"})

    def test_missing_sdk_is_blocked_not_success(self):
        with tempfile.TemporaryDirectory() as tmp:
            with self.assertRaisesRegex(RuntimeError, "SDK_MISSING"):
                dep.fresh_native(Path(tmp), environment={})


if __name__ == "__main__":
    unittest.main()
