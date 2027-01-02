import {cleanup,fireEvent,render,screen,within,waitFor} from '@testing-library/react'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import ChartReport from '../src/astro/ChartReport'
import {calculateChart} from '../src/astro/calculate'
import {chartRows,chartText,reportCopy} from '../src/astro/chartReport'
import {setLocale} from '../src/i18n'
import {extraCopy} from '../src/astro/extraCopy'
import {snapshotRows} from '../src/astro/reportSnapshot'
const exports=vi.hoisted(()=>({excel:vi.fn(),print:vi.fn(),shareAndroid:vi.fn(),nativeSave:vi.fn(),nativePrint:vi.fn(),android:false}))
vi.mock('../src/android',()=>({get android(){return exports.android},shareAndroid:exports.shareAndroid}))
vi.mock('../src/astro/exportChart',async(importOriginal)=>({...await importOriginal<typeof import('../src/astro/exportChart')>(),downloadWorkbook:exports.excel,printReport:exports.print}))
vi.mock('../src/astro/reportNative',()=>({nativeSave:exports.nativeSave,nativePrint:exports.nativePrint}))
const profile={name:'Owner',birthDate:'1986-05-10',birthTime:'00:05',birthPlace:'Krishnanagar',birthLocation:{label:'Krishnanagar',latitude:23.40576,longitude:88.49073,timezone:'Asia/Kolkata'}}
const chart=calculateChart(profile.birthDate,profile.birthTime,profile.birthLocation)
const write=vi.fn()
beforeEach(()=>{
 setLocale('bn');exports.android=false;Object.defineProperty(navigator,'share',{configurable:true,value:undefined});vi.clearAllMocks();exports.excel.mockReset();exports.print.mockReset();write.mockReset().mockResolvedValue(undefined)
 vi.spyOn(history,'back').mockImplementation(()=>{})
 Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:write}})
 history.replaceState(null,'',location.href)
})
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.unstubAllGlobals();vi.useRealTimers()})
function open(mode='পূর্ণ রিপোর্ট',props:Partial<Parameters<typeof ChartReport>[0]>={}){
 const view=render(<ChartReport chart={chart} profile={profile} {...props}/>);fireEvent.click(screen.getByRole('button',{name:mode}));return view
}
it.each(['পূর্ণ রিপোর্ট','গ্রহের বিবরণ','১২ ঘরের বিবরণ','অ্যাপ সম্পর্কে ও গণনার পদ্ধতি'])('opens and copies the selected report: %s',async(mode)=>{
 open(mode);const dialog=screen.getByRole('dialog',{name:mode});const field=within(dialog).getByLabelText('রিপোর্টের সম্পূর্ণ লেখা')
 fireEvent.click(within(dialog).getByRole('button',{name:'রিপোর্ট কপি',exact:true}))
 expect(await within(dialog).findByRole('status')).toHaveTextContent('রিপোর্ট কপি হয়েছে')
 expect(write).toHaveBeenCalledWith((field as HTMLTextAreaElement).value)
 fireEvent.focus(field);expect((field as HTMLTextAreaElement).selectionStart).toBe(0)
 expect((field as HTMLTextAreaElement).selectionEnd).toBe((field as HTMLTextAreaElement).value.length)
})
it.each([0,1,2,3,4,5,6] as const)('exports the selected section %s, not the natal full report',async(index)=>{
 const mode=extraCopy.bn.sections[index];open(mode)
 if(index===5)await screen.findByText(text=>text.startsWith(extraCopy.bn.transitTime),{}, {timeout:15000})
 const content=screen.getByRole('dialog').querySelector('article > div')! as HTMLElement
 const expected=[[reportCopy.bn.name,profile.name],[reportCopy.bn.date,profile.birthDate],[reportCopy.bn.time,profile.birthTime],[reportCopy.bn.place,profile.birthPlace],...snapshotRows(content)]
 fireEvent.click(screen.getByRole('button',{name:'পূর্ণ রিপোর্ট কপি'}));await screen.findByText('রিপোর্ট কপি হয়েছে।')
 expect(write).toHaveBeenCalledWith(chartText(expected))
 expect(write.mock.calls[0][0]).not.toBe(chartText(chartRows(chart,profile,'bn')))
 fireEvent.click(screen.getByRole('button',{name:'Excel ডাউনলোড'}));expect(exports.excel.mock.calls[0][0]).toEqual(expected)
 fireEvent.click(screen.getByRole('button',{name:'PDF সেভ',exact:true}));expect(exports.print).toHaveBeenCalledWith(expected,'bn',mode)
 expect(screen.getByRole('status')).toHaveTextContent('Save as PDF')
})
it('shows recovery text when clipboard or export fails',async()=>{
 write.mockRejectedValue(new Error('CLIPBOARD'));open()
 fireEvent.click(screen.getByRole('button',{name:'রিপোর্ট কপি',exact:true}));expect(await screen.findByRole('status')).toHaveTextContent('কপি করা যায়নি')
 exports.excel.mockImplementation(()=>{throw new Error('EXCEL')});fireEvent.click(screen.getByRole('button',{name:'Excel ডাউনলোড'}));expect(screen.getByRole('status')).toHaveTextContent('এক্সপোর্ট করা যায়নি')
 exports.print.mockImplementation(()=>{throw new Error('PRINT')});fireEvent.click(screen.getByRole('button',{name:'PDF সেভ / প্রিন্ট',exact:true}));expect(screen.getByRole('status')).toHaveTextContent('এক্সপোর্ট করা যায়নি')
})
it.each([3,5])('shows only selected-house facts and toggles feedback: house %s',(house)=>{
 const close=vi.fn();render(<ChartReport chart={chart} profile={profile} house={house} onHouseClose={close}/>)
 expect(screen.getByRole('dialog',{name:`ঘর ${house}`})).toBeInTheDocument()
 const bodyRows=screen.getByRole('table').querySelectorAll('tbody tr');expect(bodyRows).toHaveLength(chart.planets.filter(p=>p.house===house).length)
 const like=screen.getByRole('button',{name:'পছন্দ'}),dislike=screen.getByRole('button',{name:'অপছন্দ'})
 fireEvent.click(like);fireEvent.click(like);expect(like).toHaveAttribute('aria-pressed','false')
 fireEvent.click(dislike);expect(dislike).toHaveAttribute('aria-pressed','true');fireEvent.click(dislike);expect(dislike).toHaveAttribute('aria-pressed','false')
 fireEvent.click(screen.getByRole('button',{name:'ফিরুন'}));expect(close).toHaveBeenCalledOnce()
})
it.each(['en','hi'] as const)('localizes the report dialog in %s',(locale)=>{
 setLocale(locale);open(locale==='en'?'Full report':'पूर्ण रिपोर्ट');expect(screen.getByRole('button',{name:reportCopy[locale].copy,exact:true})).toBeInTheDocument()
})
it('does not expose birth JSON import/export or a hidden file input',()=>{
 open();expect(screen.queryByRole('button',{name:/JSON|import/i})).toBeNull()
 expect(document.querySelector('input[type=file]')).toBeNull()
})
it('saves plain report text and releases its object URL',()=>{
 vi.useFakeTimers();const create=vi.fn().mockReturnValue('blob:report'),revoke=vi.fn();vi.stubGlobal('URL',Object.assign(class extends URL {},{createObjectURL:create,revokeObjectURL:revoke}))
 const click=vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(()=>{});open();fireEvent.click(screen.getByRole('button',{name:'রিপোর্ট সেভ'}))
 expect(create).toHaveBeenCalledWith(expect.any(Blob));expect(create.mock.calls[0][0].type).toContain('text/plain');expect(click).toHaveBeenCalledOnce();expect(document.querySelector('a[download]')).toBeNull()
 vi.advanceTimersByTime(1000);expect(revoke).toHaveBeenCalledWith('blob:report')
 create.mockImplementation(()=>{throw new Error('SAVE')});fireEvent.click(screen.getByRole('button',{name:'রিপোর্ট সেভ'}));expect(screen.getByRole('status')).toHaveTextContent('এক্সপোর্ট করা যায়নি')
})
it('offers a separate print icon',()=>{
 open();fireEvent.click(screen.getByRole('button',{name:'প্রিন্ট',exact:true}));expect(exports.print).toHaveBeenCalledWith(chartRows(chart,profile,'bn'),'bn','পূর্ণ রিপোর্ট')
})
it('shares the complete report with the device share sheet, browser share, or clipboard fallback',async()=>{
 const rows=chartText(chartRows(chart,profile,'bn')),share=vi.fn().mockResolvedValue(undefined)
 Object.defineProperty(navigator,'share',{configurable:true,value:share});open()
 const button=screen.getByRole('button',{name:'রিপোর্ট শেয়ার'});fireEvent.click(button);expect(share).toHaveBeenCalledWith({title:'Astro Kundli',text:rows})
 exports.android=true;fireEvent.click(button);expect(exports.shareAndroid).toHaveBeenCalledWith(rows)
 exports.android=false;Object.defineProperty(navigator,'share',{configurable:true,value:undefined});fireEvent.click(button);expect(await screen.findByRole('status')).toHaveTextContent('রিপোর্ট কপি হয়েছে')
 Object.defineProperty(navigator,'share',{configurable:true,value:vi.fn().mockRejectedValue(new Error('SHARE'))});fireEvent.click(button);expect(await screen.findByText('এক্সপোর্ট করা যায়নি। আবার চেষ্টা করুন।')).toBeInTheDocument()
})

