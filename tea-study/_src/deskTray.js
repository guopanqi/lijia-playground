import {cream,preview} from './milk.js'
import {stage} from './stage.js'
import {wood} from './woodTray.js'
import {palettes} from './motion.js'
export function deskTray(restart){
 const button=document.createElement('button')
 button.className='again'
 if(cream)button.style.filter='drop-shadow(1px 3px 1px #ad725738)'
 if(preview){button.disabled=true;button.style.cssText='filter:none;cursor:default;opacity:1'}
 button.setAttribute('aria-label','重新泡茶')
 button.hidden=true
 let lifting=false,started=0,raf
 function highlight(ms){
  if(!button.isConnected||button.hidden||lifting)return
  const u=(ms-started-22000)/2100
  if(u>=0){
   c.clearRect(0,0,770,170)
   c.drawImage(base,0,0);c.save();c.beginPath();c.rect(637,0,133,170);c.clip();wood(c,0,0,.96,1.48,u);c.restore()
  }
  if(u<1)raf=requestAnimationFrame(highlight)
 }
 button.onclick=async()=>{
  if(lifting)return
  lifting=true;cancelAnimationFrame(raf)
  button.style.pointerEvents='none'
  const move=button.animate([
   {transform:'translate(0,0) perspective(55cqw) rotateX(32deg)',easing:'ease-out'},
   {transform:'translate(.4cqw,-1.8cqh) perspective(55cqw) rotateX(28deg)',offset:.28,easing:'cubic-bezier(.44,0,.64,1)'},
   {transform:'translate(10cqw,34cqh) perspective(55cqw) rotateX(22deg)'}
  ],{duration:720,fill:'forwards'})
  await move.finished
  restart()
  move.cancel()
  button.style.pointerEvents=''
  lifting=false
 }
 const art=document.createElement('canvas')
 art.width=722;art.height=170
 button.append(art);stage.append(button)
 const c=art.getContext('2d')
 const base=art.cloneNode()
 return (show,recipe)=>{
  if(button.hidden===!show)return
  button.hidden=!show;cancelAnimationFrame(raf)
  if(!show)return
  c.clearRect(0,0,770,170)
  wood(c,0,0,.96,1.48)
  started=performance.now();raf=requestAnimationFrame(highlight)
  recipe.forEach((v,i)=>{
   if(v)for(let k=0;k<5;k++){
    c.fillStyle=palettes[v.id];c.beginPath()
    c.ellipse(116+195*i+53*Math.sin(k*17+i),80+21*Math.cos(k*4),4+k,2+k*.44,k*1.7,0,6.29);c.fill()
   }
  })
  base.getContext('2d').clearRect(0,0,770,170);base.getContext('2d').drawImage(art,0,0)
 }
}
