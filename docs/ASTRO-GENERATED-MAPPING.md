# Orbis Astro — generated source mapping

This is a deterministic source inventory, not a claim of 100% product testing. No actual customer, Central account, Khata data or hosted DB is used.

## Inventory

- 286 tracked source/config/asset/governance/document files mapped to one explicit domain.
- 200 static interactive JSX anchors (dynamic/runtime controls and native interactions require separate acceptance).
- 9 static API string anchors; computed/template URLs require review against the contract.
- 25 public configuration references.
- 135 test files inventoried; 135 domain-linked by explicit reference and/or direct source anchors, 0 unlinked.

## Domain mapping

| Domain | Files | UI anchors | Linked test files | Safety contract |
|---|---:|---:|---:|---|
| shell-navigation | 15 | 24 | 20 | Public preview is not an authenticated route; private navigation requires verified identity. Verified per-user resumable route only on bare launch; explicit recovery/auth links preserved. |
| locale-theme-visual | 30 | 4 | 62 | Three supported languages, shared approved Universe art across screens and preview, compact install emblem, no retired public artwork, status bar contrast; static asset inventory is not pixel parity. Native phone acceptance is separate. |
| central-auth-association | 16 | 33 | 38 | Central password and explicit Google exchange, same verified Auth subject and canonical receipt, locked encrypted session distinct from absent, bounded verification and allowlisted transient errors, explicit Astro association only, no AI grant or independent identity. Production issuer and actual signup require staging evidence. |
| privacy-deletion-fence | 8 | 7 | 13 | Scoped deletion, authenticated status, account write fence, native-only local cleanup after actual completed receipt; no other app or identity erased. |
| dream-analysis | 5 | 15 | 9 | Validated input, authenticated server response, explicit local save, cancellation and private history. |
| birth-chart | 39 | 51 | 47 | Deterministic direct pinned JPL DE440s with browser SHA-256 verification, IAU 2006/2000A, reproducible civil-time and documented uncertainty, whole-sign and mean nodes. Independent finite matched-time tests; separate interpretation, actual birth/transit cache identity, report export. Chart-specific traditional house and selected nested-period readings; method provenance separately displayed, no guaranteed outcomes. Separate current personal evaluation and location/date Panchanga (sunrise boundaries, five limbs, source reference), same deterministic chart facts and classical Moon-relative transit context. No total strength or guaranteed result assertion. Report file contents follow the selected report, exact rendered transit instant and selected dasha details; no silent natal fallback. |
| chat-attachments-voice | 12 | 24 | 36 | Bounded authenticated transport, attachments/voice, no pending write after logout or fence. |
| ai-gateway-safety-report | 3 | 5 | 19 | Foundation server-only routing, validated receipts/report, explicit consent; actual moderator queue and provider acceptance separate. |
| history-storage | 4 | 9 | 15 | IndexedDB same-user scope, retention, deletion explicit, no cross-account leakage. |
| profile-family | 11 | 28 | 30 | Central common profile vs Astro birth slots; stable identity; local photo/profile and scoped writes. |
| android-native | 61 | 0 | 14 | Package com.orbisaideveloper.astro; Keystore, app link, native lifecycle; capture allowed by default; microphone hardware optional, permission-on-demand and typed fallback; physical device and signed publishing separately required. Report file picker uses explicit destination and no storage permission; isolated offline WebView print. |
| governance-build-release | 82 | 0 | 8 | Immutable CI pins, tracked dependency lock, build and source recovery, generated map drift check, living documents and fixtures. Approval before push/release; no secrets or data archive. |

## Cross-repository contract anchors

- **orbis-admin** candidate tree `84588cdc789caf4a1f52c6ec5a54ff39b2831d8f`: Central session, account, Astro association/deletion status and scoped closure lifecycle. 117 targeted API tests and 8 synthetic SQL groups pass; no hosted schema or real deletion.
- **orbis-foundation** candidate tree `8e741e9e530294d2377fb362b7f4d0bb74233f6a`: Maya gateway and AI report/receipt queue. 38 targeted tests pass; no hosted moderation or provider call.

## Data/API/security/native contract map

