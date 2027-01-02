# Orbis Astro • AS-20 / AS-21 local candidate

26 December 2026 IST. Owner-approved identity **com.orbisaideveloper.astro**, **Orbis Astro**, **1 / 0.1.0**. Base main 037b6d6241ea484bb4de776bb4d32da1f6f2aa71, tree 720b32ebefcffefa949aac79249b063ca588f6a9. Local debug only. No Play listing, AAB, production signature, deployment or new backend. Release guard remains in app/build.gradle. Use accompanying receipts for measured results.

## Architecture and controls

One React application and route tree. Vite Android build → CSP and web inventory → Capacitor sync → Gradle → APK inspection. No external server URL, PWA worker, diagnostic HTML or duplicate frontend. Bundled HTTPS localhost is the app origin. All remote endpoints require separate approval. No credentials or customer data needed for an unconfigured build.

|Feature / risk|Source and expected behavior|Proof and remaining acceptance|
|---|---|---|
|AS20-01 identity and install|capacitor.config.json, android/variables.gradle, app/build.gradle, scripts/check-android.py. API 24 minimum, 36 compile/target. Brand derived from existing public/brand/orbis-maya.png.|Check packaged identity, assets, debug signature and libraries. Physical install, launch, upgrade and 4/16 KB tests outstanding.|
|AS20-02 layout and navigation|MainActivity fits bars, cutouts and IME. src/android.ts handles dialogs, hash history, Home and minimize. Existing responsive shell, theme and language remain shared.|e2e/maya-layout.spec.ts, maya-all-pages-layout, sonar-style-regression. Exercise gesture and button navigation, TalkBack, 200% text, rotation while composing, split screen and low-memory process death.|
|AS20-03 credentials and resume|src/auth/client.ts, store.ts, recovery.ts, src/android.ts, SessionVault.java. PKCE and session records in app-private AES-GCM storage using AndroidKeyStore, record names authenticated. Browser uses its normal SDK storage. Foreground rechecks getUser. Local sign-out failure attempts secure cache eviction and returns failure.|tests/android.test.tsx, auth-store, SessionVaultTest, InstalledTest. Verify native key loss, refresh rotation, logout while offline, stale refresh races, user switch and revoked or deleted identity. Never present local logout as global revocation.|
|AS20-04 origin and identity|orbis-identity.ts and common-profile.ts share customerOrigin. Android rejects absent Admin origin. Browser retains staging fallback. Admin owns customer session, common profile and Maya cloud birth slots. Foundation owns /api/maya/request, membership checks and model routing.|Run allowed and denied preflights and wrong issuer/subject tests with approved fixtures. Do not use a production account.|
|AS20-05 continuity|History and drafts retain per-user IndexedDB and localStorage. No WebView origin change, auto-import, SQLite rewrite or automatic sync. Cloud profiles remain separate. Backup and transfer exclusions, restricted FileProvider. Screenshot and recording allowed by default; user-controlled Settings toggle planned.|Confirm app-private isolation, logout and switch, offline expiry, clear by kind, restore on upgrade, reinstall loss and no backup extraction. Existing personal records are not individually encrypted. Require owner review for interim storage. SQLite needs versioned transactional copy, counts/hash checks, resumable rollback and explicit browser export/import.|
|AS20-06 tools|Network banner, keyboard/browser speech fallback, native Android speech recognition in debug and Internal Auth (RECORD_AUDIO requested only on microphone tap; no microphone access in offline Internal QA), system file chooser and user-initiated sharing. No broad files, camera or location permission. Check merged permissions in APK/AAB.|Confirm actual phone speech service, microphone permission grant/denial/retry, Bengali/Hindi/English, Android lifecycle cancellation, Stop leaves editable draft and explicit Send only. Android-selected speech service may use network; ORBIS stores no raw audio. Test file return, malformed PDF and image memory, history export, WebView print/download, share refusal and background privacy. Physical microphone acceptance pending.|
|AS21-01 product parity|App.tsx, design/AstroPanel, astro/calculate, ChatScreen, chat/session, DreamScreen and HistoryContent. Sign-in still guards personal routes. No bypass in distributed debug. Today and notifications remain preexisting placeholder states.|Compare all three locales and themes, family switching, cities, date boundaries and independent chart references. Check dream review, saved results, chat attachments, redirects, offline and server errors. Unconfigured services cannot certify flows.|
|AS21-02 user protection|Safety.tsx appears on Account, dream results and assistant replies. Localized notice only. No submission, invented endpoint, storage deletion or false success.|Block distribution on service integration and review below. Verify every generated surface including re-opened archives.|

