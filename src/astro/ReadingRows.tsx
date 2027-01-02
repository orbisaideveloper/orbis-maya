export default function ReadingRows({rows}:Readonly<{rows:readonly (readonly string[])[]}>){
 return <>{rows.map(row=><p className="astro-explanation-row" key={JSON.stringify(row)}><strong>{row[0]}</strong>{row.slice(1).map(value=><span key={value}>{value}</span>)}</p>)}</>
}
