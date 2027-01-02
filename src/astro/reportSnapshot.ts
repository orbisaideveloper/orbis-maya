/** Capture the same rendered, localized calculation that the reader is viewing.
 * Include calculated disclosure bodies and selected period details; never read
 * form inputs, feedback controls, HTML attributes or unrelated page content.
 */
const rowSelector='h2,h3,h4,h5,p,summary,small,tr,button[data-report-value]'
function reportText(element:HTMLElement){
 const clone=element.cloneNode(true) as HTMLElement
 for(const lineBreak of clone.querySelectorAll('br'))lineBreak.replaceWith('\n')
 return clone.textContent!.trim()
}
function rowValues(element:HTMLElement):string[]{
 if(element.tagName==='TR')return Array.from((element as HTMLTableRowElement).cells).map(cell=>cell.textContent!)
 if(element.matches('.astro-explanation-row,button[data-report-value]'))return Array.from(element.children).map(child=>child.textContent!.trim())
 return [reportText(element)]
}
export function snapshotRows(content:HTMLElement):string[][]{
 return Array.from(content.querySelectorAll<HTMLElement>(rowSelector)).flatMap(element=>{
  if(element.parentElement!.closest(rowSelector)||element.closest('[data-report-exclude]'))return []
  const values=rowValues(element)
  return values.some(value=>value.trim())?[values.map(value=>value.trim())]:[]
 })
}
