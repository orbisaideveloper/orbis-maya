# Maya Termux and authorized Cloud workflow

## 1. Primary rule

The owner may develop from Android Termux or an authorized Cloud working tree. The 2026-09-30 bootstrap is historical; the owner superseded the Termux-only restriction on 2027-01-02 (16:14 IST). Both paths require exact current Main baseline, reviewed local diff, applicable local verification, explicit approval, non-force push with expected head, remote readback and CI/Sonar certification. Never overwrite unreviewed owner-local work.

## 2. Expected local path

`~/orbis-maya`

Expected remote:

`git@github.com:orbisaideveloper/orbis-maya.git`

Before mutating setup or Git operations, verify path and remote.

## 3. Shared environment

The phone already has shared ORBIS development tooling.

Do not reinstall/upgrade shared tools just because Maya is new.

Inspect first.

### Native Termux

Use for:

- Git/source ownership;
- local editing;
- Vite development server;
- compatible dependency audit;
- ESLint;
- TypeScript;
- Vitest and coverage;
- core Vite production build.

Native Android is not the required execution environment for Playwright browser E2E or KNIP certification.

### Ubuntu/proot

Use for standard-Linux/glibc-dependent certification:

- fresh Linux dependency installation;
- KNIP;
- JSCPD;
- full PWA/Workbox build;
- Playwright Chromium;
- mobile E2E;
- other tooling that is unreliable in Android userspace.

The persistent Maya Linux certification command is:

`~/.local/bin/maya-linux-cert`

Do not change another ORBIS repository while working on Maya.

## 4. Normal development cycle

1. confirm repository/path/branch;
2. inspect current status;
3. make one coherent change;
4. run targeted checks;
5. preview locally when relevant;
6. update durable documentation if architecture changed;
7. update `docs/PROJECT_STATUS.md`;
8. when the owner declares work ready, run final certification;
9. obtain explicit approval;
10. commit/push the exact reviewed local tree using Termux or authorized Cloud;
11. inspect GitHub Actions/Sonar;
12. diagnose any failure and repair through the chosen authorized environment; no blind retry.

## 5. Reports

Evidence-producing commands should write timestamped reports to:

`$HOME/storage/downloads/`

For authorized Cloud, retain equivalent timestamped reports privately and update the canonical Drive handoff with verified readback.

Reports should include, where useful:

- time;
- repo path;
- branch;
- HEAD;
- purpose;
- checks/stages;
- PASS/FAIL;
- exit code;
- report path.

Never print tokens/secrets into reports.

## 6. Long-running commands

Keep the interactive Termux shell usable.

Prefer report-oriented execution that preserves results on failure.

Do not close the user's shell with a misplaced top-level `exit`.

## 7. Git safety

- no force push by default;
- no history rewrite by default;
- no silent reset/discard of local work;
- no push without owner approval;
- no deployment merely because CI is green.

## 8. Branch model

Maya uses one active Git branch:

- `main`: canonical working, CI-quality and release branch.

Normal work is performed in the local working tree first.

Before pushing `main`:

1. run the local server/manual application check when an application scaffold exists;
2. run the applicable automated local checks and E2E;
3. run final local certification;
4. obtain explicit owner approval.

After the push, GitHub Actions and SonarQube Cloud must pass before release/deployment eligibility.

A failing `main` run is repaired through a new locally verified commit. Do not deploy a red `main`.

## 9. Current known environment notes

Verified through 2026-10-01:

- native Termux was the canonical Maya Git/source environment at that historical checkpoint; authorized Cloud is also permitted under the 2027-01-02 owner decision;
- native Termux Node is available for compatible development work;
- Ubuntu/proot is installed;
- Ubuntu is 26.04 LTS on aarch64;
- Ubuntu Node 24 is available;
- Codex is available in Ubuntu;
- Playwright Chromium and required Linux browser dependencies are installed in the Maya Linux certification environment;
- native Android Playwright browser execution is not used;
- native Android KNIP is not a required certification path;
- full PWA/Workbox generation is certified in Linux/GitHub Actions;
- local Sonar CLI is not required for the baseline because GitHub Actions performs the authoritative Sonar scan and Quality Gate wait;
- do not install or upgrade shared Java/Sonar tooling unless a future Maya task explicitly requires it.
