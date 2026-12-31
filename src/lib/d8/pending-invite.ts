import {tokenPattern} from './genome'

export const pendingInviteKey='d8.compare.token'
export const pendingInviteLifetime=7*24*60*60*1000
type Invite={token:string;expiresAt:number}
type StorageAccess=Pick<Storage,'getItem'|'setItem'|'removeItem'>

export function savePendingInvite(storage:StorageAccess,token:string,now=Date.now()){
  if(!tokenPattern.test(token))throw Error('Invalid comparison invite')
  storage.setItem(pendingInviteKey,JSON.stringify({token,expiresAt:now+pendingInviteLifetime}))
}

export function readPendingInvite(storage:StorageAccess,now=Date.now()):Invite|null{
  const raw=storage.getItem(pendingInviteKey)
  if(!raw)return null
  let invite
  try{invite=JSON.parse(raw)}catch{}
  if(typeof invite?.token==='string'&&tokenPattern.test(invite.token)&&Number.isSafeInteger(invite.expiresAt)&&
    invite.expiresAt>now&&invite.expiresAt<=now+pendingInviteLifetime)return invite
  storage.removeItem(pendingInviteKey)
  return null
}

export function clearPendingInvite(storage:StorageAccess,token:string){
  if(readPendingInvite(storage)?.token===token)storage.removeItem(pendingInviteKey)
}
