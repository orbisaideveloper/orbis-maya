import { describe, expect, it } from 'vitest'
import {
 currentDasha, DASHA_YEAR_DAYS, dashaChildren, getNakshatra, vimshottariTimeline,
 type DashaPeriod,
} from '../src/astro/periods'

const birth = '2000-01-01T00:00:00.000Z'
const birthMs = Date.parse(birth)
const year = 31_557_600_000 // 365.25 × 86400000, defined by model
const iso = (ms: number) => new Date(ms).toISOString()
const order = ['Ketu', 'Venus', 'Sun', 'Moon', 'Mars', 'Rahu', 'Jupiter', 'Saturn', 'Mercury']
const spans = [7, 20, 6, 10, 7, 18, 16, 19, 17]
const expectContinuous = (periods: readonly DashaPeriod[]) => {
 for (let i = 0; i < periods.length; i++) {
  expect(periods[i].endMs).toBeGreaterThan(periods[i].startMs)
  if (i > 0) expect(periods[i].startMs).toBe(periods[i - 1].endMs)
 }
}

describe('27 equal nakshatras and 108 padas', () => {
 it('assigns every exact boundary and the points immediately before and after it', () => {
  for (let part = 0; part < 108; part++) {
   const angle = part * 10 / 3
   const index = Math.floor(part / 4), pada = part % 4 + 1
   expect(getNakshatra(angle)).toMatchObject({index, pada, lord: order[index % 9]})
   expect(getNakshatra(angle + 1e-8)).toMatchObject({index, pada})
   if (part > 0) {
    expect(getNakshatra(angle - 1e-8)).toMatchObject({
     index: Math.floor((part - 1) / 4), pada: (part - 1) % 4 + 1,
    })
   }
  }
  expect(getNakshatra(359.99999999999994)).toMatchObject({index: 26, name: 'Revati', lord: 'Mercury', pada: 4})
 })
 it('recognizes independent conventional examples', () => {
  expect(getNakshatra(0)).toEqual({index: 0, name: 'Ashwini', lord: 'Ketu', pada: 1})
  expect(getNakshatra(45)).toEqual({index: 3, name: 'Rohini', lord: 'Moon', pada: 2})
  expect(getNakshatra(288.25)).toEqual({index: 21, name: 'Shravana', lord: 'Moon', pada: 3})
 })
 it.each([NaN, Infinity, -Infinity, -0.0001, 360, 720])('rejects invalid longitude %s', angle => {
  expect(() => getNakshatra(angle)).toThrow('INVALID_NAKSHATRA_LONGITUDE')
  expect(() => vimshottariTimeline(birth, angle)).toThrow('INVALID_NAKSHATRA_LONGITUDE')
 })
})

