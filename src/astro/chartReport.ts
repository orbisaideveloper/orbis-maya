import {extraCopy,nakshatraName} from './extraCopy'
import {getNakshatra,vimshottariTimeline} from './periods'
import {navamshaSign,fullSignAspects} from './calculatedRelations'
import type { BirthChart } from './calculate'
import type { Profile } from '../profile/store'
export type ReportLocale='bn'|'en'|'hi'
export const signNames={bn:['মেষ','বৃষ','মিথুন','কর্কট','সিংহ','কন্যা','তুলা','বৃশ্চিক','ধনু','মকর','কুম্ভ','মীন'],en:['Aries','Taurus','Gemini','Cancer','Leo','Virgo','Libra','Scorpio','Sagittarius','Capricorn','Aquarius','Pisces'],hi:['मेष','वृषभ','मिथुन','कर्क','सिंह','कन्या','तुला','वृश्चिक','धनु','मकर','कुंभ','मीन']}
const names:Record<string,Record<ReportLocale,string>>={Sun:{bn:'সূর্য',en:'Sun',hi:'सूर्य'},Moon:{bn:'চন্দ্র',en:'Moon',hi:'चंद्र'},Mercury:{bn:'বুধ',en:'Mercury',hi:'बुध'},Venus:{bn:'শুক্র',en:'Venus',hi:'शुक्र'},Mars:{bn:'মঙ্গল',en:'Mars',hi:'मंगल'},Jupiter:{bn:'বৃহস্পতি',en:'Jupiter',hi:'गुरु'},Saturn:{bn:'শনি',en:'Saturn',hi:'शनि'},Rahu:{bn:'রাহু',en:'Rahu',hi:'राहु'},Ketu:{bn:'কেতু',en:'Ketu',hi:'केतु'}}
export function planetName(id:string,locale:ReportLocale){return names[id]?.[locale]||id}
export const reportCopy={bn:{title:'পূর্ণ জন্মছকের রিপোর্ট',name:'নাম',date:'জন্মতারিখ',time:'জন্মসময়',place:'জন্মস্থান',asc:'লগ্ন',moon:'চন্দ্ররাশি',planet:'গ্রহ',sign:'রাশি',degree:'রাশিতে ডিগ্রি',longitude:'পূর্ণ দ্রাঘিমা',house:'ঘর',motion:'গতি',retro:'বক্রী',direct:'মার্গী',empty:'এই ঘরে গ্রহ নেই',copy:'রিপোর্ট কপি',excel:'Excel ডাউনলোড',pdf:'PDF সেভ / প্রিন্ট',copied:'রিপোর্ট কপি হয়েছে।',failed:'কপি করা যায়নি। নিচের রিপোর্টের লেখা নির্বাচন করে কপি করুন।',exportFailed:'এক্সপোর্ট করা যায়নি। আবার চেষ্টা করুন।',text:'রিপোর্টের সম্পূর্ণ লেখা',note:'এটি গণনার রিপোর্ট। Lahiri J2000 ভিত্তিক অয়নাংশ, whole-sign ঘর এবং mean রাহু-কেতু ব্যবহৃত। স্বাধীন তুলনা নির্ধারিত সীমায় যাচাই হয়েছে; এটি সর্বজনীন নির্ভুলতার নিশ্চয়তা নয়। AI-এর কথোপকথন থেকে এই গণনার রিপোর্টটি আলাদা।',legend:'ছকে বড় সংখ্যা ঘরের নম্বর; ছোট সংখ্যা রাশির নম্বর। গ্রহের পূর্ণ নাম ও ডিগ্রি নিচের রিপোর্টে আছে।',pdfHint:'প্রিন্টের অপশনে Save as PDF বেছে নিন।'},en:{title:'Full birth-chart report',name:'Name',date:'Birth date',time:'Birth time',place:'Birthplace',asc:'Ascendant',moon:'Moon sign',planet:'Planet',sign:'Sign',degree:'Degree in sign',longitude:'Full longitude',house:'House',motion:'Motion',retro:'Retrograde',direct:'Direct',empty:'No planets in this house',copy:'Copy report',excel:'Download Excel',pdf:'Save PDF / Print',copied:'Report copied.',failed:'Copy failed. Select and copy the report text below.',exportFailed:'Export failed. Please retry.',text:'Complete report text',note:'Calculated report using a Lahiri J2000 anchored ayanamsa, whole-sign houses and mean lunar nodes. Finite independent comparisons passed within defined limits; this is not universal accuracy certification. This calculation report is separate from AI conversation.',legend:'Large chart numbers are houses; small numbers are zodiac signs. Full planet names and degrees are listed in the report.',pdfHint:'Choose Save as PDF in the print dialog.'},hi:{title:'पूर्ण जन्मकुंडली रिपोर्ट',name:'नाम',date:'जन्मतिथि',time:'जन्मसमय',place:'जन्मस्थान',asc:'लग्न',moon:'चंद्र राशि',planet:'ग्रह',sign:'राशि',degree:'राशि में अंश',longitude:'पूर्ण देशांतर',house:'भाव',motion:'गति',retro:'वक्री',direct:'मार्गी',empty:'इस भाव में ग्रह नहीं है',copy:'रिपोर्ट कॉपी',excel:'Excel डाउनलोड',pdf:'PDF सहेजें / प्रिंट',copied:'रिपोर्ट कॉपी हुई।',failed:'कॉपी नहीं हुई। नीचे का रिपोर्ट टेक्स्ट चुनकर कॉपी करें।',exportFailed:'एक्सपोर्ट विफल। फिर प्रयास करें।',text:'पूर्ण रिपोर्ट टेक्स्ट',note:'Lahiri J2000 आधारित अयनांश, whole-sign भाव और mean चंद्र नोड इस्तेमाल हुए हैं। सीमित स्वतंत्र तुलना निर्धारित सीमा में सत्यापित है; यह सार्वभौमिक शुद्धता का प्रमाण नहीं है। यह गणना रिपोर्ट AI बातचीत से अलग है।',legend:'बड़ी संख्या भाव है; छोटी संख्या राशि है। ग्रहों के पूरे नाम और अंश रिपोर्ट में हैं।',pdfHint:'प्रिंट विकल्प में Save as PDF चुनें।'}}
function additionalNatalRows(chart:BirthChart,locale:ReportLocale):string[][]{
 const c=extraCopy[locale],r=reportCopy[locale]
 const rows:string[][]=[[c.nakshatra],[r.planet,c.nakshatra,c.pada,c.lord,c.navamsa]]
 for(const p of chart.planets){
  const n=getNakshatra(p.longitude)
  rows.push([planetName(p.id,locale),nakshatraName(n.index,locale),String(n.pada),planetName(n.lord,locale),signNames[locale][navamshaSign(p.longitude)]])
 }
 rows.push([],[c.navamsa,r.asc,signNames[locale][navamshaSign(chart.ascendant)]],[c.vargaLimit],[],[c.signAspect],[r.planet,c.from,c.to])
 for(const p of fullSignAspects(chart))rows.push([planetName(p.id,locale),String(p.from),p.to.join(', ')])
 rows.push([c.aspectLimit])
 const moon=chart.planets.find(p=>p.id==='Moon')
 if(moon){
  rows.push([],[c.timeline,'UTC'],[c.maha,c.start,c.end])
  const timeline=vimshottariTimeline(chart.utc,moon.longitude)
  for(const p of timeline)rows.push([planetName(p.lord,locale),new Date(p.startMs).toISOString(),new Date(p.endMs).toISOString()])
  rows.push([c.birthBalance,chart.utc,new Date(timeline[0].endMs).toISOString()],[c.yearMethod])
 }
 rows.push([c.underReview])
 return rows
}
export function chartRows(chart:BirthChart,profile:Profile,locale:ReportLocale):string[][]{
 const c=reportCopy[locale],moon=chart.planets.find(p=>p.id==='Moon')
 const rows=[[c.title],[c.name,profile.name],[c.date,profile.birthDate],[c.time,profile.birthTime],[c.place,profile.birthPlace],['Latitude',String(profile.birthLocation?.latitude??'')],['Longitude',String(profile.birthLocation?.longitude??'')],['Timezone',profile.birthLocation?.timezone??''],['UTC',chart.utc],[c.asc,signNames[locale][Math.floor(chart.ascendant/30)],(chart.ascendant%30).toFixed(4)+'°'],[c.moon,moon?signNames[locale][moon.sign]:''],['Ayanamsa',chart.ayanamsa.toFixed(4)+'°'],[],[c.planet,c.sign,c.degree,c.longitude,c.house,c.motion]]
 for(const p of chart.planets)rows.push([planetName(p.id,locale),signNames[locale][p.sign],p.degree.toFixed(4)+'°',p.longitude.toFixed(4)+'°',String(p.house),p.retrograde?c.retro:c.direct])
 rows.push([],[c.house,c.sign,c.planet])
 for(let h=1;h<=12;h++)rows.push([String(h),signNames[locale][(Math.floor(chart.ascendant/30)+h-1)%12],chart.planets.filter(p=>p.house===h).map(p=>planetName(p.id,locale)).join(', ')||c.empty])
 rows.push([],...additionalNatalRows(chart,locale),[],['Time policy',chart.timePolicy],['Engine',chart.engine],['Method',chart.method],[c.note])
 return rows
}
export function chartText(rows:readonly (readonly string[])[]){return rows.map(row=>row.join(' | ')).join('\n')}
export function escapeXml(value:string){return Array.from(value).filter(char=>{const code=char.codePointAt(0)!;return code>=32||code===9||code===10||code===13}).join('').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;')}
