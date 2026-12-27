# Maya Quality Gates

Maya starts as a clean repository. Quality is enforced continuously, not repaired only at the end.

## 1. Development checkpoint

For each coherent change, run the checks relevant to that change.

As applicable:

- changed-area tests;
- lint;
- TypeScript check;
- focused security/behavior verification;
- local preview.

Do not run unrelated expensive full-suite checks after every tiny edit.

Do not continue expanding scope while a meaningful new failure remains unexplained.

## 2. Release certification

Before an owner-approved release transition, every applicable gate must pass.

### Source quality

- lint errors: 0
- lint warnings: 0
- TypeScript errors: 0
- unused/dead code: 0
- runtime duplication target: 0.00%
- whitespace/diff validation: PASS

### Test coverage

Production-code coverage is fail-closed once the application scaffold exists.

Required:

- lines: 100%
- statements: 100%
- functions: 100%
- branches: 100%
- `coverage/coverage-summary.json`: required
- `coverage/lcov.info`: required
- missing application coverage data: FAIL

Documentation, workflow configuration and repository quality tooling are not production runtime code and are excluded from production coverage calculations.

Any future exclusion must be narrow, explicit, justified and owner-reviewed.

### Security/dependencies

- committed secrets: 0
- sensitive-file guard: PASS
- high/critical dependency vulnerabilities: 0
- authentication/authorization changes require security-focused tests
- public AI gateway changes require validation, authorization and rate-limit review

### Build/runtime

As implemented, require:

- production build: PASS
- PWA smoke: PASS
- mobile viewport E2E: PASS
- critical authentication flow: PASS
- critical Dream flow: PASS
- critical Astro flow: PASS
- critical Ask Maya flow: PASS

### Duplication

Runtime/application duplication is fail-closed once the application scaffold exists.

Required:

- runtime duplicated-lines density: 0.00%
- missing application duplication metric: FAIL
- tooling/configuration exclusions must not hide runtime duplication

### SonarQube Cloud

Execution policy:

- SonarQube Cloud runs on pushed `main` commits.
- A pushed `main` commit is not release/deployment eligible until the GitHub Actions quality workflow, Sonar Quality Gate and strict Sonar verification pass.
- If the gate is red, repair locally, rerun local verification, push a new fix commit to `main`, and repeat.
- Never deploy or release a red `main`.

Required release state:

- dedicated Maya project only
- Quality Gate: PASS
- open issues: 0
- unresolved security/reliability/maintainability issues: 0
- Security Hotspots: reviewed/resolved
- production coverage meets project target
- runtime duplication: 0.00%

Do not hide real production problems through broad exclusions.

## 3. Workflow safety

When GitHub Actions are added, workflow files must be syntax/structure validated before push.

An invalid workflow definition is itself a failed quality gate.

## 4. Environment split

### Native Termux

Primary for:

- Git/source workflow;
- local Vite development server;
- compatible dependency audit;
- lint;
- TypeScript;
- unit tests;
- coverage;
- core Vite build;
- local/manual preview.

The normal native Termux production build command uses the core Vite build.

Do not require native Android Playwright browser execution.

Do not use native Android KNIP as the final dead-code certification path.

### Ubuntu/proot

Required final local certification environment for:

- fresh Linux dependency installation;
- dependency audit;
- ESLint;
- TypeScript;
- unit tests and 100% coverage;
- KNIP;
- JSCPD;
- repository/workflow validation;
- full PWA/Workbox generation through `npm run build:pwa`;
- Playwright Chromium;
- Pixel-7 mobile E2E.

The persistent certification runner is:

`~/.local/bin/maya-linux-cert`

### GitHub Actions

Use as the clean remote Linux CI authority for:

- full quality gate;
- full PWA build;
- mobile Playwright E2E;
- SonarQube Cloud scan;
- Sonar Quality Gate wait;
- strict Sonar verification.

A green local certification does not replace the required GitHub Actions/Sonar result for a pushed `main` commit.

## 5. Reports

Long or decision-relevant Termux checks must preserve timestamped reports under:

`~/storage/downloads/`

Reports should preserve failure output and useful exit status without printing secrets.

## 6. Push/release authority

Passing checks does not itself authorize:

- commit/push;
- merge;
- release;
- deployment.

The owner explicitly authorizes release transitions.

## Astro living mapping and targeted hosted replay — local candidate addition

The source/test/domain, static UI, API/data/security/native map is defined in
`quality/astro-domain-registry.json`, `quality/astro-contract-map.json` and the generated
`quality/astro-mapping.json`. See `docs/ASTRO-QUALITY-BLUEPRINT.md` and
`docs/ASTRO-GENERATED-MAPPING.md`. Regenerate only after reviewed changes; the
quality workflow verifies without writing or weakening any existing gate. A
mapping pass proves inventory integrity and not real execution coverage.

Browser Candidate is a manual, exact-source replay for the existing canonical
main, without redundant full quality/Sonar execution; mandatory full quality
remains. Only synthetic browser data and explicit test flags may be used.
Android debug remains independent and no release signing/publication occurs.
Exact committed source recovery and artifacts accompany gate evidence;
failure/missing results remain failures. Owner authorization before actual push.

## Android source coverage (AA-D011)

