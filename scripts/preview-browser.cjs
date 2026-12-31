if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='preview/d8-account-integration'||!process.env.VERCEL_OIDC_TOKEN||Date.now()>Date.parse('2026-12-31T18:06:00Z')){console.log('BROWSER unavailable');process.exit(0)}
process.env.TEST_ORIGIN='https://polyaxis-9m4byhkpc-oliver-curtis.vercel.app'
const {execFileSync}=require('node:child_process')
const temp=require('node:fs').mkdtempSync('/tmp/d8-ci-')
execFileSync('npm',['install','--prefix',temp,'--ignore-scripts','--no-audit','--no-fund','playwright-core@1.56.1','@sparticuz/chromium@141.0.0'],{env:{PATH:process.env.PATH,HOME:temp}})
module.paths.unshift(temp+'/node_modules')
const {chromium}=require('playwright-core'),bin=require('@sparticuz/chromium'),assert=require('node:assert/strict')
const base=process.env.TEST_ORIGIN
const ok=(...x)=>console.log('BROWSER',...x)
let phase=''
const mark=x=>{phase=x;ok(x)}
const delay=n=>new Promise(r=>setTimeout(r,n))
async function start(){
ok("launch");const browser=await chromium.launch({args:bin.args.filter(a=>a!=='--single-process'),executablePath:await bin.executablePath(),env:{PATH:process.env.PATH,HOME:'/tmp',LD_LIBRARY_PATH:process.env.LD_LIBRARY_PATH||''}})
const pages=[],issues=[],users=[]
const admin=process.env.SUPABASE_SERVICE_ROLE_KEY?require('@supabase/supabase-js').createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{autoRefreshToken:false,persistSession:false}}):null
async function page(width){
 const ctx=await browser.newContext({viewport:{width,height:width===390?844:920},isMobile:width===390,hasTouch:width===390,reducedMotion:'reduce',serviceWorkers:'block'})
 if(process.env.VERCEL_OIDC_TOKEN)await ctx.route(base+'/**',r=>r.continue({headers:{...r.request().headers(),'x-vercel-trusted-oidc-idp-token':process.env.VERCEL_OIDC_TOKEN}}))
 const p=await ctx.newPage()
 p.setDefaultTimeout(15000)
 p.on('pageerror',e=>{issues.push(e.name);ok('pageerror',e.name,e.message.slice(0,80).replace(/[a-z0-9_-]{22,}/ig,'...'))})
 p.on('response',r=>{if(r.url().startsWith(base+'/api/d8/') && (r.status()>=400||['DELETE','POST'].includes(r.request().method())))ok('http',r.status(),new URL(r.url()).pathname.split('/')[3],r.request().headers().origin===base)})
 p.on('dialog',d=>d.accept())
 const res=await p.goto(base+'/',{waitUntil:'domcontentloaded'})
 ok('entry',width,res.status(),new URL(p.url()).pathname.split('/')[1])
 if(!p.url().startsWith(base+'/'))throw Error('entry')
 pages.push(p)
 return p
}
const btn=(p,name)=>p.getByRole('button',{name,exact:true}).first()
const click=(p,name)=>btn(p,name).click()
const goto=(p,path)=>p.goto(base+path,{waitUntil:'domcontentloaded'})
const wait=(p,sel)=>p.locator(sel).first().waitFor({state:'visible'})
async function fit(p,label){
 const delta=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
 ok(label,'overflow',delta)
 if(delta>2)issues.push(label+' overflow '+delta)
}
async function api(p,path,method='GET',body,headers={}){
 return p.evaluate(async({path,method,body,headers})=>{let r=await fetch('/api/d8/'+path,{method,referrerPolicy:'strict-origin',mode:'same-origin',headers:{'content-type':'application/json',...headers},body:body?JSON.stringify(body):undefined});return {status:r.status,data:await r.json().catch(()=>null)}},{path,method,body,headers})
}
async function home(p){
 await wait(p,'.d8l');await p.waitForTimeout(1100)
 await fit(p,'landing')
 await p.locator('.y-ask label').first().click()
 await wait(p,'.y-nav [aria-label*="answered"]')
 await p.locator('.d8l a.cta').last().click()
 await wait(p,'.d8s-stem')
 await fit(p,'survey')
}
async function submit(p){
 await wait(p,'.d8s-done')
 await delay(900);if(await p.locator(".d8s-save-saving").count())await wait(p,".d8s-save-saved")
 const promise=p.waitForResponse(r=>r.url().endsWith('/api/d8/submit'),{timeout:60000})
 await click(p,'See my genome')
 const response=await promise
 ok('submit',response.status())
 assert.equal(response.status(),201)
 const id=(await response.json()).sessionId
 await wait(p,'#cmp')
 const r=await api(p,'results/'+id)
 assert.equal(Object.keys(r.data.scores).length,82)
 ok('answers',Object.keys(r.data.answers).length,'scores',Object.keys(r.data.scores).length)
 await fit(p,'result')
 await wait(p,'[aria-label="Genome sharing"] summary')
 return id
}
async function panel(p){
 const summary=p.locator('[aria-label="Genome sharing"] summary')
 if(!await summary.evaluate(s=>s.parentElement.open))await summary.click()
}
async function invite(p){
 await panel(p);await click(p,'Create comparison link')
 const field=p.getByLabel('Comparison link',{exact:true})
 await field.waitFor()
 return field.inputValue()
}
async function sign(p,tag){
 const email='d8-preview-'+crypto.randomUUID()+'-'+tag+'@example.invalid',password=crypto.randomUUID()+crypto.randomUUID()
 const {data,error}=await admin.auth.admin.createUser({email,password,email_confirm:true})
 if(error)throw Error('create fixture')
 users.push(data.user.id)
 await click(p,'Sign In')
 await p.locator('input[type=email]').first().fill(email)
 await p.locator('input[type=password]').first().fill(password)
 await p.locator('form button[type=submit]').first().click()
 await btn(p,'Sign Out').waitFor({timeout:12000})
 await goto(p,'/d8/history')
 await wait(p,'h2')
 assert.equal((await api(p,'account')).data.signedIn,true)
}
try{
 mark('landing and resume')
 const a=await page(390)
 await home(a)
 await a.locator('.d8s-option').first().click()
 if(await btn(a,'Continue').count())await click(a,'Continue')
 await wait(a,'.d8s-save-saved')
 const second=await a.locator('.d8s-stem').innerText()
 await a.reload()
 await wait(a,'.d8s-stem')
 assert.equal(await a.locator('.d8s-stem').innerText(),second)
 await a.locator('.d8s-actions button').first().click()
 await click(a,'Not sure');await delay(300)
 await a.locator('.d8s-meter[aria-valuenow="1"]').waitFor()
 await wait(a,'.d8s-save-saved')
 await a.locator('.d8s-review summary').click()
 await a.locator('.d8s-review li button').first().click()
 await click(a,'Skip');await delay(300)
 await wait(a,'.d8s-save-saved')
 mark('complete survey')
 const stats=await a.evaluate(async()=>{
 const totals={ladders:0,multi:0,stacks:0,screenshots:0,overflow:0}
 const $=s=>document.querySelector(s),sleep=n=>new Promise(r=>setTimeout(r,n))
 for(let i=0;i<710;i++){
 if($('.d8s-done'))return totals
 const q=$('.d8s-stem').innerText,n=$('.d8s-meter').getAttribute('aria-valuenow')
 const steps=document.querySelectorAll('.d8s-rung')
 if(steps.length)totals.ladders++
 if(document.documentElement.scrollWidth>innerWidth+2)totals.overflow++
 if(q.includes('major changes in history')||q.includes('how much of what government does today')){
 if(steps.length!==3||document.querySelectorAll('.d8s-off').length!==1)throw Error('bad rail')
 totals.screenshots++
 }
 const stack=q.includes('regulating business')||q.includes('influence how industries develop')
 const buttons=document.querySelectorAll('.d8s-option')
 if(!buttons.length)throw Error('no choices')
 const multi=[...document.querySelectorAll('.d8s-actions button')].find(b=>b.textContent==='Continue')
 if(multi)totals.multi++
 const index=stack?steps.length-1:i%Math.max(1,steps.length||buttons.length)
 buttons[index].click()
 await sleep(32)
 if(stack){
 if(document.querySelectorAll('.d8s-inc').length!==steps.length-2||steps[0].classList.contains('d8s-inc'))throw Error('stack')
 totals.stacks++
 }
 if(multi)multi.click()
 for(let j=0;j<150&&$('.d8s-meter').getAttribute('aria-valuenow')===n;j++)await sleep(12)
 if($('.d8s-meter').getAttribute('aria-valuenow')===n)throw Error('stuck '+i)
 }
 throw Error('loop')
 })
 ok('path',JSON.stringify(stats))
 mark('results')
 const aid=await submit(a)
 mark('desktop and privacy')
 const b=await page(1440)
 await home(b)
 assert.equal((await api(b,'results/'+aid)).status,404)
 const answers=(await api(a,'results/'+aid)).data.answers
 answers['EC-23/Common/1']='secondary'
 const save=await api(b,'progress','PUT',{version:'08.9',revision:0,answers})
 assert.equal(save.status,200)
 await b.reload();await wait(b,'.d8s-done')
 await b.locator('.d8s-actions button').first().click();await click(b,'Skip')
 await wait(b,'.d8s-done')
 const bid=await submit(b)
 mark('cards')
 for(const size of ['wide','story']){
 const dims=await a.evaluate(async path=>{let r=await fetch(path);if(!r.ok)return r.status;const x=await createImageBitmap(await r.blob());return [x.width,x.height]},'/api/d8/card/'+aid+'/'+size)
 ok(size,JSON.stringify(dims))
 }
 mark('guest sharing')
 const link=await invite(a)
 await b.goto(link)
 await click(b,'Compare with my latest result')
 await wait(b,'#cmp')
 await panel(b)
 const add=async(label,code)=>{
 await b.getByLabel('Friend label').fill(label)
 await b.getByLabel('Invite link or code').fill(code)
 await click(b,'Add friend')
 await b.locator('#cmp option').filter({hasText:label}).first().waitFor({state:'attached'})
 await b.selectOption('#cmp',{label})
 }
 await add('River',link)
 await b.reload()
 await b.locator('#cmp option').filter({hasText:'River'}).first().waitFor({state:'attached'})
 await click(a,'Revoke link')
 await a.getByText(/Link revoked/).waitFor()
 await b.reload();await b.getByText('1 friend is no longer sharing.').waitFor()
 assert.equal(await b.evaluate(async l=>(await fetch(l)).status,link),404)
 mark('guest revocation passed')

 if(admin){
 mark('account transfer')
 await a.setViewportSize({width:1280,height:900})
 await goto(a,'/d8/survey')
 await wait(a,'.d8s-stem')
 await click(a,'Skip')
 await wait(a,'.d8s-save-saved')
 await goto(a,'/d8/history');await wait(a,'h2');await sign(a,'a')
 await click(a,'Save to my account')
 await a.getByText('Saved to your account.').first().waitFor();await delay(500)
 await a.getByText(/Move this browser/).click()
 await a.getByText('Resume survey',{exact:true}).first().waitFor()
 assert.ok((await api(a,'account')).data.accountDraft)
 await goto(b,'/d8/history');await wait(b,'h2');await sign(b,'b')
 assert.equal((await api(b,'results/'+aid)).status,404)
 assert.equal((await api(b,'account','DELETE',{type:'result',id:aid},{'x-d8-action':'delete'})).status,404)
 await click(b,'Save to my account')
 await b.getByText('Saved to your account.').first().waitFor();await delay(500)
 await goto(a,'/d8/results/'+aid);await wait(a,'#cmp')
 await goto(b,'/d8/results/'+bid);await wait(b,'#cmp')
 mark('account friends')
 const secondLink=await invite(a)
 await panel(b);await add('Oak',secondLink.split('/').pop())
 await b.reload()
 await b.locator('#cmp option').filter({hasText:'Oak'}).first().waitFor({state:'attached'})
 await panel(b);await click(b,'Remove')
 await b.getByText('Friend removed.').waitFor();await delay(800)
 await add('Creek',secondLink)
 await click(a,'Revoke link')
 await a.getByText(/Link revoked/).waitFor()
 await b.reload();await b.getByText('1 friend is no longer sharing.').waitFor()
 mark('account revocation passed')
 }
 for(const p of [a,b]){
 await goto(p,'/d8/history');await click(p,'Delete')
 await p.getByText('No completed genomes yet.').waitFor()
 }
 ok('passed',JSON.stringify(issues))
}catch(e){ok('FAILED',phase,e.name,e.message.split('\n').slice(0,3).join(' ').replace(/[a-z0-9_-]{20,}/ig,'...').slice(0,240))
for(const p of pages)try{ok('state',await p.evaluate(()=>[location.pathname.split('/')[1],document.title.slice(0,50),document.querySelector('.d8s-count')?.textContent,document.querySelector('[role=alert]')?.textContent?.slice(0,80),document.querySelector('h1')?.textContent?.slice(0,50)]))}catch{}
}finally{
 for(const p of pages)try{
 await delay(900)
 const h=(await api(p,'account')).data
 for(const r of h.records)await api(p,'account','DELETE',{type:'result',id:r.id},{'x-d8-action':'delete'})
 const d=(await api(p,'progress')).data
 if(d.revision)await api(p,'progress','DELETE',{version:'08.9',revision:d.revision,answers:{}})
 ok('clean', (await api(p,'account')).data.records.length,(await api(p,'progress')).data.revision)
 }catch{ok('check cleanup')}
 for(const id of users)ok('user removed',!(await admin.auth.admin.deleteUser(id)).error)
 await browser.close()
}}
start().catch(e=>ok('ERROR',e.name,e.message.slice(0,120)))
