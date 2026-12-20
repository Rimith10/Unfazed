import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const url='http://127.0.0.1:5274'
assert.equal((await (await fetch(url+'/api/health')).json()).database,'Connected')
const browser=await chromium.launch({channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:360,height:740}})
 await page.route('https://**',r=>r.abort())
 page.setDefaultTimeout(8000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.name))
 for(const [path,selector] of Object.entries({'/':'#faq','/login':'[name=password]','/register':'[name=role]','/verify':'[name=otp]','/dashboard':'text=Log in to continue','/pricing':'text=Starter','/search':'text=Mira Sen','/demo-0':'text=Fictional practice','/missing-practice':'text=No matching profiles'})){
 const response=await page.goto(url+path)
 assert.equal(response.status(),200)
 if(path==='/demo-0')assert((await response.text()).includes('Mira Sen · Unfazed'))
 await page.locator(selector).first().waitFor()
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 console.log('Passed',path)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
