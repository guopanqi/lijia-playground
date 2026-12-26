import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',args:['--no-proxy-server','--enable-unsafe-swiftshader']})
try{
 for(const mobile of [false,true]){
  const p=await browser.newPage(mobile?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1440,height:810}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  const shot=name=>p.waitForSelector('body[data-shot='+name+']',{state:'attached',timeout:45000})
  const tap=async(x,y)=>{
   const r=await p.locator('main').boundingBox()
   if(mobile)await p.touchscreen.tap(r.x+r.width*(1-y),r.y+r.height*x)
   else await p.mouse.click(r.x+r.width*x,r.y+r.height*y)
  }
  await p.goto(process.argv[2]||'http://localhost:5197/')
  await shot('cabinet')
  await p.evaluate(m=>localStorage.setItem('tea-study.water',JSON.stringify({count:m?7:3,day:new Date().toDateString()})),mobile)
  await tap(.265,.2);await tap(.513,.85)
  await shot('study')
  await tap(.575,.717)
  await shot('drink')
  console.log('drink',mobile)
  await p.waitForTimeout(3050)
  await p.screenshot({path:mobile?'kitten-mobile.png':'kitten-study.png'})
  await shot('study')
  await p.waitForSelector('.drink:visible')
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('tea-study.water')).count),mobile?8:4)
  await p.click('.skin')
  await p.waitForSelector('.skin[aria-label="切换到原画"]')
  assert.equal(await p.locator('.drink').count(),0)
  assert.deepEqual(errors,[])
  console.log('passed',mobile)
  await p.close()
 }
}finally{await browser.close()}
