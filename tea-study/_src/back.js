import {pencil} from './pencil.js'
import {milk,cream} from './milk.js'
import {stage,width,height} from './stage.js'
// Independent cut-paper layers with pivots at the neck, spine and hair roots.
export function backView(){
 const canvas=document.createElement('canvas')
 canvas.style='position:fixed;inset:0;width:100%;height:100%;pointer-events:none'
 stage.append(canvas)
 const c=canvas.getContext('2d')
 const ink='#443530', hair='#654134'
 const paper=document.createElement('canvas')
 paper.width=paper.height=384
 const g=paper.getContext('2d')
 let seed=573
 function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
 for(let i=0;i<33000;i++){
  const x=rand()*384,y=rand()*384
  g.strokeStyle=rand()>.5?'#fff1c407':'#311e2407'
  g.lineWidth=.5+rand()*2
  g.beginPath();g.moveTo(x,y);g.lineTo(x+rand()*6,y-rand()*10);g.stroke()
 }
 const grain=c.createPattern(paper,'repeat')
 function draw(path,color,stroke=ink,width=2){
  if(milk){
   const colors={'#654134':'#a77960','#50352f':'#93674f','#a3b4a4':'#b6e2cb','#b8c6ae':'#b6e2cb','#788e85':'#91c7b0','#768e82':'#85b9a4','#f4c195':'#ffdfc4','#ffcd99':'#ffe3c9','#9a8057':'#edba97','#776043':'#cc9879','#e6a259':'#c38d68'}
   color=colors[color]||color
   if(cream)color=({'#a77960':'#bd8b77','#93674f':'#b27e6a','#c38d68':'#c99783','#b6e2cb':'#dae5cd','#91c7b0':'#c6d5bc','#85b9a4':'#c2d4b9','#ffe3c9':'#ffebdc','#edba97':'#e8c8a8','#cc9879':'#d7ac8e','#ebbb66':'#fff0af','#e2d8b3':'#fff4dd'})[color]||color
   if(stroke){stroke=cream?'#9f7362':'#805a49';width=3.4}
  }
  const shape=new Path2D(path)
  if(color){c.fillStyle=color;c.fill(shape)}
  if(cream&&stroke)pencil(c,path,width,stroke)
  else if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(shape)}
 }
 function rotate(x,y,a){c.translate(x,y);c.rotate(a);c.translate(-x,-y)}
 return (active,t)=>{
  canvas.hidden=!active
  if(!active)return
  const ratio=Math.min(devicePixelRatio,2)
  const w=Math.round(width*ratio),h=Math.round(height*ratio)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  c.resetTransform();c.clearRect(0,0,w,h)
  const s=Math.min(h/810,w/970)
  c.translate(Math.min(w*.233,s*380),h);c.scale(s,s);c.translate(-300,-810)
  c.lineJoin=c.lineCap='round'
  const breath=Math.sin(t*1.39+.18*Math.sin(t*.76))
  const breeze=(.45+.55*Math.sin(t*.78))*Math.sin(t*2.35)
  c.save()
  rotate(300,794,.009*Math.sin(t*.83))
  c.translate(0,-3*breath)
  // Loose sleeves and a warm reflected light at the window side.
  draw('M106 835 Q114 564 164 489 Q185 455 258 435 L352 431 Q444 458 467 504 Q484 547 510 616 L567 677 Q581 684 599 736 Q554 747 456 720 L442 838Z','#a3b4a4')
  draw('M437 489 Q395 499 396 577 Q384 652 417 709 L448 713 L440 819 H355 Q385 579 437 489','#788e85',null)
  draw('M389 591 Q390 485 439 480 Q469 497 485 561 L511 616 L569 676 Q589 696 596 738 Q536 748 456 720 Q415 717 399 667','#b8c6ae')
  draw('M440 482 Q470 502 484 562 L507 613 L488 600 Q457 525 430 487 M515 633 L565 679 L575 692Z','#f4daa0',null)
  draw('M485 600 Q510 606 516 647 M449 702 Q478 710 499 695 M166 494 Q185 512 181 553',null,'#62776e',1.6)
  c.save();c.translate(0,83)
  draw('M556 594 Q584 567 605 578 L631 591 Q643 596 632 603 L607 599 Q618 607 610 614 L580 621Z','#f4c195')
  draw('M545 593 Q576 593 590 645 L606 626 Q590 584 566 581Z','#768e82')
  c.restore()
  draw('M242 435 L247 372 L351 373 L360 442Z','#d3926d')
  draw('M204 462 Q222 419 242 424 Q309 418 373 439 L394 462 Q292 435 204 462Z','#e2d8b3')
  draw('M221 457 Q281 449 365 463',null,'#7c9082',1.5)
  c.save()
  rotate(300,423,.024*Math.sin(t*.79)+.045*Math.pow(.5+.5*Math.sin(.51*t),6))
  draw('M359 262 Q393 279 394 337 L402 353 Q410 359 398 363 Q397 397 367 406 L327 388Z','#ffcd99')
  draw('M178 349 C150 189 347 149 393 268 Q417 309 399 343 L391 313 Q385 340 363 352 L351 406 Q285 431 199 404Z',hair)
  draw('M194 286 Q219 208 304 217 Q226 249 242 352 L279 415 L199 402Z','#50352f',null)
  for(const [x,y,d] of [[205,318,-1],[359,337,1],[232,343,-1]]){
   c.save();c.translate(x,y);c.scale(d,1);c.rotate(.085*breeze+.035*Math.sin(t*3+x))
   draw('M-24 14 Q12 72 51 65 Q44 80 22 80 L31 90 Q-13 101 -40 63',hair)
   c.restore()
  }
  draw('M235 355 Q249 410 222 413 Q255 426 284 410 L281 422 Q316 419 340 402 L342 415 Q372 407 378 378',hair)
  draw('M286 221 Q381 206 401 313 Q367 239 313 239 L325 232Z M391 366 Q395 392 408 400 L395 398Z','#e6a259',null)
  draw('M217 364 Q164 267 258 228 M373 275 Q388 302 375 319',null,'#956045',2)
  draw('M231 229 Q211 206 229 183 Q259 148 294 179 Q317 197 296 220 Q276 246 231 229Z',hair)
  draw('M245 175 Q286 157 302 197 Q278 176 245 175','#e6a259',null)
  draw('M254 182 Q222 218 267 228 M279 182 Q312 211 273 226',null,'#432e2a',1.7)
  draw('M339 294 L362 284 Q366 284 365 290 L341 302Z','#ebbb66')
  c.restore();c.restore()
  draw('M-60 834 L-41 613 Q-30 555 68 560 Q280 554 330 646 Q358 707 369 832Z','#776043')
  draw('M-48 834 L-31 621 Q-26 568 66 572 Q271 568 318 655 Q339 703 356 838Z','#9a8057','#54412f')
  draw('M-24 595 Q46 531 244 595 Q63 546 -24 595','#e4be77',null)
  if(milk)return
  c.save()
  c.globalCompositeOperation='source-atop'
  const wash=c.createLinearGradient(110,580,450,308)
  wash.addColorStop(0,'#28192855');wash.addColorStop(.62,'#39324d14');wash.addColorStop(1,'#ffd37838')
  c.fillStyle=wash;c.fillRect(-65,100,760,750)
  c.fillStyle=grain;c.fillRect(-65,100,760,750)
  c.translate(5*breeze,2*breath)
  for(const [x,y,r] of [[314,239,22],[337,235,11],[375,268,18],[429,521,32],[402,538,14],[280,658,29],[254,671,14],[320,709,18]]){
   c.save();c.translate(x,y);c.rotate(-.38);c.scale(1,.55)
   const glow=c.createRadialGradient(0,0,0,0,0,r)
   glow.addColorStop(0,'#ffdd885d');glow.addColorStop(.65,'#ffe39440');glow.addColorStop(1,'#fff6bd00')
   c.fillStyle=glow;c.fillRect(-r,-r,2*r,2*r);c.restore()
  }
  c.restore()
 }
}
