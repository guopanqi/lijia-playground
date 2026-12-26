import {deskTray} from "./deskTray.js"
import {insert} from './insert.js'
import {backView} from './back.js'
import {foley} from './film.js'
import * as T from 'three'
export async function createPortrait(scene,room,camera,steam,shelf){
 const drawBack=backView(), paint=await insert()
 let stage='cabinet', start, now=0, recipe
 const tray=deskTray(()=>{stage="cabinet";tray(false);shelf.set(true,true)})
 sit();shelf.set(true)
 shelf.onTake(slots=>{
  recipe=slots

  const selected=slots.filter(Boolean)
  const tone=selected.reduce((v,h)=>v+([2,6,11,15,21].includes(h.id)?1:[1,14,19].includes(h.id)?-1:0)*h.count,0)
  steam.material.uniforms.tone.value=Math.tanh(tone)
  foley()
  start=now
  stage='cup'
  shelf.set(false)
 })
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
  document.body.dataset.shot=stage
  tray(stage==="study",recipe)
  drawBack(stage==='study',t)
  return stage==='cup'?null:camera
 }
}
