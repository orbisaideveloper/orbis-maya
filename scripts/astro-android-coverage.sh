#!/usr/bin/env bash
set -euo pipefail
# On CI only: fresh disposable emulator, never a real connected device.
[[ "${GITHUB_ACTIONS:-}" == true ]] || { echo 'Native coverage needs isolated CI emulator' >&2; exit 1; }
[[ -c /dev/kvm && -w /dev/kvm ]] || { echo 'KVM is unavailable' >&2; exit 1; }
[[ -n "${ANDROID_HOME:-}" ]] || { echo 'SDK bootstrap must pass first' >&2; exit 1; }
avd="$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager"
emulator="$ANDROID_HOME/emulator/emulator"
adb="$ANDROID_HOME/platform-tools/adb"
[[ -x "$avd" && -x "$emulator" && -x "$adb" ]] || { echo 'SDK bootstrap executables missing' >&2; exit 1; }
image='system-images;android-36;google_apis;x86_64'
mkdir -p astro-ci-evidence
printf 'no\n' | "$avd" create avd --force --name astro-quality-ci --package "$image"
"$emulator" -avd astro-quality-ci -port 5554 -wipe-data -no-snapshot -no-window -no-audio -no-boot-anim -gpu swiftshader -accel on > astro-ci-evidence/android-emulator.log 2>&1 &
emulator_pid=$!
trap '"$adb" -s emulator-5554 emu kill >/dev/null 2>&1 || true; kill "$emulator_pid" 2>/dev/null || true' EXIT
export ANDROID_SERIAL=emulator-5554
"$adb" start-server
booted=false
deadline=$((SECONDS + 300))
while (( SECONDS < deadline )); do
  if ! kill -0 "$emulator_pid" 2>/dev/null; then tail -80 astro-ci-evidence/android-emulator.log >&2; echo 'Emulator exited before boot' >&2; exit 1; fi
  if [[ "$(timeout 10 "$adb" -s "$ANDROID_SERIAL" get-state 2>/dev/null || true)" == 'device' && "$(timeout 10 "$adb" -s "$ANDROID_SERIAL" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r' || true)" == 1 ]]; then booted=true; break; fi
  sleep 2
done
[[ "$booted" == true ]] || { tail -80 astro-ci-evidence/android-emulator.log >&2; echo 'Emulator boot timed out' >&2; exit 1; }
qemu_kernel="$("$adb" -s "$ANDROID_SERIAL" shell getprop ro.kernel.qemu | tr -d '\r')"
qemu_boot="$("$adb" -s "$ANDROID_SERIAL" shell getprop ro.boot.qemu | tr -d '\r')"
[[ "$qemu_kernel" == 1 || "$qemu_boot" == 1 ]] || { echo 'Refusing non-emulator device' >&2; exit 1; }
"$adb" -s "$ANDROID_SERIAL" shell input keyevent 82
npm run android:sync
git diff --exit-code
(cd android && ./gradlew --no-daemon :app:testDebugUnitTest :app:lintDebug :app:assembleDebugAndroidTest :app:writeAstroSonarClasspath) 2>&1 | tee astro-ci-evidence/android-native.log
# The app never sets a real user's lock. Provision a random ephemeral device
# credential only on this verified, fresh disposable CI emulator, then authenticate
# immediately before the actual auth-bound AndroidKeyStore instrumentation.
fixture_pin="$(python3 -c 'import secrets; print(100000 + secrets.randbelow(900000))')"
printf '::add-mask::%s\n' "$fixture_pin"
"$adb" -s "$ANDROID_SERIAL" shell locksettings set-pin "$fixture_pin" >/dev/null
"$adb" -s "$ANDROID_SERIAL" shell locksettings verify --old "$fixture_pin" | grep -Fq 'Lock credential verified successfully'
unset fixture_pin
(cd android && ./gradlew --no-daemon :app:createDebugAndroidTestCoverageReport) 2>&1 | tee -a astro-ci-evidence/android-native.log
# AGP 8.13 creates actual JaCoCo XML alongside the connected HTML report; fail
# closed rather than substituting LCOV or constructing coverage counters.
report='android/app/build/reports/coverage/androidTest/debug/connected/report.xml'
[[ -s "$report" ]] || { echo 'Native JaCoCo XML missing' >&2; exit 1; }
python3 scripts/check-native-coverage.py "$report"
cp "$report" astro-ci-evidence/native-jacoco.xml
classpath=android/app/build/reports/astro-sonar-java-libraries.txt
[[ -s "$classpath" ]] || { echo 'Java analysis classpath missing' >&2; exit 1; }
printf 'ASTRO_SONAR_JAVA_LIBRARIES=%s\n' "$(cat "$classpath")" >> "$GITHUB_ENV"
