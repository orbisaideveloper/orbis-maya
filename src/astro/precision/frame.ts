// IAU 2006/2000A frame, coefficients and series from Skyfield
// 1.55 (MIT, see SKYFIELD-LICENSE) and ERFA Fukushima-Williams formulas.
// See https://github.com/liberfa/erfa/blob/master/src/pfw06.c.
import data from './nutation-data.json'
type Vec=number[]
type Matrix=number[][]
const asec=Math.PI/(180*3600)
const dot=(a:Vec,b:Vec)=>a.reduce((s,x,i)=>s+x*b[i],0)
const poly=(a:Vec,t:number)=>a.reduceRight((s,x)=>s*t+x,0)
const matmul=(a:Matrix,b:Matrix)=>a.map(row=>b[0].map((_,j)=>row.reduce((s,x,i)=>s+x*b[i][j],0)))
const rx=(t:number)=>[[1,0,0],[0,Math.cos(t),-Math.sin(t)],[0,Math.sin(t),Math.cos(t)]]
const rz=(t:number)=>[[Math.cos(t),-Math.sin(t),0],[Math.sin(t),Math.cos(t),0],[0,0,1]]
export function tdBSeconds(tt:number){
 const t=tt/36525
 return tt*86400+.001657*Math.sin(628.3076*t+6.2401)+.000022*Math.sin(575.3385*t+4.2970)+.000014*Math.sin(1256.6152*t+6.1969)+.000005*Math.sin(606.9777*t+4.0212)+.000005*Math.sin(52.9691*t+.4444)+.000002*Math.sin(21.3299*t+5.5431)+.000010*t*Math.sin(628.3076*t+4.2490)
}
function nutation(t:number){
 const f=data.fundamental[0].map((_,i)=>poly(data.fundamental.map(row=>row[i]),t)%1296000*asec)
 let p=0,e=0
 for(let i=0;i<data.nals_t.length;i++){
  const arg=dot(data.nals_t[i],f),s=Math.sin(arg),c=Math.cos(arg)
  const [a,b,z]=data.lunisolar_longitude_coefficients[i], [d,g,h]=data.lunisolar_obliquity_coefficients[i]
  p+=(a+b*t)*s+z*c;e+=(d+g*t)*c+h*s
 }
 const fa=data.anomaly_constant.map((x,i)=>x+data.anomaly_coefficient[i]*t)
 fa[13]*=t
 for(let i=0;i<data.napl_t.length;i++){
  const arg=dot(data.napl_t[i],fa),s=Math.sin(arg),c=Math.cos(arg)
  const [a,b]=data.nutation_coefficients_longitude[i], [d,g]=data.nutation_coefficients_obliquity[i]
  p+=a*s+b*c;e+=d*s+g*c
 }
 const j=-2.7774e-6*t
 return [p*asec/1e7*(1+0.4697e-6+j),e*asec/1e7*(1+j)]
}
export function frame(tt:number,meanOnly=false){
 const t=tt/36525
 const gamb=poly([-.052928,10.556378,.4932044,-.00031238,-.000002788,.0000000260],t)*asec
 const phib=poly([84381.412819,-46.811016,.0511268,.00053289,-.000000440,-.0000000176],t)*asec
 const psib=poly([-.041775,5038.481484,1.5584175,-.00018522,-.000026452,-.0000000148],t)*asec
 const eps=poly([84381.406,-46.836769,-.0001831,.00200340,-.000000576,-.0000000434],t)*asec
 const [dp,de]=meanOnly?[0,0]:nutation(t)
 const ecliptic=matmul(rz(psib+dp),matmul(rx(-phib),rz(-gamb)))
 return {ecliptic,eq:matmul(rx(eps+de),ecliptic),eps:eps+de,dp}
}
export function rotate(matrix:Matrix,v:Vec){return matrix.map(row=>dot(row,v))}
// IAU 2006 GMST plus IAU equation of equinoxes (full IERS complement table).
export function gast(tt:number,ut1:number){
 const t=tt/36525
 const f=data.fundamental[0].map((_,i)=>poly(data.fundamental.map(row=>row[i]),t)%1296000*asec)
 const planetary=data.anomaly_constant.map((x,i)=>x+data.anomaly_coefficient[i]*t)
 planetary[13]*=t
 const arg=[...f,...planetary.slice(5)]
 let extra=-.87e-6*t*Math.sin(dot(data.ke1,arg))
 for(let i=0;i<data.ke0_t.length;i++){
  const a=dot(data.ke0_t[i],arg)
  extra+=data.se0_t_0[i]*Math.sin(a)+data.se0_t_1[i]*Math.cos(a)
 }
 const era=2*Math.PI*(.7790572732640+.00273781191135448*ut1+(ut1%1))
 const gmst=era+poly([.014506,4612.156534,1.3915817,-.00000044,-.000029956,-.0000000368],t)*asec
 const [dp]=nutation(t)
 const eps=poly([84381.406,-46.836769,-.0001831,.00200340,-.000000576,-.0000000434],t)*asec
 return ((gmst+dp*Math.cos(eps)+extra*asec)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)
}
