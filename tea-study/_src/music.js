import track from './tea-light.mp3?url'
import {stage} from './stage.js'

const music=document.createElement('audio')
music.loop=true
music.preload='none'
const toggle=document.createElement('button')
toggle.className='music'
toggle.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M13 23V9l12-3v14M13 13l12-3"/><ellipse cx="9" cy="23" rx="4" ry="3"/><ellipse cx="21" cy="20" rx="4" ry="3"/><path class="slash" d="M5 5l22 22"/></svg>'
stage.append(music,toggle)
let enabled=true
try{enabled=localStorage.getItem('tea-study.music')!=='off'}catch{}
function reflect(){
 toggle.setAttribute('aria-pressed',String(enabled))
 toggle.title=enabled?'关闭音乐':'开启音乐'
 toggle.setAttribute('aria-label',toggle.title)
}
function play(){
 if(!enabled||!music.paused||document.hidden)return
 if(!music.src)music.src=track
 music.play().catch(e=>{
  if(e.name!=='AbortError'){enabled=false;reflect()}
 })
}
toggle.onclick=()=>{
 enabled=!enabled
 if(enabled)play()
 else music.pause()
 try{localStorage.setItem('tea-study.music',enabled?'on':'off')}catch{}
 reflect()
}
stage.addEventListener('click',e=>{
 if(!toggle.contains(e.target))play()
},true)
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)music.pause()
 else if(music.src)play()
})
reflect()
