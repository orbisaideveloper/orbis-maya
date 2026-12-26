#!/usr/bin/env bash
set -euo pipefail

# Official Android Developers download, exact pinned SHA256 (26 Dec 2026).
readonly tools_zip='commandlinetools-linux-15859902_latest.zip'
readonly tools_sha='4e4c464f145a7512b57d088ac6c278c03c9eea610886b35a5e0804e74eedf583'
readonly tools_url="https://dl.google.com/android/repository/$tools_zip"
readonly image='system-images;android-36;google_apis;x86_64'
fail() { printf 'ASTRO SDK: %s\n' "$*" >&2; exit 1; }

[[ $# -ge 2 && $# -le 3 ]] || fail 'usage: astro-sdk-bootstrap.sh ABSOLUTE_SDK_PATH --tools-only|--build-only|--emulator [local archive for tools-only validation]'
[[ "$1" == /* ]] || fail 'SDK root must be absolute'
mode="$2"
case "$mode" in --tools-only|--build-only|--emulator) ;; *) fail 'unknown bootstrap mode' ;; esac
if [[ $# == 3 && ( "$mode" != --tools-only || "${GITHUB_ACTIONS:-}" == true ) ]]; then
  fail 'local archive is permitted only for local tools-only verification'
fi
if [[ "$mode" != --tools-only && "${GITHUB_ACTIONS:-}" != true ]]; then
  fail 'full SDK installation is an isolated GitHub CI operation'
fi
[[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/java" && -x "$JAVA_HOME/bin/javac" ]] || fail 'verified JDK is required'
for tool in curl unzip realpath sha256sum timeout python3; do
  command -v "$tool" >/dev/null || fail "host prerequisite missing: $tool"
done
root="$(realpath -m -- "$1")"
[[ "$root" != / && "$root" != /usr && "$root" != /opt && "$root" != /home ]] || fail 'refusing a system SDK root'
[[ ! -e "$root" ]] || fail 'SDK root must be new, not an inherited SDK'
mkdir -p "$root/cmdline-tools"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
zip="$work/$tools_zip"
if [[ $# == 3 ]]; then
  cp -- "$3" "$zip"
else
  curl --proto '=https' --proto-redir '=https' --tlsv1.2 --fail --location --silent --show-error --connect-timeout 20 --max-time 300 --retry 2 --output "$zip" "$tools_url"
fi
printf '%s  %s\n' "$tools_sha" "$zip" | sha256sum -c - || fail 'command-line tools SHA256 mismatch'
unzip -q "$zip" -d "$work/unpacked"
[[ -x "$work/unpacked/cmdline-tools/bin/sdkmanager" && -x "$work/unpacked/cmdline-tools/bin/avdmanager" && -s "$work/unpacked/cmdline-tools/source.properties" ]] || fail 'invalid command-line tools archive layout'
grep -Fxq 'Pkg.Revision=22.0' "$work/unpacked/cmdline-tools/source.properties" || fail 'unexpected command-line tools revision'
mv "$work/unpacked/cmdline-tools" "$root/cmdline-tools/latest"

export ANDROID_HOME="$root" ANDROID_SDK_ROOT="$root"
export ANDROID_USER_HOME="$root/user-config" ANDROID_AVD_HOME="$root/avd"
export PATH="$JAVA_HOME/bin:$root/cmdline-tools/latest/bin:$root/platform-tools:$root/emulator:$PATH"
mkdir -p "$ANDROID_USER_HOME" "$ANDROID_AVD_HOME"
sdk="$root/cmdline-tools/latest/bin/sdkmanager"
"$sdk" --sdk_root="$root" --version
if [[ "$mode" == --tools-only ]]; then
  printf 'ASTRO SDK tools-only preflight PASS (%s)\n' "$tools_zip"
  exit 0
fi

# SDK Manager is a JVM CLI and does not always inherit the runner HTTPS proxy.
# Only a noncredentialed HTTP CONNECT proxy is supported; never print its URL.
sdk_args=("--sdk_root=$root")
if [[ -n "${HTTPS_PROXY:-${https_proxy:-${HTTP_PROXY:-${http_proxy:-}}}}" ]]; then
  mapfile -t proxy_flags < <(python3 - <<'PYPROXY'
import os
from urllib.parse import urlsplit
value = next((os.environ[k] for k in ('HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy') if os.environ.get(k)), '')
url = urlsplit(value)
if url.scheme not in ('http', 'https') or not url.hostname or url.username or url.password:
    raise SystemExit('Unsupported SDK proxy configuration')
print('--proxy=http')
print('--proxy_host=' + url.hostname)
print('--proxy_port=' + str(url.port or (443 if url.scheme == 'https' else 80)))
PYPROXY
  )
  [[ ${#proxy_flags[@]} == 3 ]] || fail 'SDK proxy configuration unsupported'
  sdk_args+=("${proxy_flags[@]}")
fi
# Feed finite affirmative responses, not a yes pipeline that can fail on SIGPIPE.
answers="$work/licenses-input"
printf 'y\n%.0s' {1..256} > "$answers"
timeout 180 "$sdk" "${sdk_args[@]}" --licenses < "$answers"
packages=('platforms;android-36' 'build-tools;36.0.0' 'platform-tools')
if [[ "$mode" == --emulator ]]; then packages+=('emulator' "$image"); fi
timeout 900 "$sdk" "${sdk_args[@]}" --channel=0 --install "${packages[@]}" < "$answers"
[[ -s "$root/platforms/android-36/android.jar" && -x "$root/build-tools/36.0.0/aapt2" && -x "$root/build-tools/36.0.0/aapt" && -x "$root/build-tools/36.0.0/apksigner" && -x "$root/platform-tools/adb" ]] || fail 'SDK platform/build-tools/adb missing after installation'
"$root/platform-tools/adb" version
if [[ "$mode" == --emulator ]]; then
  [[ -c /dev/kvm && -w /dev/kvm ]] || fail 'isolated runner KVM is not usable'
  [[ -x "$root/emulator/emulator" && -s "$root/system-images/android-36/google_apis/x86_64/system.img" ]] || fail 'emulator or API 36 x86_64 image missing after installation'
  "$root/emulator/emulator" -version
  "$root/emulator/emulator" -accel-check
fi
[[ -n "${GITHUB_ENV:-}" && -n "${GITHUB_PATH:-}" ]] || fail 'missing GitHub job environment files'
printf 'JAVA_HOME=%s\nANDROID_HOME=%s\nANDROID_SDK_ROOT=%s\nANDROID_USER_HOME=%s\nANDROID_AVD_HOME=%s\n' "$JAVA_HOME" "$root" "$root" "$ANDROID_USER_HOME" "$ANDROID_AVD_HOME" >> "$GITHUB_ENV"
printf '%s\n' "$JAVA_HOME/bin" "$root/cmdline-tools/latest/bin" "$root/platform-tools" "$root/emulator" >> "$GITHUB_PATH"
printf 'ASTRO SDK %s bootstrap PASS: pinned tools, API36 and Android build tools\n' "$mode"
