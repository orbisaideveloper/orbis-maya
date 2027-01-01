import {afterEach,expect,it,vi} from 'vitest'
import {readFileSync} from 'node:fs'
import {openKernel} from '../src/astro/precision/kernel'
import {ephemeris} from '../src/astro/precision/load'
import {cheb,decodeSegment,evaluateRecord} from '../src/astro/precision/spkMath'
import {deflect,solveLightTime} from '../src/astro/precision/apparent'
import {historicDeltaT,precisionTime} from '../src/astro/precision/time'
import {frame,tdBSeconds} from '../src/astro/precision/frame'
import rows from './fixtures/precision-kernel-reference.json'
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})
const buffer=()=>{const b=readFileSync('public/ephemeris/de440s.bsp');return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength) as ArrayBuffer}
const error=(a:number[],b:number[])=>Math.hypot(...a.map((x,i)=>x-b[i]))
const cross=(a:number[],b:number[])=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=(a:number[])=>a.map(x=>x/Math.hypot(...a))
it('replays all 369 independent kernel and IAU reference epochs through production code',()=>{
 const k=ephemeris()
 for(const r of rows){
  for(const [id,p,v] of r.relative as [number,number[],number[]][]){
   const got=k.relative(id,r.et)
   expect(error(got.position,p)).toBeLessThan(.005)
   expect(error(got.velocity,v)).toBeLessThan(.000001)
  }
  for(const [id,v] of r.full as [number,number[],number][]){
   expect(Math.asin(Math.min(1,Math.hypot(...cross(unit(k.apparent(id,r.et)),unit(v)))))*180/Math.PI*3600).toBeLessThan(.002)
  }
  const f=frame(r.tt)
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)expect(Math.abs(f.ecliptic[i][j]-r.erfa_ecl[i][j])).toBeLessThan(1e-12)
  expect(Math.abs(tdBSeconds(r.tt)-r.et)).toBeLessThan(.00001)
 }
})
it('rejects truncated, corrupted and unavailable kernel input; owns verified bytes',async()=>{
 await expect(openKernel(new ArrayBuffer(8))).rejects.toThrow('DE440S_SIZE')
 const b=buffer(),k=await openKernel(b),pre=k.relative(399,0)
 const bytes=new Uint8Array(b);bytes.fill(0,2967308*8,2967308*8+15000)
 expect(k.relative(399,0)).toEqual(pre)
 await expect(openKernel(b)).rejects.toThrow('DE440S_HASH')
 for(const [id,t] of [[500,0],[399,NaN],[399,-1e12],[399,1e12]])expect(()=>k.relative(id,t)).toThrow('DE440S_RANGE')
})
it('evaluates exact Chebyshev polynomials, record boundaries, and validates a Type 2 directory',()=>{
 expect(cheb(()=>7,1,1,.5)).toEqual([7,0])
 const coeff=[2,3,4]
 expect(cheb(i=>coeff[i],0,3,.5)).toEqual([1.5,11])
 const good=[0,10,5,1]
 const read=(i:number)=>good[i-6]
 const s=decodeSegment(read,0,1,9)
 expect(s.count).toBe(1)
 const words=[5,5,1,2,3]
 expect(evaluateRecord(i=>words[i-1],s,10)).toEqual({position:[1,2,3],velocity:[0,0,0]})
 for(const invalid of [[0,0,5,1],[0,10,5.5,1],[0,10,5,1.5],[0,10,5,0],[0,10,4,1],[0,10,6,1],[0,10,5,2]]){
  expect(()=>decodeSegment(i=>invalid[i-6],0,1,9)).toThrow('TYPE2_LAYOUT')
 }
 expect(()=>evaluateRecord(i=>i===2?0:words[i-1],s,5)).toThrow('DE440S_RECORD')
 expect(()=>evaluateRecord(i=>words[i-1],s,15)).toThrow('DE440S_RECORD')
})
it('fails closed on nonconvergent light time and physically singular deflection',()=>{
 const c=299792.458,earth=[0,0,0]
 const oscillate=(_id:number,et:number)=>({position:[et===-1?2*c:c,0,0],velocity:[0,0,0]})
 expect(()=>solveLightTime(oscillate,1,0,earth)).toThrow('LIGHT_TIME')
 expect(deflect([1,0,0],[-1,0,0],1)).toEqual([1,0,0])
 expect(()=>deflect([1,0,0],[0,1,0],0)).toThrow('DEFLECTION_SINGULAR')
})
it('verifies historical time bounds and explicit UTC/TT/UT1 policies',()=>{
 expect(()=>historicDeltaT(NaN)).toThrow('HISTORIC_TIME_OUT_OF_RANGE')
 expect(()=>historicDeltaT(-1e10)).toThrow('HISTORIC_TIME_OUT_OF_RANGE')
 expect(()=>historicDeltaT(1e10)).toThrow('HISTORIC_TIME_OUT_OF_RANGE')
 expect(()=>precisionTime('invalid')).toThrow('INVALID_TIME')
 expect(precisionTime('1900-01-01T00:00:00Z').policy).toContain('Historical UT1')
 const t=precisionTime('1972-06-01T00:00:00Z')
 expect(t.policy).toContain('historical Delta-T estimate')
 expect(t.tt-t.ut).toBeGreaterThan(0)
 expect(()=>precisionTime('2027-06-28T00:00:00Z')).toThrow('LEAP_SECOND_TABLE_EXPIRED')
})
it('loads one same-origin asset for concurrent callers and retries a rejected response',async()=>{
 vi.resetModules()
 const l=await import('../src/astro/precision/load')
 expect(()=>l.ephemeris()).toThrow('EPHEMERIS_NOT_READY')
 const f=vi.fn().mockResolvedValueOnce({ok:false}).mockResolvedValueOnce({ok:true,arrayBuffer:async()=>buffer()})
 vi.stubGlobal('fetch',f)
 await expect(l.prepareEphemeris()).rejects.toThrow('EPHEMERIS_UNAVAILABLE')
 const [a,b]=await Promise.all([l.prepareEphemeris(),l.prepareEphemeris()])
 expect(a).toBe(b);expect(await l.prepareEphemeris()).toBe(a);expect(f).toHaveBeenCalledTimes(2)
 expect(f).toHaveBeenLastCalledWith('/ephemeris/de440s.bsp',{credentials:'omit',redirect:'error'})
})
