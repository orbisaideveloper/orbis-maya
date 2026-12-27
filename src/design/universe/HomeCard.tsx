import type { ReactNode } from 'react'
type Props=Readonly<{kind:string;title:string;body:string;path?:string}>
export default function HomeCard({kind,title,body,path}:Props){
  const className=`dashboard-card universe-card universe-card-${kind}`
  const content:ReactNode=<div className="universe-card-copy"><h3>{title}</h3><p>{body}</p></div>
  return path?<a href={`#${path}`} className={className}>{content}<span className="universe-chevron" aria-hidden="true">›</span></a>:<article className={className} data-unavailable="true">{content}</article>
}