| ID | Boundary | Route | Owner | Storage | Security | Acceptance |
|---|---|---|---|---|---|---|
| C01 | Central Supabase Auth | POST /api/v1/customer/login, signup, google/challenge, google; GET /api/v1/customer/session, security; SDK verified handoff, refresh, PKCE recovery, local logout | Existing Central identity; no second identity service | Central Auth; device session, Android Keystore-backed vault (locked state distinct from absent; retry after device unlock; no key policy change) | Verified session, PKCE app-link callback, explicit recovery; no provider secrets | Mocked local; actual Central issuer, signed app link and login pending |
| C02 | Admin identity | GET /api/v1/customer/session | orbis-admin | Canonical Central customer identity | Existing bearer, exact identity receipt; no new product ID | Local client/API fixtures; hosted pending |
| C03 | Admin Astro association | POST /api/v1/customer/maya/association | orbis-admin | orbis_customer.maya_associations; migration 20261226000100_maya_privacy.sql | Exact scope/version, verified bearer and Astro Origin, service-only RPC; no AI grant; closed-account guard | 117 Admin tests, 8 isolated SQL groups (association/deletion included); hosted signup pending |
| C04 | Admin common profile | GET/POST /api/v1/customer/profile | orbis-admin | Central common customer profile (not Astro-only deletion scope) | Same current user, no cross-identity writes | Local fixtures; hosted pending |
| C05 | Admin birth slots | GET/POST /api/v1/customer/maya/profiles | orbis-admin | Existing Maya five birth slots; migration 20261016154208_maya_five_account_birth_profiles.sql | Expected revision, current user, explicit restore | Local fixtures; hosted retention/deletion pending |
| C06 | Admin Astro deletion | GET/POST /api/v1/customer/maya/privacy/deletion-requests | orbis-admin | orbis_customer.maya_closures and association removal; source 20261226000100_maya_privacy.sql | Confirmation, idempotent request ID, verified recent auth, pending vs completed receipt, same-user fence, service-only verified purge proof; other products unchanged | Offline client tests and isolated SQL; operator custody, retention, external purge, physical acceptance pending |
| C07 | Foundation AI gateway | POST /api/maya/request | orbis-foundation | Response receipt optional; local dream/chat history by default | Product/capability, bearer, origin, rate and request validation; no provider key in client; receipt feature flag default off; exact JPL/legacy metadata pair, bounded typed current context, no names or account identifiers in chart payload; same person switch resets model history | Local client/gateway fixtures; Foundation paired server validation and real provider response required before release. |
| C08 | Foundation safety report | POST /api/maya/report and /api/maya/report/status | orbis-foundation | maya_safety.responses, maya_safety.closed; orbis-server/sql/maya-safety.sql | Opaque receipt, capability binding, optional excerpt with explicit consent, no raw chat by default | Local 38 Foundation tests; real moderation/retention pending |
| C09 | Public geocoding | GET https://geocoding-api.open-meteo.com/v1/search | Open-Meteo / GeoNames | Selected place local; no authentication data | No credentials, no referrer, bounded search | Mocked search tests; live availability separate |
| C10 | Native app links / device storage | HTTPS /auth/astro; Capacitor Android bridge | orbis-maya | Device-local IndexedDB, local storage, Keystore-backed auth vault; no claim of SQLite migration | HTTPS validated host, account-local namespace, no backup of sensitive secrets; cleanup after verified completion; screen capture default allowed without FLAG_SECURE; microphone hardware optional, permission on explicit voice input, typed chat fallback; other WebView restrictions retained | Native activity asserts default capture on launch and recreation; actual phone capture pending; optional microphone merged manifest gated for signed/debug candidates; real device catalog and microphone/typed fallback acceptance pending; genuine app link, physical lifecycle and multi-tab web cleanup pending |
| C11 | Selected report export | Web clipboard/download/print/share or Android OrbisReportExport save/print bridge | orbis-maya | User selected document destination only; no server write | Encoded report text; bounded payload, fixed MIME/name; no arbitrary path, network or script execution in print WebView | Selected report content, all action handlers, native bridge and actual phone system picker/print separate |

## Evidence and limitations

- Each listed source file/test has a SHA-256 in quality/astro-mapping.json. A rename, source change or test change requires regeneration and review.
- Static UI anchors are selectors for later control-level real execution. Domain linking is not one-to-one test verification.
- Every tracked path is inventoried as a domain file or test, except the two generated outputs (verified byte-for-byte). New roots or unlinked test files fail closed. Governance/document paths are traceability, not runtime coverage.
- Browser E2E, exact coverage, native physical tests, hosted association/deletion, retention/purge, signing, release are separate evidence gates. No synthetic pass substitutes for real acceptance.
- Khata is a different product. Do not copy its databases, credentials, accounting code, production settings or receipts.
