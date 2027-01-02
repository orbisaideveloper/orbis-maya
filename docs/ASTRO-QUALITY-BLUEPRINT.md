# Orbis Astro — living quality and architecture blueprint

## Current continuation (2027-01-02)

Exact V9 Main 23dae5fec63f10f3292f6587c025c1abb3986002, Quality #51
green, signed 0.1.8 code9 Internal. AA-D089 owner-authorized local-only
candidate: optional hardware microphone and shared Universe artwork throughout;
remove obsolete packaged assets and preserve verified JPL ephemeris, identity,
and AI boundaries. Generated mapping is the current exact local inventory.
AA-D091 extends the local candidate with a locked-session recovery signal,
fail-closed Central error diagnostics, bounded session/association verification,
username autofill and no password or extra account persistence. The direct
ORB-U display ID remains an identifier, never a login credential.
Physical Android compatibility, real user acceptance, hosted CI for the next
source, and separate release authorization remain outstanding. Historical
bootstrap details below are retained as evidence, not current release status.

## Scope and status

This is the first **local candidate** for an Astro-specific, fail-closed quality system.
It extends the existing Maya quality gate and does not copy Khata's Business logic,
tables, credentials, test accounts, Android package, deployment, or billing.
No workflow has been pushed or dispatched and no hosted configuration has changed.
Canonical branch is still `main`; any push, branch policy change or hosted deployment
requires the owner's applicable authorization. Signed production/Play approval is separate.

### Truth sources

- Repository: `orbisaideveloper/orbis-maya`, verified remote main base
  `037b6d6241ea484bb4de776bb4d32da1f6f2aa71`.
- AA-D009 client local regression source tree `303294562cdae10b622c8ef46f288cf2e508cfee`:
  842/842 Vitest tests and 100% measured statement, branch, function, line coverage.
- Admin candidate `84588cdc789caf4a1f52c6ec5a54ff39b2831d8f`:
  117/117 targeted tests; 8 isolated PostgreSQL groups.
- Foundation candidate `8e741e9e530294d2377fb362b7f4d0bb74233f6a`:
  38/38 selected tests.
- Browser on candidate not executed: matching Chromium absent, download rejected HTTP 403.
  Earlier unmodified baseline browser evidence is not substituted for candidate browser PASS.
- This quality-bootstrap batch includes a **type-export-only** dead-code correction
  and explicit synthetic browser privacy tests. Run exact-source tests again before push.

## Living maps

1. **Source/dependency map:** `quality/astro-domain-registry.json`, explicit domain ownership,
   `quality/astro-mapping.json`, tracked source, governance, document and test digest inventories; generated outputs excluded from their own hash.
2. **UI map:** JSX controls and event-handler anchors, path/line/tag/ID. Static inventory
   is not total rendered button count. Dynamic lists, keyboard/focus, text overflow,
   localization, device layouts and accessibility must be verified in real runtime.
3. **API/data/security map:** `quality/astro-contract-map.json`. It records concrete
   Central, Admin, Foundation, public geocoding and native/storage boundaries with exact
   scope, owner, storage, safety and evidence requirements. External SQL schema status
   remains separate until an authorized hosted check.
4. **Test map:** explicit test links or static direct source references. A linked test
   does not mean that every control was tested. Missing domains/source/test links,
   stale source digests and deleted/moved contracts fail closed.
5. **Blueprint:** `docs/ASTRO-GENERATED-MAPPING.md` gives readable source inventory,
   domain/control counts, linked tests, API/data/native cross-repository anchors.
   Generate from reviewed source: `npm run mapping:update`. CI must only verify:
   `npm run mapping:verify` (never auto-update a drifted register to hide a change).
6. **Certification ledger:** SHA/tree + exact test result, runner, environment, device,
   workflow run id/attempt, artifact hash, owner acceptance. Separate local synthetic
   evidence from hosted or physical evidence. No gate may pass by lowering coverage.

## Quality workflow, cost, and evidence

- Local first: inspect changed file contracts; run mapping update/review, targeted tests,
  lint, typecheck, no-unused exports and zero runtime duplication. Full local unit+coverage
  once per substantive batch; browser/Android only when tools are available.
- Canonical automatic Quality workflow keeps strict 100% coverage, source gates, PWA,
  browser, Sonar and strict Sonar metrics. Added exact archived committed source recovery
  (tree equality), deterministic mapping verification, and exact-source evidence artifacts.
- Separate **Browser Candidate** manual workflow (no automatic duplicate run):
  run on owner-authorized canonical main only, with synthetic auth/gateway fixtures.
  It can rerun browser without rerunning all quality or Sonar. Two added privacy-specific
  browser tests exercise explicit Astro association and deletion-only pending/completed
  receipt without touching Khata. Their hosted result is pending; no live API accounts used.
- Existing **Android debug** workflow remains manual, unconfigured, no release signer.
  Add mapping, source identity and debug test reports. No publication, production
  APK/AAB or permission changes. The release-block guard remains intact.
- Browser and Android use matching locked tools and pinned third-party GitHub actions.
  Artifact retention 7 days; no user data, secrets, real DB backups or signed release
  bundle are archived by a quality job. Local owner-only exact recovery is held in Drive.
- Use existing no-cost workflows first. No parallel redundant full CI runs. Browser-only
  failure due environment can be isolated, but a failing mandatory quality gate is still
  red. No release from red, missing artifact, partial matrix, unverified commit or source drift.

## Phased acceptance and remaining work

| Level | Required evidence | Current |
|---|---|---|
| L0 source | Exact source/bootstrap, generated mapping drift and unknown-file rejection, source restore | local candidate |
| L1 local behavior | 100% full production code coverage, lint/types/dead-code/duplication | prior AA-D009 passes coverage; final batch recertify |
| L2 hosted synthetic | exact remote SHA, PWA browser 31 tests (29 old + 2 new), Sonar, Android debug/instrumentation | not dispatched |
| L3 real staging | real Central signup/association, expiry/refresh/logout, scoped deletion and closure/idempotency, operator purge proof and moderation/retention | not authorized/not verified |
| L4 physical native | actual installed test app, same signing/account, app link and Keystore, rotation/background/relaunch, device scoped cleanup/performance | not verified |
| L5 Play | listing policy and public deletion page, signed data safety/Privacy, internal/closed testing, Google review and owner go-ahead | blocked until L1–L4 and separate authorization |

The identity/deletion architecture has boundaries distinct from Khata accounting.
No real account deletion, connection activation, migration or secret change follows from
the synthetic tests. Browser-local multi-tab cleanup is not asserted to pass.

## Update rule for every future feature

Declare affected source/control/API/database/security/native map IDs, add meaningful tests
and negative/race/cancellation cases, regenerate and review the mapping delta, verify local,
keep recovery and exact SHA, then obtain push approval. Update living Drive blueprint,
test matrix, evidence ledger and current-status docs. Work is incomplete when a relevant
behavior or acceptance surface has no evidence, even if automated coverage is 100%.


## AA-D027 native screen-capture policy

C10 and android-native domain cover default-allowed screenshots/recording, launch and activity recreation. NativeCoverageTest still checks all prior WebView/inset assertions. User-controlled Settings switch (default ON; OFF blocks both) is a separate future feature. Physical capture and release readiness remain separately verified; no coverage or security gate is relaxed by the change in product capture policy.
