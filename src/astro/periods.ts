// Traditional equal-arc nakshatra and angular-balance Vimshottari model.
// BPHS, chapters 46.12–16 and 51.1–2: lord order, years, birth balance,
// and proportional subperiods. The angular fraction is the chosen modern
// approximation to the lunar transit-time fraction. Not astronomical prediction.
const lords = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury'] as const
type DashaLord = typeof lords[number]
const years: Readonly<Record<DashaLord, number>> = {
 Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17,
}
const names = [
 'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra', 'Punarvasu', 'Pushya', 'Ashlesha',
 'Magha', 'Purva Phalguni', 'Uttara Phalguni', 'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
 'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha',
 'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
] as const

// Explicit Julian-year convention, not a claim that all traditions use it.
export const DASHA_YEAR_DAYS = 365.25
const yearMs = DASHA_YEAR_DAYS * 86_400_000
const cycleYears = 120
const padaEnds = Array.from({length: 108}, (_, i) => (i + 1) * 10 / 3)
export type Nakshatra = Readonly<{index: number; name: string; lord: DashaLord; pada: number}>
export type DashaPeriod = Readonly<{lord: DashaLord; startMs: number; endMs: number}>

export function getNakshatra(longitude: number): Nakshatra {
 if (!Number.isFinite(longitude) || longitude < 0 || longitude >= 360) throw new Error('INVALID_NAKSHATRA_LONGITUDE')
 // Compare with each canonical rational boundary rather than floor(longitude / width);
 // floating-point division otherwise puts some exact boundaries in the previous pada.
 const part = padaEnds.findIndex(end => longitude < end)
 const index = Math.floor(part / 4)
 return {index, name: names[index], lord: lords[index % lords.length], pada: part % 4 + 1}
}

function utcMillis(utc: string): number {
 if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(utc)) throw new Error('INVALID_DASHA_UTC')
 const ms = Date.parse(utc)
 const canonical = utc.length === 20 ? utc.replace('Z', '.000Z') : utc
 if (!Number.isFinite(ms) || new Date(ms).toISOString() !== canonical) throw new Error('INVALID_DASHA_UTC')
 return ms
}

// Includes the full first mahadasha, which began before birth if the lunar
// nakshatra is partly elapsed. Keeping that full interval is essential for
// correct antardasha/pratyantardasha at birth. Show only its residual duration
// to the user when describing the birth balance. The tenth period repeats the
// natal lord so the timeline covers at least 120 years after birth.
export function vimshottariTimeline(birthUtc: string, moonLongitude: number): DashaPeriod[] {
 const birth = utcMillis(birthUtc)
 const {index, lord} = getNakshatra(moonLongitude)
 const first = lords.indexOf(lord)
 const full = years[lord] * yearMs
 const elapsedFraction = (moonLongitude - index * 40 / 3) / (40 / 3)
 // At millisecond precision, keep the birth instant in the correct lunar lord,
 // even when longitude is immediately below the upper boundary.
 const elapsedMs = Math.min(full - 1, Math.round(full * elapsedFraction))
 let start = birth - elapsedMs
 return Array.from({length: 10}, (_, i) => {
  const nextLord = lords[(first + i) % lords.length]
  const end = start + years[nextLord] * yearMs
  const period = {lord: nextLord, startMs: start, endMs: end}
  start = end
  return period
 })
}

function validPeriod(period: DashaPeriod): boolean {
 const span = period.endMs - period.startMs
 return lords.includes(period.lord) && Number.isSafeInteger(period.startMs) &&
  Number.isSafeInteger(period.endMs) && span >= cycleYears && span <= 20 * yearMs
}

// Each parent's own lord begins its child sequence. Use cumulative fractions
// of the full span to round each boundary once; no per-period rounding drift.
export function dashaChildren(period: DashaPeriod): DashaPeriod[] {
 if (!validPeriod(period)) throw new Error('INVALID_DASHA_PERIOD')
 const first = lords.indexOf(period.lord), span = period.endMs - period.startMs
 let total = 0, start = period.startMs
 return lords.map((_, i) => {
  const lord = lords[(first + i) % lords.length]
  total += years[lord]
  const end = period.startMs + Math.round(span * total / cycleYears)
  const child = {lord, startMs: start, endMs: end}
  start = end
  return child
 })
}

function periodAt(periods: readonly DashaPeriod[], atMs: number): DashaPeriod | undefined {
 return periods.find(period => atMs >= period.startMs && atMs < period.endMs)
}

// Half-open [start, end) at every level. Optional birthMs prevents displaying
// a pre-birth period when a date selector is set earlier than the natal instant.
export function currentDasha(timeline: readonly DashaPeriod[], nowMs: number, birthMs = timeline[0]?.startMs) {
 if (!Number.isSafeInteger(nowMs)) throw new Error('INVALID_DASHA_INSTANT')
 if (nowMs < birthMs) return null
 const maha = periodAt(timeline, nowMs)
 if (!maha) return null
 // Valid children exactly partition the parent, so an in-range instant
 // belongs to one and only one child at every level.
 const antara = periodAt(dashaChildren(maha), nowMs)!
 const pratyantara = periodAt(dashaChildren(antara), nowMs)!
 return {maha, antara, pratyantara}
}
