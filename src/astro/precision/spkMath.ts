// Type 2 Chebyshev record evaluation, units km and km/s.
export type Vector3=number[]
export type State=Readonly<{position:Vector3;velocity:Vector3}>
export type ReadWord=(i:number)=>number
export type Segment=Readonly<{center:number;start:number;initial:number;interval:number;recordSize:number;records:number;count:number}>
export function cheb(read:ReadWord,offset:number,count:number,x:number){
 let t0=1,t1=x,d0=0,d1=1,p=read(offset),v=0
 if(count>1){const a=read(offset+1);p+=a*x;v+=a}
 for(let i=2;i<count;i++){
  const t2=2*x*t1-t0,d2=2*t1+2*x*d1-d0,a=read(offset+i)
  p+=a*t2;v+=a*d2;t0=t1;t1=t2;d0=d1;d1=d2
 }
 return [p,v]
}
export function decodeSegment(read:ReadWord,center:number,start:number,end:number):Segment{
 const initial=read(end-3),interval=read(end-2),recordSize=read(end-1),records=read(end)
 const valid=interval>0&&Number.isInteger(recordSize)&&Number.isInteger(records)&&records>0&&recordSize>=5&&(recordSize-2)%3===0&&recordSize*records===end-start-3
 if(!valid)throw new Error('TYPE2_LAYOUT')
 return {center,start,initial,interval,recordSize,records,count:(recordSize-2)/3}
}
export function evaluateRecord(read:ReadWord,s:Segment,et:number):State{
 const index=Math.min(s.records-1,Math.floor((et-s.initial)/s.interval))
 const offset=s.start+index*s.recordSize,mid=read(offset),radius=read(offset+1),x=(et-mid)/radius
 if(!(radius>0&&Math.abs(x)<=1.00000000001))throw new Error('DE440S_RECORD')
 const states=[0,1,2].map(axis=>cheb(read,offset+2+axis*s.count,s.count,x))
 return {position:states.map(a=>a[0]),velocity:states.map(a=>a[1]/radius)}
}
