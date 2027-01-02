// A few tables in memory that answer the Supabase calls the share routes make, filters included. For tests only.
export function memoryDb(tables,results={}){
  const live=(row,clause)=>clause.split(',').some(part=>{
    const [,k,op,v]=/^(\w+)\.(is|gt)\.(.+)$/.exec(part)
    return op==='is'?(row[k]??null)===null:row[k]>v.replace(/^"|"$/g,'')
  })
  return {from(name){
    const table=tables[name]??=[]
    const tests=[]; let action='read',value,head=false
    const run=()=>{
      if(action==='insert'){
        if(table.some(r=>r.token_hash===value.token_hash||value.for_posts&&r.for_posts&&r.session_id===value.session_id))return {error:{code:'23505'}}
        const row={created_at:new Date().toISOString(),...value};table.push(row);return {data:[row]}
      }
      const rows=table.filter(r=>tests.every(t=>t(r)))
      if(action==='delete')for(const r of rows)table.splice(table.indexOf(r),1)
      if(action==='update')for(const r of rows)Object.assign(r,value)
      return head?{count:rows.length}:{data:rows.map(r=>({...r,d8_results:results[r.session_id]??null}))}
    }
    const one=()=>{const {data,error}=run();return {data:data?.[0]??null,error}}
    const q={
      select(_fields,options){head=!!options?.head;return q},order(){return q},
      eq(k,v){tests.push(r=>r[k]===v);return q},in(k,vs){tests.push(r=>vs.includes(r[k]));return q},
      gt(k,v){tests.push(r=>r[k]>v);return q},lte(k,v){tests.push(r=>(r[k]??null)!==null&&r[k]<=v);return q},
      or(clause){tests.push(r=>live(r,clause));return q},
      delete(){action='delete';return q},update(v){action='update';value=v;return q},insert(v){action='insert';value=v;return q},
      async maybeSingle(){return one()},async single(){return one()},then(resolve){resolve(run())},
    }
    return q
  }}
}