## Reproduce and recover

Start with a clean isolated tree. Verify the external checksum manifest. Restore source ZIP into a new directory or apply the binary patch to the exact clean base using git apply --check followed by git apply --index. Compare git write-tree to the recorded tree. Git history, keys, private configuration, Gradle caches, SDK, node_modules and personal data are intentionally absent from the ZIP. Keep permission bits for android/gradlew. Owner Termux remains the only publication source. Do not overlay uncommitted work.

Use Linux, Node 24, JDK 21, Android platform 36, platform tools, build-tools 36.0.0. AGP 8.13.0, wrapper 8.14.3 with distribution digest, Capacitor 8.7.2. Use ANDROID_HOME and JAVA_HOME. Keep private .env files out of the checkout. The default test build has no configured Supabase or gateway. Export approved public settings in one shell for the complete sync and Gradle sequence. Do not pass provider keys. Leave MAYA_PWA_BUILD unset for Android. Native sync and PWA builds share dist, so run sequentially.

```sh
npm ci --ignore-scripts
npm audit --audit-level=high
npm run lint
npm run typecheck
npm run test:coverage
npm run quality:knip
npm run quality:jscpd
npm run build:pwa
npm run test:e2e
npm run android:sync
(cd android && ./gradlew --no-daemon :app:testDebugUnitTest :app:lintDebug :app:assembleDebug :app:assembleDebugAndroidTest)
python3 scripts/check-android.py
```

On a dedicated authorized test device run connectedDebugAndroidTest and inspect actual WebView origin, link verification, keyboard, offline and package update behavior. Never run synthetic instrumentation on a customer's installation. The new Android workflow is manual only, separate from unchanged strict web quality. No remote workflow has run for this candidate. Record exact Git tree, artifact digest, command, device and expected/actual for every release gate.

## External dependencies and order

1. Approve a single non-production identity tenant, Admin and Foundation deployment set. Confirm active status and issuer. Export public VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_ORBIS_CUSTOMER_API_URL and VITE_MAYA_GATEWAY_URL. Never infer an endpoint from Render status. Keep VITE_MAYA_DESIGN_WORKSPACE disabled. Approve exact https://localhost in both product origin allowlists, test OPTIONS, GET and POST, Authorization and Content-Type. Reject unintended origins and enforce server authorization regardless of CORS. Confirm configured membership adapter, grants, disabled user denial, separate product limits, redacted logs, distributed quota, hard cost cap and kill switch.
2. Select a verified HTTPS host. Set VITE_ASTRO_LINK_HOST to the bare host in both builds. Empty disables the alias. Publish /.well-known/assetlinks.json with handle_all_urls relation, android_app namespace, exact package and approved SHA-256 certificate. Keep test-domain debug and Play signing associations separate. Allowlist only the exact HTTPS /auth/astro return in Supabase. No wildcards or open redirects. Test cold and warm return, same-device verifier, duplicate, wrong host/path, expiry, replay, logged-in conflict and reset. Return must be a single code parameter. Check OS association and browser fallback. The historical OAuth/App Links plan is separate from the AA-D037 Google Credential Manager and Central nonce exchange below; neither route may be enabled without exact provider and signing acceptance.
3. Admin must supply approved authenticated account deletion and external web request path. Specify product-only versus shared ID consequences, reauthentication, confirmation, idempotency, request receipt/status, retention exceptions, revocation and safe local cleanup. Do not delete other products. Publish accessible HTTPS policy and deletion pages with real contact, timelines and identity verification. Add actual links and in-app initiation only after approval.
4. Foundation/Admin must supply a stable opaque output ID and authenticated report intake for chat, chart and dream replies. Require reason, optional consented excerpt, no raw history by default, duplicate protection, receipt, retry handling, moderation queue, response owner and retention policy. Add localized submission, abuse prevention and safety review before opening testing. No automatic paid generation.
5. After device proof and independent quality review obtain separate signing, Play listing and track approval. Keep upload key and Play signing key distinct, securely recoverable and outside source. Verify Play-delivered split assets, signing association and page size support again. Internal first, then Closed after app content, reviewer and account checks. No production authorization implied.

