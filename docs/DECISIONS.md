# Maya Durable Decisions

Only accepted durable decisions belong here.

## D-001 — PWA first, Android second
**Status: LOCKED**

Build Maya as a mobile-first PWA first. Add Android packaging/native integration after the PWA is stable.

## D-002 — Reuse ORBIS Foundation AI
**Status: LOCKED**

Maya does not create a second AI-provider platform.

AI requests route through an authenticated public Maya gateway in `orbis-foundation` and reuse existing provider/model routing.

## D-003 — No direct client provider secrets
**Status: LOCKED**

Hugging Face and other private provider credentials remain server-side.

## D-004 — Local-first personal history
**Status: LOCKED**

Dream/chat/astro history is device-local by default.

PWA target: IndexedDB/local device storage.

Android target: SQLite/app-local storage.

A central Maya server conversation-history database is not part of the initial design.

## D-005 — ORBIS/Supabase authentication
**Status: LOCKED**

Reuse the existing ORBIS/Supabase identity path.

Do not introduce Firebase solely for Maya authentication unless a later accepted decision changes this.

## D-006 — Voice flow
**Status: LOCKED**

Speech becomes text before AI processing.

Raw audio is not retained as ordinary Maya history.

AI output remains text with optional TTS.

## D-007 — Deterministic astronomy
**Status: LOCKED**

Birth-chart/astronomical facts come from deterministic calculation.

AI may explain/interpret but must not invent chart positions.

## D-008 — Interpretive content is not scientific certainty
**Status: LOCKED**

Dream, symbolic and spiritual interpretation must not be described as verified scientific fact.

## D-009 — Default theme
**Status: LOCKED**

Default approved visual direction is **Maya V3 Astral**.

Additional user-selectable themes may be added later.

Watermarked reference art is not a production asset.

## D-010 — One central ORBIS Admin
**Status: LOCKED**

Maya does not create a second independent admin dashboard.

ORBIS Admin remains the central owner/control plane.

## D-011 — Owner-controlled Termux or Cloud source workflow
**Status: LOCKED**

Owner-approved revision 2027-01-02 16:14 IST supersedes the 2026-09-30 Termux-only restriction. Implementation may originate from the owner’s Termux checkout or an authorized Cloud working tree based on current Main. After reviewed local verification and explicit owner approval, commit/push through either path, verifying exact parent/tree, non-force ref update and remote readback. All quality, security and separate release/deploy authorizations remain unchanged.

## D-012 — Single-branch main workflow
**Status: LOCKED**

Maya uses `main` as its single active Git branch.

Implementation happens first in the owner’s Termux or authorized Cloud working tree.

After local server/manual checks where applicable, automated local verification and explicit owner approval, the verified commit is pushed directly to `main`.

GitHub Actions and SonarQube Cloud certify the pushed `main` commit.

A red `main` commit is not release/deployment eligible. It must be repaired through a new locally verified commit and pass all required gates before release.

No separate integration branch is required.

## D-013 — No default PR Preview/staging requirement
**Status: LOCKED**

PR Preview and staging are not required by default.

They may be introduced only if the owner explicitly requests them.

## D-014 — Strict clean-code baseline
**Status: LOCKED**

Maya starts clean and stays clean.

Targets include:

- Sonar open issues: 0
- lint warnings/errors: 0
- type errors: 0
- production-code coverage: 100%
- dead code: 0
- runtime duplication: 0.00%

## D-015 — Dedicated Sonar project
**Status: LOCKED**

Maya requires an isolated SonarQube Cloud project.

Expected identity, to verify after import:

- project key: `orbisaideveloper_orbis-maya`
- organization: `orbis`
- project name: `orbis-maya`

## D-016 — Quality model
**Status: LOCKED**

Maya adopts the strict quality posture used by ORBIS Admin, combined with the owner-controlled Termux or authorized Cloud workflow used successfully in other ORBIS work.

No production code begins before the quality foundation is defined and Sonar isolation is verified.

## D-017 — Frontend foundation
**Status: LOCKED**

Maya PWA uses:

- React;
- TypeScript;
- Vite;
- ESLint as the primary application linter;
- `vite-plugin-pwa` for the PWA build foundation;
- Vitest + Testing Library for application/unit testing;
- Playwright for mobile E2E;
- KNIP for dead-code detection;
- JSCPD for runtime duplication enforcement.

This stack must continue to satisfy Maya's existing 100% production coverage and 0.00% runtime duplication quality contracts.

