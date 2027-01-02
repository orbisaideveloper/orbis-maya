# Maya Architecture

## 1. System boundary

Maya is the customer-facing product layer.

It must remain separate from shared AI infrastructure and ORBIS administration.

## 2. Logical request flow

Maya PWA / Android

→ authenticated request

→ ORBIS Foundation public Maya gateway

→ authentication/authorization validation

→ product/origin/rate-limit/request validation

→ existing Foundation AI orchestration/provider routing

→ approved AI provider

→ structured response back to Maya

No browser-to-provider secret path is allowed.

## 3. Repository responsibilities

### orbis-maya

Owns:

- customer UI;
- PWA;
- later Android packaging/native integration;
- product flows;
- local history;
- voice UI/integration;
- theme and settings;
- structured display of dream/astro/chat results.

### orbis-foundation

Owns:

- public Maya AI gateway;
- user-token verification;
- capability validation;
- provider/model routing;
- fallback behavior;
- provider secrets;
- shared AI safety/rate controls.

The existing Foundation AI stack should be reused.

### orbis-admin

Owns:

- central owner/control-plane visibility;
- project registration;
- release/current version visibility;
- service health;
- deployment/quality observability;
- approved operational controls.

It does not receive a copy of personal Maya chat history by default.

## 4. Authentication

Preferred path:

Maya → Supabase Auth / ORBIS identity → persistent session/JWT → Foundation user-auth verification.

Authentication and authorization remain separate.

## 5. Local data

A central Maya server conversation-history database is not part of the initial architecture.

PWA:
- bounded IndexedDB/local device storage.

Android:
- app-local SQLite;
- native filesystem only when justified.

## 6. Voice architecture

microphone → speech recognition → transcript text → AI request → text response → optional TTS.

Raw audio is not a permanent conversation record by default.

## 7. Astrology architecture

birth data → deterministic ephemeris/calculation engine → structured astronomical facts → Maya interpretation/explanation.

AI does not replace calculation.

## 8. Release architecture

Development begins in a verified local Termux or authorized Cloud working tree, under the owner-approved 2027-01-02 workflow.

Maya uses a single active Git branch:

- `main` = canonical source, CI-quality source and release source.

Changes are implemented and verified in the local working tree first.
After owner approval, the verified commit is pushed directly to `main`.

GitHub Actions and SonarQube Cloud certify the pushed `main` commit.
A failing quality/Sonar result makes that commit ineligible for release or deployment until a new verified fix is pushed and all required gates pass.

Production deployment must follow an explicitly approved green release state.

PR Preview and staging are optional, not baseline requirements.

## 9. Cross-product contracts

All ORBIS cross-product connections must be explicit and versionable.

Do not create hidden shared-database joins between independently deployed products.

## 10. Architecture changes

Any durable architecture change must update `docs/DECISIONS.md` and, where relevant, this document in the same verified change.

## Owner-approved visual workspace (2026-10-06)
Maya owns its product design-preview workspace. Central identity/accounting remains in Admin. See D-022/D-023 for themes and the separate pinned Published origin. Publication executor, authorization and release audit are not implemented by this UI patch.

## AA-D078 current evaluation and Panchanga
- One certified birth chart per account/person/birth signature; current sky is a separate precise UTC instant, not an edited birth chart. Current evaluation uses the same pinned DE440s kernel, IAU/Lahiri conventions and fail-closed EOP/leap-second data limits.
- The home summary and /current show selected-profile daily context; /today is a separate location/date Panchanga with sunrise-day five limbs, transitions, general Moon-sign transit and conventional daylight intervals. Birth Panchanga refers to the birth instant and local sunrise weekday; old histories remain fixed.
- Classical relation context uses BPHS house lordship, full sign aspects, period hierarchy and seven-planet sign dignity; Brihat Samhita ch.104 Moon-relative transit tendencies. Full strength, all yogas, event timing/prediction and disputed node rules are not inferred. Sources: Surya Siddhanta II.64–69; PAC Rashtriya Panchang (https://packolkata.imd.gov.in/panchang/en/explanation), published 2 Jan 2027 reference (https://packolkata.imd.gov.in/page.php?q=65); temple almanac guide (https://minimela.org/wp-content/uploads/panchangam/panchang_intro.pdf).
- Ask Maya sends the same deterministic natal and typed selected current context on explicit Send (no names or exact location in chart payload), through existing Foundation gateway with Central identity only for login. Server validation must accept exact JPL metadata and verify context consistency with supplied facts; legacy natal-only support remains. Provider cannot invent uncomputed positions or future events. This is not an AI calculation engine, not a new Admin dependency or shared database.
- Separate route/header contracts, data/timezone boundaries, language/visual mapping and full test regression apply; current-source numerical accuracy and traditional interpretation are distinct.
