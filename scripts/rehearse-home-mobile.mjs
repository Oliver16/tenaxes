import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const {chromium}=createRequire(resolve(process.env.PLAYWRIGHT_ROOT??'.','package.json'))('playwright-core')
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  for(const width of [320,390,768,1440]){
    const mobile=width<850
    const page=await browser.newPage({viewport:{width,height:844},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(process.env.POLYAXIS_TEST_URL??'http://127.0.0.1:3131')
    const hero=page.locator('.live-field')
    await hero.waitFor()
    const mainNav=page.getByRole('navigation',{name:'Main navigation'})
    const menu=page.getByRole('button',{name:'Open menu'})
    assert.equal(await menu.isVisible(),mobile)
    if(mobile){
      assert.equal(await mainNav.isVisible(),false)
      assert.ok((await menu.boundingBox()).height>=44)
      await menu.click()
      assert.equal(await mainNav.isVisible(),true)
      for(const name of ['Sample profile','Methodology']){
        const link=mainNav.getByRole('link',{name})
        assert.ok((await link.boundingBox()).height>=44)
      }
      const signUp=page.locator('#site-account').getByRole('button',{name:'Sign Up',exact:true})
      if(await signUp.isVisible()){
        await signUp.click()
        await page.getByRole('heading',{name:'Create Account',exact:true}).waitFor()
        await page.getByRole('button',{name:'Close',exact:true}).click()
        await menu.click()
        await page.locator('#site-account').getByRole('button',{name:'Sign In',exact:true}).click()
        await page.getByRole('heading',{name:'Sign In',exact:true}).waitFor()
        await page.getByRole('button',{name:'Close',exact:true}).click()
        await menu.click()
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
      await page.getByRole('button',{name:'Close menu'}).click()
      assert.equal(await mainNav.isVisible(),false)
    }else{
      assert.equal(await mainNav.isVisible(),true)
    }
    assert.ok((await hero.boundingBox()).width>=width*.94)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    const pause=page.locator('.live-controls button')
    await pause.click()
    const picker=page.locator('#live-dimension')
    assert.equal(await picker.isVisible(),mobile)
    if(mobile){
      for(const target of [pause,picker,page.locator('.site-begin'),page.locator('.trial .grid-cols-5 button').first()]){
        assert.ok((await target.boundingBox()).height>=44)
      }
      await picker.selectOption({index:5})
      const slider=page.locator('.live-touch-controls input')
      await slider.fill('70')
      assert.equal(await hero.getByRole('slider').nth(5).getAttribute('aria-valuenow'),'70')
      const inspect=page.getByRole('combobox',{name:'Inspect a dimension'})
      await inspect.selectOption({index:7})
      assert.equal(await page.locator('.ex-detail .wave button').nth(7).getAttribute('aria-pressed'),'true')
      const compare=page.getByRole('combobox',{name:'Compare profile'})
      await compare.selectOption('answers')
      await inspect.selectOption({index:3})
      assert.equal(await page.locator('.ex-detail .wave button').nth(3).getAttribute('aria-pressed'),'true')
    }
    const trial=page.locator('.trial')
    for(let i=0;i<6;i++){
      await trial.locator('.grid-cols-5 button').nth(i%2?1:3).click()
      await trial.getByRole('button',{name:i===5?/See my waveform/:i%2?/Next scenario/:/Change the stakes/}).click()
    }
    await trial.getByRole('heading',{name:/Your rating shifted in 3/}).waitFor()
    await trial.getByRole('button',{name:'Start over'}).click()
    assert.equal(await trial.getByText('0 / 6',{exact:true}).isVisible(),true)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    assert.deepEqual(errors,[])
    if(width===390){
      await menu.click()
      await mainNav.getByRole('link',{name:'Sample profile'}).click()
      await page.waitForURL('**/results/sample')
      const resultNav=page.getByRole('navigation',{name:'Result sections'})
      await resultNav.waitFor()
      assert.equal(await mainNav.isVisible(),false)
      for(const link of await resultNav.getByRole('link').all())assert.ok((await link.boundingBox()).height>=44)
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
    }
    console.log(`${width}px: homepage layout, profile controls and six-question trial passed`)
    await page.close()
  }
}finally{await browser.close()}
