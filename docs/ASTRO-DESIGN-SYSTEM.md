# Astro Kundli — locked Universe design system v2

Owner approval: 27 December 2026, 20:53 IST. Reference HTML Drive ID
1Yt53dh4qBzJZZrUcDG987d1d4Mqu6YLA, SHA256
67dd54a09a307b9fecfc2b6ca41feb135349c333457f332f976aae779f5c26f8.
Reference is a design/demo fixture, not evidence of real authentication.

## Visual contract
- Four primary surfaces: welcome, sign-in, sign-up, signed-in home. Navy #193B76,
  pure white, muted #526789. Original photoreal Universe artwork fades continuously
  into white; no added ORBIS logo or outer ring. Real profile photos may appear
  without a substitute company logo; long names remain inside their own two lines.
- Reuse the shared language dropdown, CSS, design tokens and icon components.
  Transparent text menu expands beneath globe and selected language; no box.
  Name localization is display-only, approximate transliteration when original
  script differs. Never update or match an identity using a derived display name.
- Sign-in title below the larger Universe header; signup title higher to fit four
  fields. Both password fields independently reveal/hide. All actions use existing
  Central authentication; Google provider callback and account mapping verified
  independently. Recovery/deletion remain available. Privacy-only route is isolated.
- Home: five functional destinations, disabled Palmistry sixth card until actual
  implementation, Settings only in bottom navigation. One active nav color only.
  Gentle illumination animation respects reduced-motion. No invented daily insight,
  predictions, or fake guest accounts. Safe insets, mobile/tablet/desktop fit and
  scroll escape if the display is too short or accessibility text sizing increases.
- Asset mapping: public/art/welcome-universe.webp, welcome-zodiac.svg;
  public/art/universe/{hero,account,dream,astro,maya,saved,today,palm}.webp.
  Assets taken from approved HTML; no arbitrary replacements. UI source:
  src/design/universe/, src/LanguagePicker.tsx, src/auth/AccountEntryForm.tsx.
- Record screenshot comparison, route/language/control mapping, unit/browser tests,
  accessibility focus and actual Android evidence separately. Exact visual parity
  is not implied by static source mapping; changes require approval and test-with-change.

## Quality
Use portable ORBIS Quality Engine Core (Foundation commit
077675a49962529048634786dd3e67f765a30e10) and JS adapter plus Astro-specific
changed source/module/function constraints. Local first, no suppression; existing
Sonar, coverage, test, Android and mapping requirements remain independent.
