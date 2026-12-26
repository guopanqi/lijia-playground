import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1672,height:941}})
p.on('pageerror',console.log);p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
await p.goto('http://localhost:5180/#cabinet')
await p.waitForTimeout(1500)
await p.setViewportSize({width:768,height:432})
await p.waitForTimeout(450)
await p.mouse.click(567,87)
for(let i=0;i<7;i++){
 await p.waitForTimeout(65)
 await p.screenshot({path:'/tmp/m'+i+'.png'})
}
await b.close()
