#!/usr/bin/env bash
set -euo pipefail
# On CI only: fresh disposable emulator, never a real connected device.
[[ "${GITHUB_ACTIONS:-}" == true ]] || { echo 'Native coverage needs isolated CI emulator' >&2; exit 1; }
[[ -c /dev/kvm && -w /dev/kvm ]] || { echo 'KVM is unavailable' >&2; exit 1; }
image='system-images;android-36;google_apis;x86_64'
sdkmanager 'platforms;android-36' 'build-tools;36.0.0' 'platform-tools' 'emulator' "$image"
mkdir -p astro-ci-evidence
printf 'no\n' | avdmanager create avd --force --name astro-quality-ci --package "$image"
emulator -avd astro-quality-ci -port 5554 -wipe-data -no-snapshot -no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -accel on > astro-ci-evidence/android-emulator.log 2>&1 &
emulator_pid=$!
trap 'adb -s emulator-5554 emu kill >/dev/null 2>&1 || true; kill "$emulator_pid" 2>/dev/null || true' EXIT
export ANDROID_SERIAL=emulator-5554
timeout 240 adb -s "$ANDROID_SERIAL" wait-for-device
booted=false
for ((attempt=0;attempt<120;attempt++)); do
  if [[ "$(adb -s "$ANDROID_SERIAL" shell getprop sys.boot_completed | tr -d '\r')" == 1 ]]; then booted=true; break; fi
  sleep 2
done
[[ "$booted" == true ]] || { echo 'Emulator boot timed out' >&2; exit 1; }
[[ "$(adb -s "$ANDROID_SERIAL" shell getprop ro.kernel.qemu | tr -d '\r')" == 1 ]] || { echo 'Refusing non-emulator device' >&2; exit 1; }
adb -s "$ANDROID_SERIAL" shell input keyevent 82
npm run android:sync
git diff --exit-code
(cd android && ./gradlew --no-daemon :app:testDebugUnitTest :app:lintDebug :app:createDebugAndroidTestCoverageReport :app:writeAstroSonarClasspath) 2>&1 | tee astro-ci-evidence/android-native.log
# AGP 8.13 creates actual JaCoCo XML alongside the connected HTML report; fail
# closed rather than substituting LCOV or constructing coverage counters.
report='android/app/build/reports/coverage/androidTest/debug/connected/report.xml'
[[ -s "$report" ]] || { echo 'Native JaCoCo XML missing' >&2; exit 1; }
python3 scripts/check-native-coverage.py "$report"
cp "$report" astro-ci-evidence/native-jacoco.xml
classpath=android/app/build/reports/astro-sonar-java-libraries.txt
[[ -s "$classpath" ]] || { echo 'Java analysis classpath missing' >&2; exit 1; }
printf 'ASTRO_SONAR_JAVA_LIBRARIES=%s\n' "$(cat "$classpath")" >> "$GITHUB_ENV"