it('keeps the copy confirmation visible after closing the report',async()=>{
 open();fireEvent.click(screen.getByRole('button',{name:'পূর্ণ রিপোর্ট কপি'}));await screen.findByText('রিপোর্ট কপি হয়েছে।')
 fireEvent.click(screen.getByRole('button',{name:'ফিরুন'}));expect(screen.queryByRole('dialog')).toBeNull()
 expect(screen.getByRole('status')).toHaveTextContent('রিপোর্ট কপি হয়েছে')
})

it('uses the Android document picker and print service for a selected report',async()=>{
 exports.android=true
 exports.nativeSave.mockResolvedValue(true);exports.nativePrint.mockResolvedValue(undefined)
 open('গ্রহের বিবরণ')
 fireEvent.click(screen.getByRole('button',{name:'রিপোর্ট সেভ'}))
 expect(exports.nativeSave).toHaveBeenCalledWith(expect.anything(),'Astro-Kundli-planets.txt','text/plain')
 await screen.findByText('রিপোর্ট সেভ হয়েছে।')
 fireEvent.click(screen.getByRole('button',{name:'Excel ডাউনলোড'}))
 expect(exports.nativeSave).toHaveBeenLastCalledWith(expect.anything(),'Astro-Kundli-planets.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
 fireEvent.click(screen.getByRole('button',{name:'PDF সেভ',exact:true}))
 expect(exports.nativePrint).toHaveBeenCalledWith(expect.stringContaining('গ্রহের বিবরণ'),'Astro-Kundli-planets')
 await screen.findByText(/Save as PDF/)
 expect(exports.excel).not.toHaveBeenCalled();expect(exports.print).not.toHaveBeenCalled()
})
it('includes only actual rendered report rows, with no feedback or form fields',()=>{
 const node=document.createElement('div')
 node.innerHTML='<h3>Report</h3><p class="astro-explanation-row"><strong>Title</strong><span>Value</span></p><p>Transit: <strong>Saturn</strong><br/>Interpretation</p><table><tr><th>Planet</th><td>Mars</td></tr></table><details><summary>Detail</summary><p>Explanation</p></details><button data-report-value><strong>Venus</strong><small>2027</small></button><input value="secret"><button>Feedback</button><section data-report-exclude><p>Hidden</p></section><p> </p>'
 expect(snapshotRows(node)).toEqual([['Report'],['Title','Value'],['Transit: Saturn\nInterpretation'],['Planet','Mars'],['Detail'],['Explanation'],['Venus','2027']])
})

it('does not export stale or missing transit data, and refreshes the text fallback',async()=>{
 open(extraCopy.bn.sections[5])
 fireEvent.click(screen.getByRole('button',{name:'Excel ডাউনলোড'}))
 expect(exports.excel).not.toHaveBeenCalled()
 expect(screen.getByText('এক্সপোর্ট করা যায়নি। আবার চেষ্টা করুন।')).toBeInTheDocument()
 const fallback=screen.getByLabelText('রিপোর্টের সম্পূর্ণ লেখা').closest('details')!
 fallback.open=true;fireEvent(fallback,new Event('toggle'))
 expect(screen.getByLabelText('রিপোর্টের সম্পূর্ণ লেখা')).toHaveValue('')
 await screen.findByText(text=>text.startsWith(extraCopy.bn.transitTime),{}, {timeout:15000})
 fallback.open=false;fireEvent(fallback,new Event('toggle'));fallback.open=true;fireEvent(fallback,new Event('toggle'))
 await waitFor(()=>expect((screen.getByLabelText('রিপোর্টের সম্পূর্ণ লেখা') as HTMLTextAreaElement).value).toContain(extraCopy.bn.transitTime))
})
it('includes a calculated and expanded birth calendar in a full report',async()=>{
 open();const birth=screen.getByText('জন্মপঞ্চাঙ্গ')
 fireEvent.click(birth);fireEvent(birth.parentElement!,new Event('toggle'))
 await screen.findByText('করণ',{}, {timeout:15000})
 fireEvent.click(screen.getByRole('button',{name:'পূর্ণ রিপোর্ট কপি'}))
 await screen.findByText('রিপোর্ট কপি হয়েছে।')
 expect(write.mock.calls[0][0]).toContain('জন্মপঞ্চাঙ্গ')
})
it('does not announce success when the native picker is cancelled',async()=>{
 exports.android=true;exports.nativeSave.mockResolvedValue(false)
 open()
 fireEvent.click(screen.getByRole('button',{name:'Excel ডাউনলোড'}))
 fireEvent.click(screen.getByRole('button',{name:'রিপোর্ট সেভ'}))
 await Promise.resolve()
 expect(screen.queryByText('রিপোর্ট সেভ হয়েছে।')).toBeNull()
})
