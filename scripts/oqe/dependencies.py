"""ORBIS dependency preflight: static manifest integrity, separate fresh Gradle proof."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import shutil
import tempfile
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

NS = {"m": "https://schema.gradle.org/dependency-verification"}
NPM_FILES = ("package.json", "package-lock.json")
GRADLE_XML = "android/gradle/verification-metadata.xml"
CONFIG = {
    "VITE_SUPABASE_URL", "VITE_SUPABASE_ANON_KEY", "VITE_ORBIS_CUSTOMER_API_URL",
    "VITE_MAYA_GATEWAY_URL", "VITE_ASTRO_LINK_HOST", "VITE_MAYA_DELETION",
    "VITE_MAYA_RESPONSE_REPORTS", "VITE_MAYA_DESIGN_WORKSPACE",
    "VITE_MAYA_PUBLISHED_URL", "VITE_MAYA_PUBLISHED_REVISION",
    "ORBIS_ASTRO_LIVE_AUTH_CANDIDATE",
}
AUTH_FIXTURE = {
    "ORBIS_ASTRO_LIVE_AUTH_CANDIDATE": "enabled",
    "VITE_ORBIS_CUSTOMER_API_URL": "https://orbis-admin-staging.onrender.com",
    "VITE_SUPABASE_URL": "https://aqcwhqdzniruvoqwfsij.supabase.co",
    "VITE_SUPABASE_ANON_KEY": "sb_publishable_synthetic_oqe_metadata_only",
    "VITE_MAYA_DELETION": "enabled",
    "VITE_MAYA_GATEWAY_URL": "https://orbis-foundation.onrender.com/api/maya/request",
}


def dependency_input(path):
    return (path in (*NPM_FILES, GRADLE_XML, "capacitor.config.json",
                     "scripts/astro-sdk-bootstrap.sh", "scripts/oqe/check.mjs",
                     ".github/workflows/quality.yml", ".github/workflows/internal-signed.yml")
            or path.startswith("scripts/oqe/dependenc")
            or path.startswith("android/") and (
                path.endswith((".gradle", ".gradle.kts", ".properties", ".toml", ".lockfile"))
                or path.startswith("android/gradle/")))


def validate_npm_entry(name, entry):
    if not entry.get("version") or entry.get("link") or not entry.get("resolved", "").startswith("https://registry.npmjs.org/"):
        raise ValueError("OQE_NPM_UNPINNED_SOURCE " + name)
    value = entry.get("integrity", "")
    if not re.fullmatch(r"sha512-[A-Za-z0-9+/]+={0,2}", value):
        raise ValueError("OQE_NPM_MISSING_SRI " + name)
    if len(base64.b64decode(value[7:], validate=True)) != 64:
        raise ValueError("OQE_NPM_INVALID_SRI " + name)


def npm_integrity(package, lock):
    if lock.get("lockfileVersion") != 3 or "" not in lock.get("packages", {}):
        raise ValueError("OQE_NPM_LOCK_VERSION")
    root = lock["packages"][""]
    for field in ("name", "version", "dependencies", "devDependencies", "optionalDependencies", "peerDependencies"):
        if package.get(field, {}) != root.get(field, {}):
            raise ValueError("OQE_NPM_LOCK_DRIFT " + field)
    count = 0
    for name, entry in lock["packages"].items():
        if not name:
            continue
        validate_npm_entry(name, entry)
        count += 1
    if not count:
        raise ValueError("OQE_NPM_EMPTY_LOCK")
    return count


def add_gradle_artifact_pin(coordinate, artifact, pins):
    key = (*coordinate, artifact.get("name", ""))
    checks = artifact.findall("m:sha256", NS)
    if not key[-1] or key in pins or len(checks) != 1 or len(artifact) != 1:
        raise ValueError("OQE_GRADLE_PIN_INVALID " + ":".join(key))
    value = checks[0].get("value", "")
    if not re.fullmatch(r"[0-9a-f]{64}", value) or len(checks[0]):
        raise ValueError("OQE_GRADLE_SHA256_INVALID " + ":".join(key))
    pins[key] = value


def gradle_pins(data):
    root = ET.fromstring(data)
    config = root.find("m:configuration", NS)
    if config is None or config.findtext("m:verify-metadata", namespaces=NS) != "true":
        raise ValueError("OQE_GRADLE_METADATA_DISABLED")
    allowed = {f"{{{NS['m']}}}verify-metadata", f"{{{NS['m']}}}verify-signatures"}
    if any(child.tag not in allowed for child in config):
        raise ValueError("OQE_GRADLE_VERIFICATION_BYPASS")
    pins = {}
    coords = set()
    for c in root.findall("m:components/m:component", NS):
        coordinate = tuple(c.get(k, "") for k in ("group", "name", "version"))
        if not all(coordinate) or coordinate in coords:
            raise ValueError("OQE_GRADLE_COMPONENT_DUPLICATE")
        coords.add(coordinate)
        for artifact in c.findall("m:artifact", NS):
            add_gradle_artifact_pin(coordinate, artifact, pins)
    if not pins:
        raise ValueError("OQE_GRADLE_EMPTY_PINS")
    return pins


def check_preserved(previous, current):
    for key, value in previous.items():
        if current.get(key) != value:
            raise ValueError("OQE_GRADLE_PIN_REMOVED_OR_CHANGED " + ":".join(key))


def wrapper_properties(text):
    pairs = {}
    for line in text.splitlines():
        if line.startswith("#"):
            continue
        key, separator, value = line.partition("=")
        if separator:
            pairs[key] = value
    return pairs


def wrapper_manifest(text):
    pairs = wrapper_properties(text)
    url = pairs.get("distributionUrl", "").replace("\\:", ":")
    if not re.fullmatch(r"https://services\.gradle\.org/distributions/gradle-[0-9.]+-bin\.zip", url):
        raise ValueError("OQE_GRADLE_WRAPPER_URL")
    if pairs.get("validateDistributionUrl") != "true" or not re.fullmatch(r"[0-9a-f]{64}", pairs.get("distributionSha256Sum", "")):
        raise ValueError("OQE_GRADLE_WRAPPER_UNPINNED")
    return url


def sdk_files(sdk):
    required = ("platforms/android-36/android.jar", "build-tools/36.0.0/aapt",
                "build-tools/36.0.0/aapt2", "platform-tools/adb")
    absent = [p for p in required if not (sdk / p).is_file()]
    if absent:
        raise RuntimeError("OQE_NATIVE_SDK_INCOMPLETE " + ", ".join(absent))


def toolchain(env):
    sdk = env.get("ANDROID_HOME") or env.get("ANDROID_SDK_ROOT")
    if not sdk:
        raise RuntimeError("OQE_NATIVE_SDK_MISSING: fresh dependency proof blocked")
    sdk_files(Path(sdk))
    java = str(Path(env["JAVA_HOME"]) / "bin/java") if env.get("JAVA_HOME") else shutil.which("java")
    javac = str(Path(env["JAVA_HOME"]) / "bin/javac") if env.get("JAVA_HOME") else shutil.which("javac")
    if not java or not javac or not Path(java).is_file() or not Path(javac).is_file():
        raise RuntimeError("OQE_JDK_MISSING")
    result = subprocess.run([java, "-version"], capture_output=True, text=True, env=env, timeout=15)
    if result.returncode or not re.search(r'version "21(?:[."]|$)', result.stderr + result.stdout):
        raise RuntimeError("OQE_JDK_21_REQUIRED")


def java_proxy_options(env):
    value = env.get("HTTPS_PROXY") or env.get("https_proxy") or env.get("HTTP_PROXY") or env.get("http_proxy")
    if not value:
        return ""
    proxy = urlsplit(value)
    if proxy.scheme not in ("http", "https") or not proxy.hostname or proxy.username or proxy.password:
        raise ValueError("OQE_UNSUPPORTED_PROXY")
    if not re.fullmatch(r"[A-Za-z0-9.-]+", proxy.hostname):
        raise ValueError("OQE_UNSUPPORTED_PROXY_HOST")
    port = proxy.port or (443 if proxy.scheme == "https" else 80)
    return f"-Dhttps.proxyHost={proxy.hostname} -Dhttps.proxyPort={port} -Dhttp.proxyHost={proxy.hostname} -Dhttp.proxyPort={port}"


def run_checked(command, cwd, env, executor=subprocess.run):
    result = executor(command, cwd=cwd, env=env, check=False, timeout=1800,
                      stdout=sys.stderr, stderr=sys.stderr)
    if result.returncode:
        raise RuntimeError(f"OQE_DEPENDENCY_STAGE_FAILED {command[0]} exit={result.returncode}")


def fresh_native(root, executor=subprocess.run, environment=None, check_toolchain=toolchain):
    env = dict(os.environ if environment is None else environment)
    for name in CONFIG:
        env[name] = ""
    # No pre-existing dependency cache, init scripts or verification exemptions.
    # SDK/JDK may be reused; the official repository definitions are unchanged.
    env.pop("GRADLE_USER_HOME", None)
    env.pop("GRADLE_OPTS", None)
    env.pop("JAVA_TOOL_OPTIONS", None)
    env.pop("JDK_JAVA_OPTIONS", None)
    env.pop("_JAVA_OPTIONS", None)
    proxy_options = java_proxy_options(env)
    if proxy_options:
        env["JAVA_TOOL_OPTIONS"] = proxy_options
    env["CI"] = "true"
    check_toolchain(env)
    cache_root = root / ".cache" / "oqe"
    cache_root.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="gradle-fresh-", dir=cache_root) as home:
        env["GRADLE_USER_HOME"] = home
        run_checked(["npm", "ci", "--ignore-scripts", "--no-fund"], root, env, executor)
        run_checked(["npm", "run", "android:sync"], root, env, executor)
        args = ["./gradlew", "--no-daemon", "--dependency-verification", "strict", "--refresh-dependencies", "--rerun-tasks"]
        # Metadata + native and unit-test classpaths; no emulator or signing.
        run_checked([*args, ":app:checkDebugAarMetadata", ":app:checkDebugAndroidTestAarMetadata",
                     ":app:testDebugUnitTest", ":app:writeAstroSonarClasspath",
                     ":app:checkInternalQaAarMetadata", "--init-script", str(root / "scripts/oqe/dependency-graph.init.gradle"), ":app:oqeResolveTestPlatformMetadata"], root / "android", env, executor)
        # Only the public, synthetic configuration required by the candidate's guard.
        run_checked([*filter(lambda arg: arg != "--refresh-dependencies", args), ":app:checkInternalAuthAarMetadata"], root / "android",
                    {**env, **AUTH_FIXTURE}, executor)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="HEAD")
    parser.add_argument("--fresh", action="store_true", help="force clean-cache Android dependency resolution")
    parser.add_argument("--ci", action="store_true", help="static check; required independent native CI remains authoritative")
    parser.add_argument("--static-only", action="store_true", help="diagnostic only; never fresh certification")
    args = parser.parse_args()
    if (args.ci and (args.fresh or args.static_only or os.environ.get("GITHUB_ACTIONS") != "true")) or (args.static_only and args.fresh):
        raise ValueError("OQE_INVALID_CI_MODE")
    root = Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip())
    git = lambda *a: subprocess.check_output(["git", *a], cwd=root)
    base = git("rev-parse", "--verify", args.base + "^{commit}").decode().strip()
    changed = set(git("diff", "--name-only", "-z", base).decode().split("\0"))
    changed.update(git("ls-files", "--others", "--exclude-standard", "-z").decode().split("\0"))
    inputs = sorted(p for p in changed if dependency_input(p))
    package, lock = (json.loads((root / p).read_text()) for p in NPM_FILES)
    raw = (root / GRADLE_XML).read_bytes()
    current = gradle_pins(raw)
    check_preserved(gradle_pins(git("show", base + ":" + GRADLE_XML)), current)
    result = {"schema": "orbis.oqe.dependencies.v1", "base": base,
              "npmLockedPackages": npm_integrity(package, lock),
              "gradleSha256Pins": len(current), "changedDependencyInputs": inputs,
              "metadataSha256": hashlib.sha256(raw).hexdigest(),
              "gradleWrapper": wrapper_manifest((root / "android/gradle/wrapper/gradle-wrapper.properties").read_text()),
              "nativeResolution": "NOT_REQUIRED_UNCHANGED"}
    if args.static_only:
        result["nativeResolution"] = "NOT_RUN_STATIC_DIAGNOSTIC"
    elif args.ci:
        result["nativeResolution"] = "DEFERRED_TO_REQUIRED_NATIVE_CI"
    elif args.fresh or inputs:
        dependency_paths = [p for p in git("ls-files", "-z").decode().split("\0") if p and dependency_input(p)]
        before = {p: hashlib.sha256((root / p).read_bytes()).hexdigest() for p in dependency_paths}
        fresh_native(root)
        after = {p: hashlib.sha256((root / p).read_bytes()).hexdigest() for p in dependency_paths}
        if before != after:
            raise RuntimeError("OQE_DEPENDENCY_INPUT_DRIFT_AFTER_SYNC")
        result["nativeResolution"] = "PASS_FRESH_STRICT"
    result["status"] = "PASS_STATIC_ONLY" if args.static_only else "PASS_SCOPED"
    print(json.dumps(result))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, RuntimeError, OSError, ET.ParseError, subprocess.SubprocessError) as exc:
        print(json.dumps({"schema": "orbis.oqe.dependencies.v1", "status": "FAIL", "error": str(exc)}))
        sys.exit(1)
