// Coordinates are registered to the 1672 x 941 close-up.
const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)}
const body=new Path2D('M-10 469 Q16 314 92 252 Q161 172 254 188 L238 179 L286 186 L278 181 Q346 193 398 216 Q446 232 506 222 L492 214 L546 215 L588 244 Q572 339 565 414 Q559 445 534 461 L529 468 L530 462 L500 489 L506 478 L470 509 Q418 546 369 558 Q215 539 131 589 L32 568 Z')
const head=new Path2D('M531 226 Q577 188 652 166 Q742 110 781 103 Q799 106 793 191 L809 198 Q889 175 949 170 Q969 176 888 281 L905 276 L881 294 L891 290 L875 304 Q880 351 859 405 Q824 442 814 475 Q785 519 705 503 C655 493 612 450 550 447 Q487 407 498 305 Q498 260 531 226')
const tail=new Path2D('M-8 337 Q-18 128 75 41 Q155 -27 199 18 Q221 50 164 76 Q51 137 75 289 L30 371Z')
const ink='#512e1c'
function cel(c,image,path){
 c.save();c.clip(path);c.drawImage(image,0,0,1672,941);c.restore()
}
function shape(c,d,color,line=0){
 const p=new Path2D(d);c.fillStyle=color;c.fill(p)
 if(line){c.lineWidth=line;c.strokeStyle=ink;c.stroke(p)}
}
function shadow(c,x,y,w,h){
 c.save();c.translate(x,y);c.scale(w,h)
 const g=c.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'#1f0f0bea');g.addColorStop(1,'#20111100')
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
// Alternating planted feet. The wrist travels on an arc only during swing.
function leg(c,x,y,far,hind,d,bob){
 const stride=360,offset=(far!==hind)?122:0
 const distance=Math.max(0,d-offset)
 const cycle=Math.floor(distance/stride)
 const phase=distance/stride-cycle
 const swing=ease((phase-.03)/.84)
 const dx=d-stride*(cycle+swing)
 const lift=Math.sin(Math.PI*swing)
 const footX=x+dx,footY=y-65*lift-bob
 const shoulderX=x+(hind?39:24),shoulderY=hind?432:419
 const kneeX=shoulderX+(hind?-66:-43)+dx*.55-lift*34
 const kneeY=footY-160-lift*15
 const light=c.createLinearGradient(-70,0,65,0)
 light.addColorStop(0,'#d17924');light.addColorStop(.51,'#c9681b');light.addColorStop(1,'#a85618')
 const fur=far?'#965221':light,sock=far?'#bb8f66':'#f4cb98'
 shadow(c,footX+17,y-bob-7,124-lift*26,24)
 c.save();c.translate(shoulderX,shoulderY)
 c.rotate(-Math.atan2(kneeX-shoulderX,kneeY-shoulderY))
 const len=Math.hypot(kneeX-shoulderX,kneeY-shoulderY)
 c.scale(1,len/160)
 shape(c,'M-72 -28 C-98 44 -74 137 -54 174 Q-4 226 63 170 Q93 73 75 -32 Q38 -109 -36 -83 Q-64 -69 -72 -28',fur)
 shape(c,'M-75 19 Q-27 10 22 67 Q-40 39 -75 67Z M-70 91 Q-14 82 18 121 Q-35 106 -65 126Z',far?'#673718':'#99501e')
 c.strokeStyle=ink;c.lineWidth=2.4
 c.stroke(new Path2D('M-68 -36 Q-93 27 -60 151 M76 20 Q87 86 62 146'))
 c.restore()
 c.save();c.translate(kneeX,kneeY)
 const wx=footX-kneeX,wy=footY-64-kneeY
 c.rotate(-Math.atan2(wx,wy));c.scale(1,Math.hypot(wx,wy)/100)
 shape(c,'M-60 -14 Q-62 39 -43 106 Q2 132 43 101 Q64 15 59 -17 Q0 -67 -60 -14',fur)
 shape(c,'M-53 38 Q-40 56 -29 51 L-32 44 Q-4 64 43 36 L41 45 L54 32 L43 104 Q0 146 -43 104Z',sock)
 c.strokeStyle=ink;c.lineWidth=2.6;c.stroke(new Path2D('M-60 -9 Q-59 47 -43 102 M59 -7 Q57 38 43 102'))
 c.restore()
 c.save();c.translate(footX,footY)
 shape(c,'M-45 -54 Q-46 -86 -6 -81 L41 -74 Q83 -72 89 -34 Q93 0 56 0 L-5 0 Q-45 -5 -45 -54',sock)
 c.strokeStyle=ink;c.lineWidth=2.8
 c.stroke(new Path2D('M-45 -58 Q-46 -4 -5 0 L56 0 Q93 0 89 -34 Q83 -72 41 -74 M29 -41 Q53 -24 37 0 M57 -48 Q81 -25 64 -2'))
 c.restore()
}

const sips=[3.06,3.49,3.94,4.56,4.98]
export function kitten(c,image,t){
 if(t<.35)return
 const walk=Math.min(1,(t-.35)/2.18)
 const d=1030*(1-walk)**1.21
 const bob=Math.sin(d*Math.PI/83)*8+2*Math.sin(3*t)
 let tongue=0
 c.save()
 c.beginPath();c.ellipse(768,525,154,19,0,0,Math.PI*2);c.clip()
 for(const sip of sips){
  const f=(t-sip)/.73
  tongue=Math.max(tongue,ease((t-sip+.16)/.16)*(1-ease((t-sip-.055)/.19)))
  if(f<0||f>1)continue
  c.lineWidth=2.2;c.strokeStyle='rgba(255,251,201,'+.86*(1-f)+')'
  c.beginPath();c.ellipse(751,526,11+125*f,2+17*f,0,0,Math.PI*2);c.stroke()
 }
 c.restore()
 c.save();c.translate(-d,bob)
 shadow(c,194,729,408,70)
 c.save();c.translate(27,319);c.rotate(.095*Math.sin(3*t));c.translate(-27,-319);cel(c,image,tail);c.restore()
 for(const far of [true,false]){
  leg(c,far?106:56,far?715:760,far,true,d,bob)
  leg(c,far?362:312,far?740:775,far,false,d,bob)
  if(far)cel(c,image,body)
 }
 const raise=1-ease((t-2.19)/.71)+.68*ease((t-5.28)/.68)
 c.translate(540,340);c.rotate(-.37*raise+.025*tongue);c.translate(-540,-340)
 if(tongue>0){
  c.save();c.translate(749,499);c.scale(1,tongue)
  shape(c,'M-17 -6 L-16 20 Q-15 29 -2 26 Q16 28 15 18 L11 -6Z','#ed9682',2)
  shape(c,'M0 4 L-1 25 L2 13Z','#be6750');c.restore()
 }
 cel(c,image,head)
 if(raise>.25){
  c.globalAlpha=ease((raise-.25)/.45)
  shape(c,'M710 400 Q744 412 768 438 Q731 451 710 400Z','#b3a14e',3)
  shape(c,'M732 409 Q757 417 754 440 Q731 440 732 409','#30241a')
  shape(c,'M740 421a4 4 0 1 0 8 0a4 4 0 1 0 -8 0','#fff4cf')
 }
 c.strokeStyle='#ffe4adb5';c.lineWidth=1.45
 c.stroke(new Path2D('M685 457 Q606 436 532 458 M687 466 Q613 462 556 493 M823 453 Q873 432 922 439 M819 464 Q872 457 897 481'))
 c.restore()
}
