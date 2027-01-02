import 'server-only'
import {supabaseAdmin} from '@/lib/supabase-admin'
import {privateResultId} from '@/lib/results/access-policy'
import {claimStorage as auth, STORAGE_VERSION} from './storage'

export async function listRecords() {
  const user = await auth.userId()
  const hashes = await auth.resultHashes()
  const draftHash = await auth.guestHash(auth.draftCookie)
  async function results(guest: boolean) {
    if (guest ? !hashes.length : !user) return []
    const query = supabaseAdmin.from('d8_results').select('session_id,created_at,edition:answers->>__wording')
      .eq('version', STORAGE_VERSION).order('created_at', {ascending:false})
    const {data,error} = await (guest ? query.in('guest_hash', hashes) : query.eq('user_id', user))
    if (error) throw new Error('History unavailable')
    return (data ?? []).map(row=>({id:row.session_id as string,date:row.created_at as string,edition:row.edition ?? null,guest}))
  }
  async function draft(field: 'guest_hash'|'user_id', value: string|null) {
    if (!value) return null
    const {data,error} = await supabaseAdmin.from('d8_progress').select('revision,updated_at,edition:answers->>__wording')
      .eq('version', STORAGE_VERSION).eq(field, value).maybeSingle()
    if (error) throw new Error('Draft unavailable')
    return data ? {revision:data.revision as number,date:data.updated_at as string,edition:data.edition ?? null} : null
  }
  const [account,guest,accountDraft,guestDraft] = await Promise.all([
    results(false),results(true),draft('user_id',user),draft('guest_hash',draftHash)
  ])
  return {signedIn:!!user,records:[...guest,...account],accountDraft,guestDraft}
}

export async function attachGuestResult(id: string, account?: string) {
  if (!privateResultId.test(id)) return false
  const user = await auth.userId()
  const key = auth.resultCookie(id)
  const hash = await auth.guestHash(key)
  if (!user || !hash || (account !== undefined && account !== user)) return false
  const {data,error}=await supabaseAdmin.from('d8_results')
    .update({user_id:user,guest_hash:null}).eq('guest_hash',hash)
    .eq('session_id',id).eq('version',STORAGE_VERSION).select('session_id')
  if (error) throw new Error('Transfer failed')
  if (data?.length!==1) return false
  await auth.expireProof(key)
  return true
}

export async function attachGuestDraft(revision: number, account?: string) {
  if (!Number.isSafeInteger(revision)||revision<1) return false
  const user=await auth.userId()
  const hash=await auth.guestHash(auth.draftCookie)
  if (!user || !hash || (account !== undefined && account !== user)) return false
  // Unique (version,user_id) keeps an existing account draft intact even across concurrent requests.
  const {data,error}=await supabaseAdmin.from('d8_progress')
    .update({user_id:user,guest_hash:null}).eq('guest_hash',hash)
    .eq('revision',revision).eq('version',STORAGE_VERSION).select('revision')
  if(error?.code==='23505')return false
  if(error)throw new Error('Draft transfer failed')
  if(data?.length!==1)return false
  await auth.expireProof(auth.draftCookie)
  return true
}

export async function discardDraft(scope: 'account' | 'guest', revision: number) {
  if (!Number.isSafeInteger(revision) || revision < 1) return false
  const user = await auth.userId()
  const field = scope === 'account' ? 'user_id' : 'guest_hash'
  const owner = scope === 'account' ? user : await auth.guestHash(auth.draftCookie)
  if (!owner) return false

  const { data, error } = await supabaseAdmin.from('d8_progress').delete()
    .eq(field, owner).eq('version', STORAGE_VERSION).eq('revision', revision).select('revision')
  if (error) throw new Error('Draft discard failed')
  return data?.length === 1
}
