#!/usr/bin/env bash
set -euo pipefail
# Exact committed source only; never archive a workspace, env, DB or credentials.
out="${1:-astro-ci-evidence}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
head="$(git rev-parse HEAD)"
tree="$(git rev-parse 'HEAD^{tree}')"
git diff --exit-code
git diff --cached --exit-code
git archive --format=tar --output="$out/astro-source.tar" "$head"
sha256sum "$out/astro-source.tar" | sed 's@  .*@  astro-source.tar@' > "$out/SHA256SUMS"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
tar -xf "$out/astro-source.tar" -C "$tmp"
git -C "$tmp" init -q
git -C "$tmp" -c core.autocrlf=false add -f .
restored="$(git -C "$tmp" write-tree)"
[[ "$tree" == "$restored" ]] || { echo "Source recovery mismatch: $tree != $restored" >&2; exit 1; }
printf 'head=%s\ntree=%s\nrestored_tree=%s\nsource_recovery=PASS\n' "$head" "$tree" "$restored" > "$out/source-receipt.txt"
cat "$out/source-receipt.txt"
