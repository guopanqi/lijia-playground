import {stage} from './stage.js'
import {kitten} from './kitten.js'
import catURL from './kitten.webp?url'
import deskURL from './window-drink.webp?url'

const key='tea-study.water'
const day=()=>new Date().toDateString()
let memory
function today(){
 let entry=memory
 try{entry=JSON.parse(localStorage.getItem(key))||memory}catch{}
 return entry?.day===day()&&Number.isInteger(entry.count)?Math.max(0,Math.min(8,entry.count)):0
}
const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const stem=new Path2D('M-8 91 C-23 50 17 26 -4 -57 Q-6 -68 1 -75')
const leaf=new Path2D('M0 0 Q13 -25 42 -23 Q26 1 0 0Z')
export function sprig(c,x,y,scale,n){
 c.save();c.translate(x,y);c.scale(scale,scale)
 c.lineWidth=2.5;c.strokeStyle='#95622e';c.stroke(stem)
 c.lineWidth=1;c.strokeStyle='#f5c569';c.stroke(stem)
 for(let i=0;i<8;i++){
  const row=i>>1
  c.save();c.translate([-10,1,4,-4][row],55-38*row-(i%2)*4)
  c.scale(i%2?1:-1,1)
  const fill=clamp(n-i)
  c.lineWidth=2.3;c.strokeStyle=fill===1?'#43592d':'#a26a2f';c.stroke(leaf)
  c.clip(leaf)
  const color=c.createLinearGradient(0,-22,0,0)
  color.addColorStop(0,'#92b94b');color.addColorStop(1,'#376135')
  c.fillStyle=color;c.fillRect(0,-26,44*fill,30)
  c.strokeStyle='#ffe397aa';c.lineWidth=1.3;c.stroke(new Path2D('M0 0 Q21 -15 38 -21'))
  c.restore()
 }
 c.restore()
}

export function drinkScene(begin){
 const button=document.createElement('button')
 button.className='drink'
 button.hidden=true
 button.setAttribute('aria-label','喝水')
 const mark=document.createElement('canvas')
 mark.width=200;mark.height=200;button.append(mark)
 const layer=document.createElement('canvas')
 layer.width=1672;layer.height=941;layer.hidden=true
 layer.style='position:absolute;inset:0;width:100%;height:100%;z-index:2'
 stage.append(button,layer)
 const c=layer.getContext('2d')
 const cat=new Image(),desk=new Image()
 let ready,initial,shown=-1,checkAt=0
 function load(){
  if(!ready){
   cat.src=catURL;desk.src=deskURL
   ready=Promise.all([cat.decode(),desk.decode()]).catch(()=>false)
  }
  return ready
 }
 button.onclick=async()=>{
  button.disabled=true
  const ok=await load()
  button.disabled=false
  if(!ok)ready=null
  if(!ok||button.hidden||!button.isConnected||stage.inert)return
  initial=today()
  if(begin()){
   button.hidden=true
   memory={day:day(),count:Math.min(8,initial+1)}
   try{localStorage.setItem(key,JSON.stringify(memory))}catch{}
  }
 }
 return (shot,t)=>{
  if(shot==='cup'&&!ready)load()
  if(button.hidden)checkAt=0
  button.hidden=shot!=='study'
  if(!button.hidden&&performance.now()>=checkAt){
   checkAt=performance.now()+2000
   if(!ready)load()
   const count=today()
   if(count!==shown){
    const m=mark.getContext('2d')
    m.clearRect(0,0,200,200);sprig(m,100,100,1,count)
    shown=count
    button.setAttribute('aria-label','喝水，今天已喝 '+count+' 杯')
   }
  }
  layer.hidden=shot!=='drink'||t>=6.18
  if(layer.hidden)return true
  c.drawImage(desk,0,0,1672,941)
  sprig(c,768,679,1,Math.min(8,initial+smooth((t-3.18)/2.1)))
  kitten(c,cat,t)
  return false
 }
}