### AA-D011 native quality boundary

The Sonar quality workflow imports actual Android JaCoCo XML from the isolated
API 36 instrumentation suite and fails closed on any missing production source,
missed line or missed branch. Debug instrumentation is not a signed or published
app; release builds remain blocked, and physical lifecycle/update/Play acceptance
requires separate evidence and authorization.

### AA-D015 optional device lock and authenticated session storage

Astro remains usable without a device PIN, password, fingerprint or app lock.
The app never requests a new device lock or displays its own compulsory lock.
Where Android already has a secure screen lock and a recent OS authentication,
the session vault uses a new authentication-bound AES-GCM AndroidKeyStore key
with a five-minute key-use window. Older Android versions use the supported
compatibility validity-duration API. Normal device unlock authorizes access;
Astro does not launch a credential prompt. A phone without a secure lock or a
recent device credential uses a process-memory-only session, not a cleartext
persistent token; users can sign in and use all features. Closing/killing
the process can require signing in again or requesting a fresh confirmation
link. The retired v1 login vault alone is invalidated, requiring a one-time
sign-in; charts, messages, profile and other data are not deleted. A rejected
write or commit is not acknowledged. A stale persisted token is removed before
memory-only replacement, and key invalidation clears only the auth vault.
A fresh disposable CI emulator gets a random ephemeral test credential only
after its emulator identity is verified. Actual tests cover hardware-backed
AndroidKeyStore behavior where supported, secure-device and simulated no-lock
paths, memory-only behavior, auth expiry, invalidation and legacy session
retirement, along with existing storage and UI assertions. Physical device,
live Central authentication and production readiness are independent.

### AA-D027 screen capture

Owner approved capture by default (27 Dec). The whole-app FLAG_SECURE enforcement is removed. Native activity instrumentation asserts it is absent on launch and recreation, and retains the WebView file/mixed-content and inset checks. Actual physical screenshot and screen recording after installing the source-matched candidate are still required. Device/OS policy may independently limit capture, and user-visible capture is not uploaded by the app. The planned optional Settings switch is not yet implemented. Other authentication, backup and release guards stay unchanged.

### AA-D032 scoped Internal QA candidate (local, not certified)
Owner requested Internal and Closed testing before full live setup. Internal-only
offline packaging may validate Play installation, launcher, language, layout and
device lifecycle without connecting to Central ID, Foundation, or any customer
data. The `internalQa` Android build type retains the canonical app ID with
the normal release guard unchanged. Its merged manifest must not contain
INTERNET, it must be non-debuggable, and service configuration must be absent.
It is not a substitute for functional account, AI, report, deletion, reviewer
access or closed-test certification; do not promote the offline artifact to
Closed or Production. Use a dedicated owner-controlled upload key only after
verified packaging and distribution scope. Record exact AAB and certificate
hashes, inspect Play-delivered splits, and preserve authentic version evidence.

### AA-D035 owner-held key / manual signed Internal QA build (local candidate)
Owner approved a separate Astro upload key and four encrypted Astro repository
Secrets. The dedicated manual Main signing workflow requires a successful exact
Main push quality run, expected SHA and source versionCode. It does not
publish or deploy. It signs only the offline, non-debuggable Internal QA bundle
after the packaged manifest and bundle are validated; certificate must match
the owner's public certificate and source/payload hashes must match. Secrets are
only scoped to the isolated signing step; temporary key material is removed.
Do not promote the offline artifact to Closed or Production. Normal release
preReleaseBuild failure remains unchanged and activation requires separately
verified readiness. No other ORBIS product keys or credentials are used.


