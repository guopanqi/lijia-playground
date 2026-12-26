import {cream} from './milk.js'
import {creamJar} from './creamProps.js'
import {stage,width,height} from './stage.js'
import {wood} from './woodTray.js'
import * as T from 'three'
const {smoothstep:s,lerp:L}=T.MathUtils
const mix=(a,b,t)=>L(a,b,s(t,0,1))
export const palettes=['#b95017','#657334','#a5391a','#ecd397','#ffb50f','#837242','#df8069','#efa71e','#ce9f5a','#80445c','#bf8b24','#c23651','#b68558','#e2ad67','#697b32','#c34420','#d4a240','#e1c795','#735279','#77803f','#f3cc7b','#ce3019','#f1a30f','#bd7b28']
const shapes=[
 'M-13 4Q-5 -13 12 -7L9 1Q-3 -3 -9 8Z',
 'M-14 0Q-4 -10 14 0Q1 11 -14 0',
 'M-10 0C-9 -9 11 -6 10 0C8 6 -9 9 -10 0',
 'M-11 4Q-11 -12 0 -7Q14 -12 11 3L-1 10Z',
 'M0 0C-14 -9 -1 -12 0 -2C8 -15 12 -3 2 0C16 5 5 11 0 2C-4 15 -12 6 0 0',
 'M-9 -6L6 -8L10 5L-6 8Z'
].map(d=>new Path2D(d))
const types=[0,1,2,3,4,1,3,4,0,1,3,3,0,4,1,0,1,5,3,1,4,2,4,2]
export function motion(scene,map,opening){
 const layer=document.createElement('canvas')
 layer.style='position:fixed;inset:0;width:100%;height:100%;pointer-events:none'
 stage.append(layer)
 const ctx=layer.getContext('2d'), batches=[]
 const jar=new T.Group(),cap=new T.Group()
 scene.add(jar,cap);cap.visible=false;jar.visible=false
 const label=map.clone()
 label.colorSpace=T.SRGBColorSpace
 label.needsUpdate=true
 function cylinder(parent,r,h,y,color,tex=null){
  const geo=new T.CylinderGeometry(r,r,h,64)
  if(tex){
   const {position,uv}=geo.attributes
   for(let i=0;i<uv.count;i++)uv.setX(i,.5+position.getX(i)/100)
  }
  const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({color,map:tex,roughness:.53,metalness:tex?0:.27}))
  mesh.position.y=y;parent.add(mesh)
 }
 cylinder(jar,46,85,-45,0xffffff,label)
 cylinder(jar,46,3,-88,0xba762e)
 cylinder(jar,43,5,-3,0xeeb45c)
 cylinder(jar,40,2,0,0x402012)
 cylinder(cap,41,21,11,0xe9a33d)
 cylinder(cap,44,3,1,0xffd175)
 cylinder(cap,39,2,22,0xf5c066)
 const light=new T.DirectionalLight(0xffefd9,2.3)
 light.position.set(5,9,6);scene.add(light,new T.AmbientLight(0xfff3e6,1.7))
 const shadow=document.createElement('canvas');shadow.width=256;shadow.height=128
 const g=shadow.getContext('2d');g.scale(2,1)
 const grad=g.createRadialGradient(64,64,2,64,64,62)
 grad.addColorStop(0,'#18090688');grad.addColorStop(1,'#18090600')
 g.fillStyle=grad;g.fillRect(0,0,128,128)
 const shade=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(shadow),depthWrite:false}))
 shade.scale.set(240,95,1);scene.add(shade);shade.visible=false
 function start(j){
  const [x,y]=j.tin
  opening.value.set(x,941-y)
  label.repeat.set(88/1672,80/941)
  label.offset.set((x-44)/1672,(941-y-67)/941)
  cap.visible=jar.visible=shade.visible=!cream
  if(j.back){j.batch=batches.splice(batches.findLastIndex(b=>b.i===j.i),1)[0];return}
  prepare(j)
 }
 function prepare(j){
  const type=types[j.id],amount=type===4?39:22
  const pieces=Array.from({length:amount},(_,k)=>{
   const a=k*2.4+j.count*2,r=Math.sqrt((amount-k)/amount)
   return {x:j.tray[0]+Math.cos(a)*r*(48+Math.min(17,j.count*3)),y:812+Math.sin(a)*r*14-(1-r)*21-Math.min(9,j.count*2),
    angle:a*.43,delay:k/amount*.15,sz:(.73+.26*Math.sin(k*77))*(type===4?.82:1.2)}
  })
  j.batch={i:j.i,id:j.id,type,pieces}
 }
 function pose(j,t){
  const [x,y]=j.tin,tx=j.tray[0]
  const reach=s(t,.035,.342)-s(t,.646,.986)
  const depth=s(t,0,.15)-s(t,.83,1)
  const tilt=s(t,.205,.365)-s(t,.56,.745)
  const lift=s(t,.118,.285)-s(t,.695,.854)
  const angle=(j.back?.24:1.92)*tilt+.04*tilt*Math.sin(51*t)
  const scale=1+.43*depth
  const mouthX=L(x,tx+(j.back?0:20),reach)
  const mouthY=L(y-22,j.back?550:629,reach)-Math.sin(Math.PI*reach)*42
  if(cream){
   creamJar(ctx,map.image,j,mouthX,mouthY,angle,lift,scale)
   return [mouthX-18,mouthY+22]
  }
  jar.position.set(mouthX,941-mouthY,520)
  jar.rotation.set(.18+.24*lift,0,-angle)
  jar.scale.setScalar(scale)
  cap.position.copy(jar.position)
  cap.position.x+=83*lift*scale
  cap.position.y+=52*lift*scale
  cap.scale.setScalar(scale)
  cap.rotation.set(.18+.2*lift,0,-.28*lift)
  shade.visible=true;shade.position.set(mouthX+40*depth,941-mouthY-66,281)
  return [mouthX-22,mouthY+24]
 }
 function draw(b,j,t,source){
  const c=ctx
  for(const p of b.pieces){
   let {x,y,angle,sz,delay}=p
   if(j){
    const u=Math.max(0,Math.min(1,(t-.35-delay)/.265))
    if(j.back){
     if(u===1)continue
     x=mix(x,source[0]+22,u)+Math.sin(u*Math.PI)*26
     y=L(y,source[1]-24,u*u);sz*=1-u*.72;angle+=u*3
    }else{
     if(!u)continue
     x=L(j.tray[0]-8,x,u)
     y=L(679,y,u*u)-Math.sin(Math.PI*u)*5
     angle-=3*(1-u);sz*=.7+.3*u
     const rest=Math.max(0,t-.615-delay)
     y-=Math.abs(Math.sin(rest*42))*9*Math.exp(-rest*22)
    }
   }
   c.save();c.translate(x,y);c.rotate(angle);c.scale(sz,sz)
   c.shadowColor='#48241366';c.shadowOffsetY=1.6;c.shadowBlur=2
   c.fillStyle=palettes[b.id];c.fill(shapes[b.type]);c.shadowColor='transparent'
   c.lineWidth=1;c.strokeStyle='#652e18ac';c.stroke(shapes[b.type])
   c.beginPath();c.moveTo(-6,0);c.quadraticCurveTo(-1,-3,5,-2)
   c.strokeStyle='#fff0a8aa';c.stroke();c.restore()
  }
 }
 function frame(j,t,scale,dx,dy,glow){
  const d=Math.min(devicePixelRatio,2)
  if(layer.width!==Math.round(width*d)||layer.height!==Math.round(height*d)){
   layer.width=Math.round(width*d);layer.height=Math.round(height*d)
  }
  ctx.resetTransform();ctx.clearRect(0,0,layer.width,layer.height)
  ctx.translate(layer.width/2,layer.height/2);ctx.scale(scale*d,scale*d);ctx.translate(-836+dx,-470.5+dy)
  wood(ctx,150,755,1,.96,glow)
  for(const b of batches)draw(b)
  if(!j)return
  draw(j.batch,j,t,pose(j,t))
  if(t===1){
   if(!j.back)batches.push(j.batch)
   opening.value.set(-500,-500);cap.visible=jar.visible=shade.visible=false
  }
 }
 return {layer,start,frame,restore(slots){
  slots.forEach((slot,i)=>{
   if(!slot)return
   for(let count=1;count<=slot.count;count++){
    const j={id:slot.id,i,count,tray:[281+216*i,810]}
    prepare(j);batches.push(j.batch)
   }
  })
 },clear(){batches.length=0}}
}