describe('Vimshottari timelines using the explicit Julian-year angular model', () => {
 it('has independent Ketu boundary dates and the expected nine-lord order', () => {
  expect(DASHA_YEAR_DAYS).toBe(365.25)
  const maha = vimshottariTimeline(birth, 0)
  expect(maha.map(x => x.lord)).toEqual([...order, 'Ketu'])
  expect(maha[0].startMs).toBe(birthMs)
  expect(iso(maha[0].endMs)).toBe('2006-12-31T18:00:00.000Z')
  expect(maha[8].endMs - birthMs).toBe(120 * year)
  expectContinuous(maha)
  maha.slice(0, 9).forEach((p, i) => expect(p.endMs - p.startMs).toBe(spans[i] * year))
  const antara = dashaChildren(maha[0])
  expect(antara.map(x => x.lord)).toEqual(order)
  expect(iso(antara[0].endMs)).toBe('2000-05-29T03:27:00.000Z')
  const pratyantara = dashaChildren(antara[0])
  expect(iso(pratyantara[0].endMs)).toBe('2000-01-09T16:48:04.500Z')
  expect(currentDasha(maha, birthMs)).toEqual({maha: maha[0], antara: antara[0], pratyantara: pratyantara[0]})
 })
 it('calculates the remaining Moon period from a quarter-elapsed Rohini fixture', () => {
  // Quarter of Rohini's 13°20′ arc elapsed. Moon's 10-year period is
  // already 2.5 years old; its balance at birth is 7.5 years.
  const maha = vimshottariTimeline(birth, 130/3)
  expect(iso(maha[0].startMs)).toBe('1997-07-01T21:00:00.000Z')
  expect(iso(maha[0].endMs)).toBe('2007-07-02T09:00:00.000Z')
  expect(maha[0].endMs - birthMs).toBe(7.5 * year)
  const antara = dashaChildren(maha[0])
  expect(antara.slice(0,3).map(x => x.lord)).toEqual(['Moon','Mars','Rahu'])
  expect(iso(antara[0].endMs)).toBe('1998-05-02T06:00:00.000Z')
  expect(iso(antara[1].endMs)).toBe('1998-12-01T07:30:00.000Z')
  expect(iso(antara[2].endMs)).toBe('2000-06-01T04:30:00.000Z')
  // Crucial: do not restart Moon/Moon at birth; Moon/Rahu is already running.
  expect(currentDasha(maha, birthMs)?.antara.lord).toBe('Rahu')
  expect(currentDasha(maha, birthMs - 1, birthMs)).toBeNull()
 })
 it('partitions all maha, antara and pratyantara periods with no gaps or drift', () => {
  for (let i = 0; i < 27; i++) {
   const maha = vimshottariTimeline(birth, (i + 0.6) * 40 / 3)
   expectContinuous(maha)
   expect(maha[9].endMs).toBeGreaterThan(birthMs + 120 * year)
   for (const m of maha) {
    const children = dashaChildren(m)
    expect(children[0].lord).toBe(m.lord)
    expect(children[0].startMs).toBe(m.startMs)
    expect(children[8].endMs).toBe(m.endMs)
    expectContinuous(children)
    for (const a of children) {
     expect(a.endMs - a.startMs).toBeCloseTo((m.endMs - m.startMs) * spans[order.indexOf(a.lord)] / 120, -1)
     const sub = dashaChildren(a)
     expect(sub[0].lord).toBe(a.lord)
     expect(sub[0].startMs).toBe(a.startMs)
     expect(sub[8].endMs).toBe(a.endMs)
     expectContinuous(sub)
    }
   }
  }
 })
 it('assigns exact transitions to the next period at each level', () => {
  const maha = vimshottariTimeline(birth, 0)
  const antara = dashaChildren(maha[0])
  const pratyantara = dashaChildren(antara[0])
  expect(currentDasha(maha, pratyantara[0].endMs - 1)?.pratyantara).toEqual(pratyantara[0])
  expect(currentDasha(maha, pratyantara[0].endMs)?.pratyantara).toEqual(pratyantara[1])
  expect(currentDasha(maha, antara[0].endMs - 1)?.antara).toEqual(antara[0])
  expect(currentDasha(maha, antara[0].endMs)?.antara).toEqual(antara[1])
  expect(currentDasha(maha, maha[0].endMs - 1)?.maha).toEqual(maha[0])
  expect(currentDasha(maha, maha[0].endMs)?.maha).toEqual(maha[1])
  expect(currentDasha(maha, maha[9].endMs)).toBeNull()
  expect(currentDasha(maha, birthMs - 1)).toBeNull()
  expect(currentDasha([], birthMs)).toBeNull()
 })
 it('keeps birth in the earlier lord at the representable instant just before an arc boundary', () => {
  const nearEnd = 359.99999999999994
  const maha = vimshottariTimeline(birth, nearEnd)
  expect(maha[0].lord).toBe('Mercury')
  expect(maha[0].endMs).toBe(birthMs + 1)
  expect(currentDasha(maha, birthMs)?.maha.lord).toBe('Mercury')
  expect(currentDasha(maha, birthMs + 1)?.maha.lord).toBe('Ketu')
 })
 it('accepts a canonical UTC date without milliseconds but never a local clock string', () => {
  expect(vimshottariTimeline('2000-01-01T00:00:00Z', 0)).toEqual(vimshottariTimeline(birth, 0))
 })
 it.each([
  '2000-02-30T00:00:00.000Z', '2000-01-01T24:00:00.000Z', '2000-01-01', '2000-01-01T00:00:00',
  '2000-01-01T00:00:00+05:30', '2027-13-01T00:00:00.000Z', '',
 ])('rejects invalid or ambiguous UTC input %s', value => {
  expect(() => vimshottariTimeline(value, 0)).toThrow('INVALID_DASHA_UTC')
 })
 it('rejects invalid periods and non-integer instants', () => {
  const valid = vimshottariTimeline(birth, 0)[0]
  const malformed = [
   {...valid, lord: 'Invalid'}, {...valid, startMs: NaN}, {...valid, endMs: Infinity},
   {...valid, endMs: valid.startMs}, {...valid, endMs: valid.startMs + 21*year},
  ] as DashaPeriod[]
  malformed.forEach(p => expect(() => dashaChildren(p)).toThrow('INVALID_DASHA_PERIOD'))
  expect(() => currentDasha([valid], NaN)).toThrow('INVALID_DASHA_INSTANT')
  expect(() => currentDasha([valid], birthMs + 0.5)).toThrow('INVALID_DASHA_INSTANT')
 })
})

it('matches independent Venus birth-balance and subperiod epoch fixtures',()=>{
 const utc='2000-01-01T00:00:00Z'
 const full=vimshottariTimeline(utc,40/3)
 expect(full[0].lord).toBe('Venus')
 expect(new Date(dashaChildren(full[0])[0].endMs).toISOString()).toBe('2003-05-02T12:00:00.000Z')
 expect(new Date(full[0].endMs).toISOString()).toBe('2020-01-01T00:00:00.000Z')
 expect(currentDasha(full,full[0].endMs-1000)?.maha.lord).toBe('Venus')
 expect(currentDasha(full,full[0].endMs)?.maha.lord).toBe('Sun')
 const halfway=vimshottariTimeline(utc,20)
 expect(new Date(halfway[0].endMs).toISOString()).toBe('2009-12-31T12:00:00.000Z')
})
