"""Verify the actual debug APK. Only standard library and SDK build-tools required."""
import hashlib
import os
from pathlib import Path
import subprocess
import zipfile

def development_property(lines, key):
    prefix = key + "="
    values = [line.removeprefix(prefix) for line in lines if line.startswith(prefix)]
    if len(values) != 1 or not values[0]:
        raise SystemExit("Missing or ambiguous debug property: " + key)
    return values[0]


root = Path(__file__).resolve().parents[1]
apk = root / "android/app/build/outputs/apk/debug/app-debug.apk"
tools = Path(os.environ["ANDROID_HOME"]) / "build-tools/36.0.0"
output = subprocess.check_output([tools / "aapt", "dump", "badging", apk], text=True)
dev_properties = (root / "android/gradle.properties").read_text().splitlines()
dev_code = development_property(dev_properties, "astroDevVersionCode")
dev_name = development_property(dev_properties, "astroDevVersionName")
identity = (f"package: name='com.orbisaideveloper.astro' versionCode='{dev_code}' "
            f"versionName='{dev_name}'")
if not output.startswith(identity) or "targetSdkVersion:'36'" not in output or "application-debuggable" not in output:
    raise SystemExit("Wrong application identity, debug flag or target")
if "application-label:'Astro Kundli'" not in output:
    raise SystemExit("Wrong public application label")
if "uses-permission: name='android.permission.RECORD_AUDIO'" not in output:
    raise SystemExit("Microphone permission missing")
if "uses-feature-not-required: name='android.hardware.microphone'" not in output or "uses-feature: name='android.hardware.microphone'" in output:
    raise SystemExit("Microphone hardware must be optional")
for line in output.splitlines():
    if line.startswith("uses-permission:") and line.split("'")[1] not in {
        "android.permission.INTERNET", "android.permission.ACCESS_NETWORK_STATE",
        "android.permission.RECORD_AUDIO",
        "com.orbisaideveloper.astro.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION"
    }:
        raise SystemExit("Unexpected permission: " + line)
subprocess.run([tools / "apksigner", "verify", apk], check=True)
assets = root / "android/app/src/main/assets/public"
with zipfile.ZipFile(apk) as archive:
    files = set(archive.namelist())
    expected = {"assets/public/" + f.relative_to(assets).as_posix(): f for f in assets.rglob("*") if f.is_file()}
    if {name for name in files if name.startswith("assets/public/")} != expected.keys():
        raise SystemExit("Packaged web inventory differs")
    for name, file in expected.items():
        if archive.read(name) != file.read_bytes():
            raise SystemExit("Packaged bytes differ: " + name)
    if any(name.endswith(".so") for name in files):
        raise SystemExit("Native dependencies require 16 KB ELF and ZIP verification")
    if "assets/public/index.html" not in files or any(name.endswith(("/sw.js", "/registerSW.js")) for name in files):
        raise SystemExit("Wrong web build")
print(identity, "target 36 | verified debug signature |", len(expected), "assets | no .so")
print("SHA-256", hashlib.sha256(apk.read_bytes()).hexdigest())