### AA-D037 Central live identity candidate (source only until independently tested)
Owner requested one shared Central identity, not an Astro-specific database,
and approved locally green Main then Internal testing on 27 Dec 2026.
The existing offline `internalQa` guard is unchanged. Its only permitted purpose
remains offline acceptance. The same manual signing workflow additionally has an
explicit `live-auth` candidate mode, native `internalAuth` variant, same package
and versionCode 2 (0.1.1), which permits the existing Admin Central issuer/API
only and requires the non-privileged public key in repository variable
`ASTRO_CENTRAL_PUBLISHABLE_KEY`. Missing, invalid or privileged configuration
fails closed; no service-role keys, new projects, or Foundation AI activation.
No App Links, AI reports, public release, or alternate live server is enabled
by this mode. Both variants retain no backup, no cleartext, no ad ID, non-debug
manifest requirements, exact source and payload/signing parity. Normal
release guard is still unchanged. The artifact is never automatically published.

Existing Central password and Google proof exchange verifies the server-issued
canonical ORBIS identity pair and authenticated subject before storing a session.
An already linked Google account uses its original ORBIS ID; a matching but
unlinked verified Gmail must authenticate its existing ORBIS ID and explicitly
link Google; it must not silently provision a second identity. Names translated
for display are not identity keys. New association is Astro-scoped and separate
from any profile or AI entitlement; old Khata data stays untouched. Real
Google Credential Manager with Play app-signing fingerprint, account/profile
creation/association, existing-account roundtrip and upgrades need actual
signed-device and Central server evidence. The current Render Admin live
revision 158c148b (7 Dec) predates the current Main ce30c004 Astro association
route; deployment and migration are separate owner-approved steps. No actual
provider access, production or Closed approval is implied by a compiled bundle.

### AA-D042 — V3 device acceptance correction (local candidate)

V2 physical login failed before the Google account chooser and the keyboard occupied
another keyboard-height of blank content. Capacitor 8.7.2 SystemBars already owns
decor-window system bars and IME insets. Remove the duplicate MainActivity content
padding listener; leave adjustResize, secure WebView settings, and existing design
unchanged. Test closed/open/closed IME insets without duplicate content padding.
Native Google launch must occur on the Activity main thread, including bridge-thread
invocations; cancellation before dispatch must never open a stale picker. Expose
only fixed non-secret authentication stage codes, with no token/provider messages.

Dedicated reviewer V2 live API/readback passed with the same Central ID and packaged
public key, but a login request took 9.28 seconds against the old 10-second deadline.
Use a bounded 30-second request deadline, no automatic credential retries, unchanged
receipt/issuer/subject/nonce checks. Physical acceptance is still required.

Google Cloud Central project orbis-khata-backup must contain Android OAuth clients
for the exact Astro package com.orbisaideveloper.astro and Play signing certificates.
Play Console current classical SHA-1 46:D1:85:AD:32:C8:43:05:E9:E2:BC:EF:80:86:4E:A5:3A:5F:A0:AE;
previous SHA-1 43:48:1D:DA:1A:19:7D:B2:FB:2B:21:A3:F7:81:7B:9B:8E:23:6E:0E.
Current Google Cloud client inventory is not verified (site unavailable), so do
not assert that these clients are missing/registered or that Google login is fixed.
Never alter the shared web OAuth client, nonce checking or Khata clients. V3 source
versionCode 3 (0.1.2) reserved for signed Internal test only after certification.

### AA-D073 — Independent versioning
Once certified, the manual Internal signing workflow accepts an exact compatible
green Main SHA, independent code/name and verified highest used Play code.
Historical commits with different workflow/validator blobs are rejected.
No source-version bump or repeat quality run for already certified compatible
source. The operator must verify the Play code floor and recheck before upload;
the workflow additionally checks retained artifact codes and V5 baseline.
Actual AAB manifest is decoded with the existing pinned AGP bundletool,
and both code and name must match the supplied inputs. Existing key and
signed payload parity checks remain unchanged. No automatic publication.


### AA-D080 — exact Foundation endpoint for live Internal candidate (2 January 2027 IST)

Signed V8 run 53289690793/job165031083899 failed before signing at
preInternalAuthBuild: the already-approved, exact Foundation Maya gateway
passed the JavaScript validator but the older native guard denied any URL.
Require that one exact HTTPS endpoint in live-auth and reject missing or other
URLs. Offline Internal QA continues to reject all gateway URLs; production
release remains blocked. Other existing identity/configuration denials and
public-key validation remain unchanged. No new provider, key, permission,
version code or application feature is introduced. Cross-layer regression
must pass, followed by exact green Main and independent Internal signed build.