The browser/Vitest LCOV report does not cover the production Android Java sources.
Classify JVM and Android instrumentation test directories as tests, not runtime.
The Quality workflow must run the existing Android debug/unit/lint gates and the
same-source instrumentation suite on a fresh disposable API 36 emulator. Import
AGP's genuine JaCoCo XML alongside the JS LCOV report. The native report verifier
requires every tracked production Java source with executable lines, zero missed
lines and zero missed branches; missing or incomplete XML fails the job. No
manual or synthetic coverage values are accepted. Host verification checks the
gate's failure paths, Java compilation, local JVM tests, lint, and unsigned debug
candidate packaging; actual Keystore, WebView/insets and plugin access are tested
on the emulator. Physical Android acceptance, signed release, and live Central
identity/account deletion/AI are still separate gates.

Gradle dependency verification metadata is maintained from actual dependency
resolution. It protects artifact integrity without adding dynamic dependency
versions or relaxing the release block. Review checksum changes before commit.

Local ESLint also ignores only generated Android Gradle build intermediates (no tracked paths); source rules and coverage thresholds are unchanged.

### AA-D012 runner toolchain preflight

Quality #17 passed 844 JS tests/100% JS coverage and 31 browser tests but stopped
before native execution because `sdkmanager` was absent from the runner PATH.
CI now bootstraps a new isolated SDK root with the official Linux Android command
line tools archive `commandlinetools-linux-15859902_latest.zip` (22.0), pinned
SHA-256 `4e4c464f145a7512b57d088ac6c278c03c9eea610886b35a5e0804e74eedf583`
from https://developer.android.com/studio/. It checks the archive, actual
executables, SDK license status, API 36/build-tools/platform-tools, emulator
version, API36 x86_64 image and KVM before expensive tests. The emulator uses
explicit SDK tool paths and the supported SwiftShader renderer. Native coverage
runs before expensive browser/full JS certification so infrastructure failures
stop early. Android debug workflow shares the build-only bootstrap. Host tests
cover rejection of bad mode, absent JDK, non-isolated full install, inherited
SDK path, and corrupt archive. Do not change actual native/JS/Sonar coverage
thresholds. Actual emulator boot and instrumentation remain hosted evidence.

### AA-D013 fresh Gradle dependency verification

Quality #18 booted the real emulator, then failed strict classpath verification
for two Maven Central metadata files absent from the warm-cache-generated
manifest: Guava parent 33.3.1-jre POM and JUnit BOM 5.10.2 Gradle module.
Verify the actual published release bytes and upstream checksum sidecars before
adding their exact SHA-256 entries. Do not disable metadata verification,
trust whole groups, or regenerate and accept all checksums unreviewed.
Before a future Android CI-related push, run the wrapper with a genuinely empty
dedicated GRADLE_USER_HOME and the same pinned SDK/JDK, on the original
repository definitions, for debug unit tests, lint, debug and instrumentation
APK compilation and classpath resolution. A cached build is additional evidence
only. Require real hosted instrumentation/JaCoCo and Sonar independently.

### AA-D014 native test platform metadata review

Quality #19 passed the previously failing classpath, produced both debug APKs,
and passed JVM tests, but the connected test task first resolved the internal
Unified Test Platform core configuration and rejected the unpublished-in-
manifest JUnit BOM 5.9.2 Gradle module metadata. The upstream POM is pinned and
declares Gradle metadata; pin only the independently verified upstream module
SHA-256. Audit every known component lacking a module pin against its verified
POM metadata marker. Before claiming full dependency readiness, explicitly
resolve the app's resolvable internal Unified Test Platform configurations under
strict verification with no device attached. This cannot certify actual
instrumentation, coverage, or Sonar; these remain hosted gates.


### AA-D038 — local-first OQE dependency preflight (candidate)

OQE performs static npm package-lock integrity and strict Gradle SHA-256
metadata checks alongside source analysis. A local dependency-input change
requires fresh strict Gradle resolution in an isolated empty dependency cache;
ordinary code-only edits do not redownload the native graph. The explicit
`npm run quality:oqe:dependencies` entry point forces that check. Missing SDK,
network, a missing/invalid hash, or a rejected dependency cannot be called a
pass. The separate GitHub native and npm-audit gates remain mandatory; the
CI OQE receipt labels native resolution as deferred to that existing gate.
All new dependencies and pins must be reviewed; no automatic trust or weakened
verification. OQE is a checkpoint after a coherent edit, not a live editor.

The dependency preflight also validates the pinned Gradle wrapper, JDK 21 and Android SDK platform/build tools, resolves UTP configurations explicitly, and invokes the existing mapping verifier. The full native and Sonar gates still run independently.

Main CI #28 (9e82ac4) reached Sonar after native/software 100% coverage
and 35/35 browser tests. Sonar rejected Reliability D and Security B; new
coverage 100%, duplication 0%. 35 unresolved findings were read directly from
Sonar. The new OQE rule batch detects representative real failure patterns
locally; it does not imply those existing application findings are repaired.
No application runtime code is changed by this tooling-only candidate.

### Khata workflow parity review (AA-D039)
Exact Khata Main db0efc35b73c90aa35bf0e8390afe3be8ef20f2e: 11 workflow
definitions; exact Astro Main 9e82ac4: 4 before this candidate. Astro already
embeds full quality, audit, browser coverage, source recovery and scoped
mapping in the full gate, with distinct manual Android/browser/signed
candidates. Khata-style source recovery gains an independent **manual-only**
exact SHA restore workflow for interruptions. The existing Android Candidate
now offers an optional **manual-only** dependency-only mode (fresh strict
resolution, no emulator or release); its default debug behavior is unchanged.
Do not create redundant automatic pushes/schedules. Khata's Lottery, accounting,
customer relay, Play analytics, database tests and real-user credential
workflows are product-specific; do not copy those or activate live
reviewer-account execution without a separately verified authorization.
Dependency recovery offline bundles and protected physical acceptance remain
separate future proposals, not completed gates.
