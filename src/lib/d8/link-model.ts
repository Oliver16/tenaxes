export type LinkKind='results'|'compare'
/** Someone's comparison code has a `code` and no `path`. Every other row is a link. */
export type ShareLink={id:string;kind:LinkKind;code:string|null;name:string|null;posts:boolean;expiresAt:string|null;createdAt:string|null;token:string;path:string}
export const isLinkKind=(x:unknown):x is LinkKind=>x==='results'||x==='compare'
export const linkPath=(kind:LinkKind,token:string)=>(kind==='results'?'/d8/r/':'/d8/g/')+token
/** The id a comparison link from before d8_share_links goes by in the list. */
export const EARLIER='earlier'
// A comparison code is twelve characters, read out as K7QM-4TXR-9WBP. It has no I, L, O or U, so it survives being typed.
export const codeLetters='0123456789ABCDEFGHJKMNPQRSTVWXYZ'
export const codePattern=/^[0-9A-HJKMNP-TV-Z]{12}$/
const plainCode=(text:string)=>text.toUpperCase().replace(/[^0-9A-Z]/g,'').replace(/O/g,'0').replace(/[IL]/g,'1')
export const showCode=(code:string)=>code.match(/.{4}/g)!.join('-')
/** The code in what someone pasted: on its own, however it was spaced or cased, or inside the message it came in. */
export function readCode(text:string):string|null{
  const whole=text.trim()
  if(/^[0-9a-z]{4}[\s-]*[0-9a-z]{4}[\s-]*[0-9a-z]{4}$/i.test(whole)){
    const code=plainCode(whole)
    if(codePattern.test(code))return code
  }
  const within=/(?<![0-9a-z-])[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}(?![0-9a-z-])/i.exec(text)
  const code=within&&plainCode(within[0])
  return code&&codePattern.test(code)?code:null
}
/** How long a link can be set to last. Null is no end date, and is what a new link gets. */
export const lengths=[1,7,30,90,365] as const
export function endAfter(days:unknown,now=Date.now()):string|null|undefined{
  if(days===null)return null
  return (lengths as readonly unknown[]).includes(days)?new Date(now+(days as number)*86400000).toISOString():undefined
}
/** What a visitor sees as the owner's name: trimmed, short and plain, or null for none. Undefined is not usable. */
export function linkName(x:unknown):string|null|undefined{
  if(x===undefined||x===null)return null
  if(typeof x!=='string')return undefined
  const name=x.trim().replace(/\s+/g,' ')
  return !name?null:name.length>48||/[<>\x00-\x1f]/.test(name)?undefined:name
}
export const whose=(name:string|null,thing:string)=>name?name+(/s$/i.test(name)?'’ ':'’s ')+thing:null
