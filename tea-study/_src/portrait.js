import {drinkScene} from './drink.js'
import {preview,resume,cream,milk} from './milk.js'
import {deskTray} from "./deskTray.js"
import {insert} from './insert.js'
import {backView} from './back.js'
import {foley} from './film.js'
import * as T from 'three'
export async function createPortrait(scene,room,camera,steam,shelf,switchSkin){
 const drawBack=backView(), paint=preview?null:await insert()
 let stage='cabinet', start, now=0, recipe
 const tray=deskTray(()=>{stage="cabinet";tray(false);shelf.set(true,true)})
 const drink=milk?null:drinkScene(()=>{
  if(stage!=='study'||document.querySelector('button.again')?.getAnimations().length)return false
  start=now;stage='drink';return true
 })
 sit();shelf.set(true)
 function take(slots,restoring=false){
  recipe=slots
  if(preview){stage="study";steam.material.uniforms.brew.value=3;return}

  const selected=slots.filter(Boolean)
  const tone=selected.reduce((v,h)=>v+([2,6,11,15,21].includes(h.id)?1:[1,14,19].includes(h.id)?-1:0)*h.count,0)
  steam.material.uniforms.tone.value=Math.tanh(tone)
  if(restoring){
   stage='study';shelf.set(false);steam.material.uniforms.brew.value=5
   return
  }
  foley()
  start=now
  stage='cup'
  shelf.set(false)
 }
 shelf.onTake(take)
 if(!preview){
  if(resume?.stage==='study')take(resume.slots,true)
  const button=document.createElement('button')
  button.className='skin'
  button.title=cream?'切换到原画':'切换到奶油手绘'
  button.setAttribute('aria-label',button.title)
  button.onclick=()=>{
   if(stage==='cup'||stage==='drink')return
   const next=cream?'original':'cream'
   switchSkin(next,{stage,slots:stage==='study'?recipe:shelf.slots})
  }
  document.querySelector('main').append(button)
 }
 function sit(){

  const size=.61,origin=steam.position.clone()
  steam.material.uniforms.size.value=size
  scene.traverse(o=>{
   if(!o.isMesh)return
   const cup=/^(porcelain|handle|tea|rim|indigo|saucer)/.test(o.name)
   const pen=/^(pen|nib|band)/.test(o.name)
   if(!cup&&!pen&&!/^(pages|spiral|rule)/.test(o.name))return
   // Scale all notebook parts about one point on the desktop.
   const pivot=cup?new T.Vector3(.17,.75,0):new T.Vector3(-.18,.75,.465)
   const factor=cup?size:.62
   o.position.sub(pivot).multiplyScalar(factor).add(pivot)
   o.scale.multiplyScalar(factor)
   if(pen){
    const grip=new T.Vector3(-.119,.77,.55)
    o.position.sub(grip).multiplyScalar(.77).add(grip)
    o.scale.multiplyScalar(.77)
   }
  })
  steam.scale.setScalar(size);steam.position.y=.75+(origin.y-.75)*size
 }
 return t=>{
  now=t
  const elapsed=t-start
  if(stage==='cup'){
   steam.material.uniforms.brew.value=elapsed
   if(paint(elapsed,recipe))stage='study'
  }
  if(drink?.(stage,elapsed)&&stage==='drink')stage='study'
  document.body.dataset.shot=stage
  tray(stage==="study",recipe)
  drawBack(stage==='study',t)
  return stage==='cup'||stage==='drink'?null:camera
 }
}
