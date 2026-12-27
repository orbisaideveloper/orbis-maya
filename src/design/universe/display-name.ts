import type { Locale } from '../../i18n'

// Display only. Never feed a transliterated name back into a Central ID/profile write.
const consonants:Record<string,string>={kh:'ख',gh:'घ',ch:'च',jh:'झ',th:'थ',dh:'ध',ph:'फ',bh:'भ',sh:'श',ng:'ङ',k:'क',g:'ग',c:'क',j:'ज',t:'त',d:'द',n:'न',p:'प',b:'ब',m:'म',y:'य',r:'र',l:'ल',v:'व',w:'व',s:'स',h:'ह',f:'फ़',z:'ज़',q:'क़',x:'क्स'}
const vowels:Record<string,[string,string]>={aa:['आ','ा'],ee:['ई','ी'],ii:['ई','ी'],oo:['ऊ','ू'],uu:['ऊ','ू'],ai:['ऐ','ै'],au:['औ','ौ'],a:['अ',''],i:['इ','ि'],u:['उ','ु'],e:['ए','े'],o:['ओ','ो']}
function vowelForm(unit:string,vowel:[string,string],pending:boolean,index:number,units:string[]){
  if(!pending)return vowel[0]
  const longA=unit==='a'&&(index===units.length-1||units[index-1]==='s')
  return longA?'ा':vowel[1]
}
function latinWord(word:string){
  // Called only for non-empty ASCII words; the tokenizer covers every letter.
  const units=word.toLowerCase().match(/kh|gh|ch|jh|th|dh|ph|bh|sh|ng|aa|ee|ii|oo|uu|ai|au|[a-z]/g)!
  let output='',pending=false
  for(const [index,unit] of units.entries()){
    const vowel=vowels[unit]
    if(vowel){
      output+=vowelForm(unit,vowel,pending,index,units);pending=false
    }else{
      if(pending&&index<units.length-1)output+='्'
      output+=consonants[unit];pending=true
    }
  }
  return output
}
function toBengali(value:string){
  return value.replace(/[\u0900-\u097f]/g,char=>char==='व'?'ব':String.fromCodePoint(char.codePointAt(0)!+128)).replaceAll('য','য়')
}
function toHindi(value:string){
  return value.replaceAll('য়','य').replace(/[\u0980-\u09ff]/g,char=>String.fromCodePoint(char.codePointAt(0)!-128))
}
const roman:Record<string,string>={'अ':'a','आ':'a','इ':'i','ई':'i','उ':'u','ऊ':'u','ए':'e','ऐ':'ai','ओ':'o','औ':'au','ा':'a','ि':'i','ी':'i','ु':'u','ू':'u','े':'e','ै':'ai','ो':'o','ौ':'au','ं':'n','ः':'h','्':''}
const devanagariToLatin=Object.fromEntries(Object.entries(consonants).map(([latin,dev])=>[dev,latin]))
function toLatin(value:string){
  return value.replace(/[\u0900-\u097f]+/g,word=>{
    let result=''
    for(let i=0;i<word.length;i++){
      const char=word[i],consonant=devanagariToLatin[char],next=word[i+1]
      if(consonant){result+=consonant+(next&&!(next in roman)?'a':'')}
      else result+=roman[char]??char
    }
    return result.charAt(0).toUpperCase()+result.slice(1)
  })
}
export function localizeDisplayName(name:string,locale:Locale){
  if(locale==='en')return toLatin(toHindi(name))
  if(locale==='bn'&&!/[A-Za-z]|\p{Script=Devanagari}/u.test(name))return name
  if(locale==='hi'&&!/[A-Za-z]|\p{Script=Bengali}/u.test(name))return name
  const hindi=toHindi(name).replace(/[A-Za-z]+/g,latinWord)
  return locale==='bn'?toBengali(hindi):hindi
}
