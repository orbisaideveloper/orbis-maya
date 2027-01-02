import Icon from './Icon'
type Art = 'dream'|'astro'|'chat'|'saved'|'today'|'settings'|'orb'|'planet'
const images: Record<Art,string> = {dream:'dream',astro:'astro',chat:'maya',saved:'saved',today:'today',settings:'account',orb:'hero',planet:'astro'}
export default function Artwork({name,className=''}:Readonly<{name:Art;className?:string}>) {
  return <span className={`maya-art art-${name} ${className}`} aria-hidden="true">
    <img className="illustration" src={`/art/universe/${images[name]}.webp`} alt="" />
    <span className="plain-icon"><Icon name={name==='orb'||name==='planet'?'saved':name} /></span>
  </span>
}
