export type LinkKind='results'|'compare'
export type ShareLink={id:string;kind:LinkKind;name:string|null;posts:boolean;expiresAt:string|null;createdAt:string|null;token:string;path:string}
export const isLinkKind=(x:unknown):x is LinkKind=>x==='results'||x==='compare'
export const linkPath=(kind:LinkKind,token:string)=>(kind==='results'?'/d8/r/':'/d8/g/')+token
/** The id a comparison link from before d8_share_links goes by in the list. */
export const EARLIER='earlier'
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
