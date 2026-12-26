import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1440,height:810}})
p.on('pageerror',console.log);p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
const shot=s=>p.waitForSelector('body[data-shot='+s+']',{state:'attached',timeout:60000})
const swap=async s=>{
 const url=p.url(),old=await p.locator('.skin').elementHandle()
 await old.click()
 await old.waitForElementState('hidden')
 await p.waitForSelector('main:not([inert]) .skin')
 if(p.url()!==url)throw Error('skin changed address')
 await shot(s)
}
const snap=async name=>{await p.waitForTimeout(350);await p.screenshot({path:'cream-'+name+'.png'});console.log(name,p.url())}
try{
await p.goto(process.argv[2]||'http://localhost:5191/')
await shot('cabinet')
await p.mouse.click(382,164)
await p.waitForFunction(()=>document.querySelector('audio').currentTime>0)
const before=await p.evaluate(()=>document.querySelector('audio').currentTime)
await swap('cabinet')
if(!await p.evaluate(t=>document.querySelector('audio').currentTime>t,before))throw Error('music stopped')
await snap('cabinet')
await p.mouse.click(740,690)
await shot('cup')
await p.waitForTimeout(1600)
await snap('cup')
await shot('study')
await snap('study')
await swap('study')
await snap('original')
await p.locator('.again').click()
await shot('cabinet')
}finally{await b.close()}