Native Android/Termux verification uses the core Vite production build because the verified `vite-plugin-pwa`/Workbox generation stage does not terminate cleanly in the current native Android environment.

The full PWA build remains mandatory through `npm run build:pwa` on the standard-Linux certification path and in GitHub Actions. PWA manifest, registration script and generated service worker artifacts must exist before a pushed application commit can obtain a green quality result.

## D-018 — Initial shell navigation
**Status: ACCEPTED — Coding Step 1**

The initial six-screen shell uses URL hash routes with native anchors and React's
`useSyncExternalStore`. This avoids a new dependency and static-host rewrite
requirements while preserving direct links, reload and browser Back/Forward.
Secondary screens are loaded through React lazy/Suspense. A route-keyed error
boundary contains render failures and allows recovery through Home.
This is navigation only; authentication and capability authorization are separate
later steps. Auth tokens and personal content must never be placed in route URLs.

## D-019 — Compact Astral dashboard
**Status: ACCEPTED — owner direction 2026-10-01**

Keep a light blue cosmic environment with original decorative SVG artwork,
crisp translucent glass cards and compact mobile Home. Two initial Home cards: Dream and Ask Maya.
All six routes are available in a native three-dot disclosure menu beside Astral.
There is no persistent bottom navigation. Artwork is decorative, not calculated chart data.
No new dependencies, external artwork requests or provider connections are introduced.

## D-020 — Maya account boundary
**Status: ACCEPTED — owner direction 2026-10-01**

Maya provides its own signup/login UI over the approved shared ORBIS/Supabase Auth.
It does not invoke Foundation Accounting account/organization/workspace APIs.
Canonical identity, Maya membership/access and account control records belong to
ORBIS Admin through explicit server contracts. Auth credentials/session authority
remain with shared Supabase Auth. No Maya server personal-history database.
An Auth user ID must not be mislabeled as the canonical ORBIS identity ID.
Admin project registration reuses the existing registry-driven project dashboard.

## D-021 — Three-language UI and response direction
**Status: ACCEPTED — owner direction 2026-10-01**

Provide complete Bengali, English and Hindi UI catalogs with Bengali as default,
a persistent Settings language selector and an extensible typed i18n boundary.
AI text replies must follow the user's input language independently of UI locale.
Voice language support follows device capability and offers transcript editing.
This authentication change implements UI language only; AI/voice remain later steps.

## D-022 — Approved three-theme Home and inner-screen design
**Status: ACCEPTED — owner 2026-10-06**

Astral Blue, Astral Gold and Plain Light share exactly one layout, route order and functionality. Home contains six 2×3 feature cards and persistent five-item bottom navigation. This supersedes D-019's two-card/no-bottom-nav interim layout. Approved image references define the mystical artwork and glass surfaces; user-facing text and data are rendered by components, never baked into a screenshot. The earlier interlocking ORBIS emblem with Maya geometry halo is selected, not the rejected universe globe logo. Installed PWA name: Orbis Maya.

## D-023 — Maya design workspace and publication boundary
**Status: ACCEPTED — owner 2026-10-06; real release integration pending**

Owner design-preview workspace lives in Maya, superseding D-010 only for this product-specific visual workspace. Central identity/accounting controls remain in Admin. Workspace is enabled locally or explicitly in the development build with VITE_MAYA_DESIGN_WORKSPACE=1. It exposes no privileged server operations. Design previews bypass no live authorization: they render only input/empty-state presentation and never submit AI requests or access personal history.

Development/Published views must use distinct deployment origins and pinned published artifact revision. Preview configuration is not a release authority. Publish remains disabled until server-authorized publication, release records and rollback are connected and verified. An environment URL alone does not prove immutable publication.

## D-024 — Orbis Astro product name and Maya companion
**Status: ACCEPTED — owner 2026-10-06**

Public product name is Orbis Astro (Bengali: অর্বিস অ্যাস্ট্রো). Ask Maya remains
the conversational companion. Preserve the previously approved Orbis emblem
and the dashboard typography. Astral Blue, Astral Gold and Plain Light use one
welcome/account layout. This supersedes D-022's installed name only.

Repository names, gateway project/capability identifiers and existing device
storage keys remain stable: renaming a product label must not lose sessions,
profiles or history. Orbis Astro is not a new identity provider.


## D-025 — Compact chat controls and attachment boundary
**Status: ACCEPTED — owner 2026-10-07**

