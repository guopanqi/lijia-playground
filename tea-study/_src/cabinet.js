import {cream,resume} from './milk.js'
import {stage,width,height,local} from './stage.js'
import {cues} from './cues.js'
import {unlock} from './film.js'
import {motion} from './motion.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
export async function cabinet(renderer){
 const [model,map]=await Promise.all([new GLTFLoader().loadAsync('./cabinet.min.glb'),new T.TextureLoader().loadAsync(cream?'./cream-cabinet.webp':'./cabinet.webp')])
 const scene=model.scene, camera=new T.OrthographicCamera(0,1672,941,0,1,4000)
 camera.position.z=1600
 const opening={value:new T.Vector2(-500,-500)},tins=[],selected={value:-1}
 scene.updateMatrixWorld()
 const tray=new T.Group();scene.add(tray)
 const parts=[]
 scene.traverse(o=>{if(o.isMesh)parts.push(o)})
 const bg=new T.Mesh(new T.PlaneGeometry(1672,941))
 bg.position.set(836,470.5,-10);scene.add(bg);parts.push(bg)
 for(const o of parts){

  if(o.name.startsWith("Tray"))o.visible=false
  const id=o.name.startsWith('Tin')?Number(o.name.slice(3,5)):-2
  if(id>=0)tins.push(o)
  const projected=id>=0||o===bg||/^(Post|Shelf|Doors)/.test(o.name)
  const base=new T.Color('#'+(projected?'ffffff':o.material.name.slice(0,6))).convertLinearToSRGB()
  o.material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{opening,map:{value:map},selected,id:{value:id},base:{value:base},useMap:{value:projected}},
   vertexShader:`varying vec3 n;varying vec2 v;void main(){vec4 p=modelMatrix*vec4(position,1.);v=p.xy/vec2(1672.,941.);n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*viewMatrix*p;}`,
   fragmentShader:`varying vec3 n;varying vec2 v;uniform vec2 opening;uniform sampler2D map;uniform vec3 base;uniform bool useMap;uniform float id,selected;
   void main(){vec3 c=texture2D(map,v).rgb;
   if(${cream?'false':'true'}&&useMap&&v.y<.197)c=texture2D(map,vec2(v.x,.199+.068*(v.y/.197))).rgb;
   vec2 d=v*vec2(1672.,941.)-opening;
   if(useMap&&${cream?'d.x > -58. && d.x < 91.':'abs(d.x)<52.'}&&d.y>-71.&&d.y<48.){
    ${cream?'c=texture2D(map,vec2((opening.x-61.+3.*sin(d.x*.15))/1672.,v.y)).rgb;':`c=texture2D(map,v+vec2(((d.x<0.?-1.:1.)*58.-d.x*.84)/1672.,0.)).rgb*.88;`}
   }
   if(!useMap)c=${cream?'vec3(1.,.845,.705)':'base'}*(.79+.21*max(0.,dot(normalize(n),normalize(vec3(.3,.55,1.)))))+.035*(fract(sin(dot(gl_FragCoord.xy,vec2(12.1,31.8)))*4283.)-.5);
   if(selected==id)c*=1.24;gl_FragColor=vec4(c,1.);}`})
 }

 const ray=new T.Raycaster(),canvas=renderer.domElement
 let enabled=false,hover=-1,job=null
 const slots=[],queue=[]
 const anim=motion(scene,map,opening)
 if(resume?.stage==='cabinet'){
  slots.push(...resume.slots)
  anim.restore(slots)
 }
 const cue=cues(anim.layer)
 function at(e){
  const [px,py]=local(e)
  const x=(px-width/2)/scale+836,y=(py-height/2)/scale+470.5
  if(y>741&&y<877&&x>815&&x<908)return slots.some(Boolean)?28:-1
  if(y>745&&y<862&&x>154&&x<=815){
   const i=Math.floor((x-173)/216)
   return slots[i]&&Math.abs(x-281-i*216)<88&&y>757&&y<839?24+i:slots.some(Boolean)?29:-1
  }
  ray.setFromCamera(new T.Vector2(x/836-1,1-y/470.5),camera)
  return ray.intersectObjects(tins,false)[0]?.object.material.uniforms.id.value??-1
 }
 canvas.addEventListener('pointermove',e=>{
  if(!enabled||arriveAt||exitAt)return
  hover=at(e);canvas.style.cursor=hover>=0?'pointer':''

 })
 canvas.addEventListener('pointerleave',()=>{hover=-1})
 canvas.addEventListener('click',e=>{
  if(!enabled||arriveAt||exitAt)return
  const hit=at(e)
  if(hit<0)return
  if(hit===29)return cue.full()
  cue.reset()
  if(hit===28){unlock();pending=true;return}
  pending=false
  const back=hit>=24,id=back?slots[hit-24].id:hit
  let i=back?hit-24:slots.findIndex(s=>s?.id===id)
  if(i<0)i=[0,1,2].find(k=>!slots[k])
  if(i===undefined){
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)fullAt=performance.now()
   return cue.full()
  }
  const slot=slots[i]??={id,count:0}
  slot.count+=back?-1:1
  if(!slot.count)slots[i]=null
  const tin=[443+159*(id%6),[178,316,452,590][Math.floor(id/6)]],tray=[281+216*i,810]
  queue.push({id,i,back,tin,tray,count:slot.count})

  hover=-1
 })
 let arriveAt=0,exitAt=0,pending=false,advance
 let scale,fullAt=-Infinity
 function render(ms){
  if(!enabled)return false
  scale=Math.min(width/1672,height/941)
  if(!job&&queue.length){
   job=queue.shift();job.start=ms;anim.start(job)
  }
  selected.value=hover>=24&&hover<27?slots[hover-24]?.id??-1:hover
  const t=job?Math.min(1,(ms-job.start)/(queue.length?575:960)):0
  if(pending&&!job&&!queue.length){pending=false;exitAt=ms;canvas.style.cursor=''}
  const u=exitAt?Math.min(1,(ms-exitAt)/690):0
  const leave=T.MathUtils.smoothstep(u,.21,1)
  const arrival=arriveAt?Math.min(1,(ms-arriveAt)/500):1
  const remaining=1-T.MathUtils.smoothstep(arrival,0,.85)
  const still=!exitAt&&!arriveAt&&!job&&!queue.length
  const shake=T.MathUtils.clamp((ms-fullAt)/320,0,1)
  const dx=115*leave+46*remaining+(exitAt?0:11*Math.sin(4*Math.PI*shake)*(1-shake)**1.5)
  const dy=240*leave-28*T.MathUtils.smoothstep(u,0,.3)+214*remaining-5*Math.sin(Math.PI*T.MathUtils.smoothstep(arrival,.63,1))
  if(arrival===1)arriveAt=0
  tray.position.set(dx,-dy,0)
  anim.frame(job,t,scale,dx,dy,still&&slots.some(Boolean)?cue.phase(ms):0)
  cue.draw(ms,slots.some(Boolean),still)
  if(t===1){job=null}
  if(u===1){exitAt=0;advance(slots.slice());slots.length=0;anim.clear()}
  const w=1672*scale,h=941*scale
  renderer.setViewport((width-w)/2,(height-h)/2,w,h)
  renderer.render(scene,camera);renderer.setViewport(0,0,width,height)
  return true
 }
 return {render,slots,onTake(fn){advance=fn},set(on,returning=false){
  arriveAt=returning?performance.now():0
  cue.reset();anim.layer.hidden=!on;enabled=on;hover=-1;canvas.style.cursor=''
 }}
}
