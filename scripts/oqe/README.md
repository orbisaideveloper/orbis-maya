# ORBIS Quality Engine — Astro adapter
Portable core and JavaScript adapter from ORBIS Foundation commit
077675a49962529048634786dd3e67f765a30e10 (core blob 49ba10289da17c75847b9ae456a2baef22b27d51,
JS adapter d1bf3446cafa29b3e6be080a606c54f7e9af28e5).
Run npm run quality:oqe:selftest and npm run quality:oqe -- --base HEAD before push.
Changed TS/JS/CSS/Java sources only. Reports new/touched findings and unchanged
existing debt. Changed production modules: 400 lines (TS/JS), 600 CSS, 350 Java;
TS function 110 lines and branch count 22. Not a substitute for Sonar, cross-file
duplication, dependency/security, coverage, native or functional acceptance.
No file or rule is silently exempted within the declared scope.


## Dependency guard (AA-D038 candidate)
The normal local `npm run quality:oqe -- --base HEAD` command now checks
npm lock/manifest integrity, HTTPS registry SRI pins, Gradle SHA256 pin structure
and preservation of prior verified pins on every invocation. Changed dependency
inputs also require a genuinely fresh Gradle dependency cache, strict verification
and real Debug/AndroidTest/InternalQa/InternalAuth metadata/classpath checks with
no emulator, real login credential, release sign or deploy. UTP instrumentation-platform artifacts are explicitly resolved; no empty configuration is called a pass. The wrapper distribution pin and JDK 21/SDK files are checked before native resolution. The standalone
`npm run quality:oqe:dependencies` forces the fresh check on demand. Use an
Ubuntu/Linux host with the pinned Android SDK/JDK, registry access and Python 3.
A missing SDK or a failing resolver BLOCKS dependency-changing local preflight.
The clean cache is temporary; ordinary Gradle builds keep their own warm cache.
`python3 scripts/oqe/dependencies.py --static-only` is a fast diagnostic,
not fresh resolution proof. On GitHub the static gate runs and explicitly
defers fresh native execution to the existing mandatory native CI step (no
second emulator run). Existing npm audit, native instrumentation, Sonar and
coverage gates remain required. Never auto-generate or approve unknown hashes.

OQE also invokes the existing deterministic source/UI/API/test mapping verifier; stale mapping fails. This proves linkage, not execution of all app tests.

## Sonar incident-derived local rules
After Main CI #28, added 16 focused source rules (six initial, ten further):
nested ternary, function nesting, Error construction, sort comparator,
article aria-disabled, exact top-level CSS selector duplication, literal global
replacement, code point read/write, non-native click/keyboard semantics, inline
readonly props, trusted executable path, weighted cognitive complexity, Java
repeated literals and Java simple digit classes. Changed JS/TS tooling is now
included as well as application source; tests are kept separate.
These are narrow static heuristics, not copies of Sonar's complete analyzers.
Review any Unicode code-unit/keyboard semantics before refactoring. Exact CSS
contrast, cross-file duplication, full security taint/dataflow and Sonar issue
resolution still require their independent gates.
