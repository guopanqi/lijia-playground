import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
for(const touch of [true,false]){
 const p=await b.newPage({hasTouch:touch,isMobile:touch,deviceScaleFactor:touch?2:1,viewport:touch?{width:390,height:844}:{width:574,height:810}})
 const errors=[]
 p.on('pageerror',e=>console.error(e.message) || errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 await p.goto(process.argv[2]||'http://127.0.0.1:5192/tea-study/')
 const wait=name=>p.waitForSelector('body[data-shot='+name+']',{state:"attached",timeout:20000})
 await wait('cabinet')
 const tap=async(x,y)=>{
  const r=await p.locator('main').boundingBox()
  const a=r.x+r.width*(touch?1-y:x),c=r.y+r.height*(touch?x:y)
  if(touch)await p.touchscreen.tap(a,c);else await p.mouse.click(a,c)
 }
 console.log(await p.locator('main').boundingBox());await tap(.265,.20);await p.waitForTimeout(1350);await tap(.512,.85)
 await p.screenshot({path:'/tmp/tap.png',scale:'css'});await wait('cup');await wait('study')
 for(const [width,height] of (touch?[[390,844],[844,390],[360,800],[1024,768],[768,1024]]:[[574,810],[1440,900],[1920,1080],[2560,1080]])){
  await p.setViewportSize({width,height});await p.waitForTimeout(320)
  const r=await p.locator('main').boundingBox()
  assert(Math.abs((touch&&height>width?r.height/r.width:r.width/r.height)-16/9)<.01)
  assert(r.x>=-1&&r.y>=-1)
  assert(await p.evaluate(()=>[...document.querySelectorAll('main>canvas:not([hidden])')].every(x=>Math.abs(x.width/x.height-16/9)<.02)))
  await p.screenshot({path:'/tmp/tea'+width+'.png',scale:'css'})
  console.log(width,height,'ok')
 }
 const tray=p.getByRole('button',{name:'重新泡茶'})
 if(touch)await tray.tap();else await tray.click()
 await wait('cabinet');assert.deepEqual(errors,[])
 await p.close()
}
}finally{await b.close()}
