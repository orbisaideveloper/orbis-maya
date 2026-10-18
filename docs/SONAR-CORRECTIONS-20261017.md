# Sonar corrective candidate — 2026-10-17

Evidence: ORBIS-SONAR-HISTORY-READ-20261017-080342.txt. These are the original reported line numbers, before this patch.

Source fixes are prepared. Termux targeted/full certification and a new remote Sonar scan remain required; zero current issues is not claimed. No merge, deploy or live database changes are performed.

| File and original line | Rule | Finding |
| --- | --- | --- |
| `src/profile/CloudBirthProfiles.tsx:25` | `typescript:S3776` | Refactor this function to reduce its Cognitive Complexity from 18 to the 15 allowed. |
| `src/profile/CloudBirthProfiles.tsx:34` | `typescript:S2681` | This statement will not be executed conditionally; only the first statement will be. The rest will execute unconditionally. |
| `src/profile/CloudBirthProfiles.tsx:53` | `typescript:S3358` | Extract this nested ternary operation into an independent statement. |
| `src/profile/CommonAccountProfile.tsx:28` | `typescript:S6551` | 'data.get(key)??''' may use Object's default stringification format ('[object Object]') when stringified. |
| `src/profile/cloud-birth.ts:33` | `typescript:S6582` | Prefer using an optional chain expression instead, as it's more concise and easier to read. |
| `src/App.css:3` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:3` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:3` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:3` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:145` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:189` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:200` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:200` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:234` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:234` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:234` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:245` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:301` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:301` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:301` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:301` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:307` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:310` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:310` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:176` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:219` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:231` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:259` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:275` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:349` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:527` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:529` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:529` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:529` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:529` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:529` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:529` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:530` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:530` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:530` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:530` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:531` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:531` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:531` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:531` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/App.css:531` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/chat/view.css:7` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |
| `src/chat/view.css:37` | `css:S9423` | Remove this "!important" and resolve the specificity conflict instead. |

Fixes: separate local restore from network save, explicit confirmation lookup, typed text form values and optional saved-profile lookup. Replace CSS priority flags with explicit base/override cascade layers across every imported stylesheet. Browser regression compares pre-fix styles across 11 routes, three themes and three viewport sizes, including open detail menus. The previous semantic-layout regression remains enabled.

Checkpoint: parent main 38fb9eb1a35c5b6f39098c1c65727a6cb8dffc04. Central-ID live acceptance and deployment remain separate.

Next: owner runs guarded patch and exact-source certification, shares its single Downloads report, then approves the reviewed commit/push. A new remote Sonar result is needed before release.
