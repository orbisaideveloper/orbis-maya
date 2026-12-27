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
