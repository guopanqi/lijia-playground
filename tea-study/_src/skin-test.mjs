import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1440,height:810}})
p.on('pageerror',console.log);p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
const shot=s=>p.waitForSelector('body[data-shot='+s+']',{state:'attached',timeout:60000})
const swap=async s=>{
 await Promise.all([p.waitForEvent('load'),p.click('.skin')])
 await shot(s)
}
const snap=async name=>{await p.waitForTimeout(350);await p.screenshot({path:'cream-'+name+'.png'});console.log(name,p.url())}
try{
await p.goto(process.argv[2]||'http://localhost:5191/')
await shot('cabinet')
await p.mouse.click(382,164)
await swap('cabinet')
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