Ask Maya uses one three-dot disclosure in the existing header action position.
No additional fixed toolbar, profile picker or explanatory row reduces the chat
viewport. Save archives a conversation in existing per-user local history. New
conversation archives the current conversation before clearing it; if archiving
fails, preserve the original. Clearing one conversation does not delete archived
copies. Clear-all deletes this account's chat records and current/legacy chat
threads only, preserving profiles, calculated birth charts and dream records.
Deletion and draft discard require explicit confirmation. Share/download operate
on conversation text without embedding credentials or raw profile records.

Owner also approved image/document discussion through Foundation. Attachment
reading is a separate input source, never independently calculated astronomy.
The existing maya.v1 contract accepts text/chart facts only; attachment transport,
limits, consent and reader validation remain pending implementation. Do not
expose a nonfunctional upload button or claim that this menu patch reads images.


## 27 December 2026 — AA-D027 Android screen capture (owner approved)

Astro allows normal Android screenshots and screen recording by default. Remove the global secure-window flag only; do not change the authentication vault, backup/transfer exclusions, WebView security, or OS-level policy. A future Main Settings switch labelled Allow screen capture will default ON, and OFF will block both screenshots and recording. The switch is a separate future feature, not implemented in this patch. Captured private content is under the user’s control; no screenshot data is sent to ORBIS.

## D-029 — Astro Kundli public product name (27 December 2026 IST)
**Status: LOCKED**

Owner approved the short public name Astro Kundli for Play, PWA and Android launcher, retaining the ORBIS company logo and Ask Maya companion. Supersedes the public-name portion of D-024 only. Package com.orbisaideveloper.astro, repository orbis-maya, profile and storage keys, identity, routes and backend contracts are unchanged. Same name across English, Bengali and Hindi. No deployment or release authorization is implied by this local naming change.

## D-030 — Owner approved Kundli progressive UI and local resume (1 January 2027 IST)

The first Astrology/Kundli page uses the approved original Universe artwork,
large header fading to white. Subsequent report headers use the same artwork in
a compact header; the lower surface remains white, without repeated large
artwork or unrelated background. One selected saved/new birth profile produces
one chart. Eight headings progressively expand houses, planets/nakshatra, dasha,
aspects/strength/yoga, divisional charts, transit, life topics and full report.
Three locale variants share the same controls. Panchang is separate. No AI/API
connection introduced by this local batch. Auth remains verified Central ID +
existing vault; only a safe per-account route is remembered on a bare launch.
Explicit route/deep links, recovery, deletion and sign-out remain independent;
an expired or unverifiable session never gains access from a stored route.

## D-031 — Independent Android release inputs (2 January 2027 IST)

The owner approved a one-time release workflow correction before further Astro
features. Build from a reachable exact green Main push SHA and separately
supplied validated versionCode/versionName, without modifying product source.
The selected SHA must contain the identical reviewed release workflow and
validator; incompatible historical commits fail closed. Stable development
defaults are not Play version allocations. Before each signing dispatch the
operator must verify the highest used code in Play Console; the workflow
enforces that floor, the published V5 baseline and retained signed artifact
codes. It does not query Play or reserve expired artifacts; reverify the live
Play floor immediately before publication. No release or deployment is implied.
Offline and live-auth Internal candidate modes, production block, signing
certificate, integrity and exact binary manifest verification stay mandatory.

## AA-D078 — Current daily guidance versus Panchanga
Owner approved 2027-01-02: do not combine daily personal birth-chart analysis and general Panchanga. Reuse the universe theme and one computed context for current reading, house/transit view and future Ask Maya discussion; date/time and location are explicit, past saved results remain historical. Actual JPL astronomy is primary, classical explanations are interpretive and cite defined rules. Existing auth, private storage, Foundation-only AI routing and independent green-source Android signing remain unchanged. Full certification and separate Internal release evidence recorded independently.

## D-033 — Universal artwork cleanup and optional microphone (2 January 2027 IST)

Owner requested all old UI graphics be replaced by the approved Universe visual
family; old full-size PNGs and unused public SVGs must not ship. Keep existing
theme preference keys and all feature routes, including recovery, guest and
design workspace. Browser/PWA identity uses a compact version of the existing
approved mark; Android launcher, package, authentication and security remain
unchanged. RECORD_AUDIO remains opt-in; declare microphone hardware optional so
text-only use does not require a microphone. No ephemeris, chart computation,
AI contract, user data, version, hosted service or release changes.
