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
- AA-D079 (2 Jan 2027): use the existing 178px Kundli Universe hero (same image,
  vertical gradient, white fade, and safe-area padding) on feature landing pages,
  including Panchanga and personal guidance. Keep chat, dream conversations, and
  report drilldowns compact with the identical artwork and gradient, not the old
  purple full-page background. Content and bottom navigation remain white.
- Android top StatusBar text/icons follow the displayed header contrast through
  the existing Capacitor SystemBars bridge; dark Universe artwork requires light
  icons even in phone light mode. Navigation bar and IME insets stay unchanged.
  Native instrumentation and physical phone acceptance are separate evidence.
- Record screenshot comparison, route/language/control mapping, unit/browser tests,
  accessibility focus and actual Android evidence separately. Exact visual parity
  is not implied by static source mapping; changes require approval and test-with-change.

## Quality
Use portable ORBIS Quality Engine Core (Foundation commit
077675a49962529048634786dd3e67f765a30e10) and JS adapter plus Astro-specific
changed source/module/function constraints. Local first, no suppression; existing
Sonar, coverage, test, Android and mapping requirements remain independent.
- AA-D079 voice acceptance: Bengali, Hindi and English dictation uses the
  selected speech locale. Speech results and recognition-end/Stop events only
  update the editable draft; Send is disabled while listening. Only explicit
  user Send activates the existing chat request. Browser speech mocks do not
  imply physical Android microphone support; validate on a real device.

- AA-D089 (2 Jan 2027): remove three legacy Astral/sprite PNGs and unused SVGs
  from shipped public assets. The shared approved Universe art is used in theme
  swatches, preview illustrations, guest fallback, workspace and recovery/account
  states; retained preference keys preserve user settings. Use the approved
  zodiac mark for small interior placeholders, no company logo on entry screens.
  A 512×512 derivative of the approved ORBIS install emblem remains only for
  browser/PWA identity; existing Android launcher identity is unchanged.
  Approved Universe assets and JPL ephemeris are byte-identical. Microphone
  hardware optional, permission still requested only for explicit voice input.
