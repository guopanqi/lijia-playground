import {cream} from './milk.js'
import {stage,width,height} from './stage.js'
import {wood} from "./woodTray.js"
import {palettes} from './motion.js'
export async function insert(){
 const image=new Image()
 image.src=cream?'./cream-cup.webp':'./window-cup.webp'
 await image.decode()
 const layer=document.createElement('canvas')
 layer.style='position:fixed;inset:0;width:100%;height:100%;background:#1e1a13;pointer-events:none'
 layer.hidden=true
 stage.append(layer)
 const c=layer.getContext('2d')
 return (t,slots)=>{
  layer.hidden=t>=4.85
  if(layer.hidden)return true
  const d=Math.min(2,devicePixelRatio),w=Math.round(width*d),h=Math.round(height*d)
  if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h}
  const scale=Math.min(w/1672,h/941)
  c.setTransform(scale,0,0,scale,(w-1672*scale)/2,(h-941*scale)/2)
  c.scale(.935,1)
  c.drawImage(image,0,0,1672,941)
  c.drawImage(image,image.naturalWidth*1640/1672,0,image.naturalWidth*32/1672,image.naturalHeight,1672,0,120,941); wood(c,970,502,1.016,1.56)
  c.save()
  c.beginPath();c.rect(0,0,1672,941);c.clip()
  slots.forEach((v,i)=>{
   if(!v)return
   for(let k=0;k<5;k++){
    const x=1100+195*i+53*Math.sin(k*17+i),y=591+21*Math.cos(k*4)
    c.fillStyle=palettes[v.id];c.strokeStyle='#63301899'
    c.beginPath();c.ellipse(x,y,4+k,2+k*.44,k*1.7,0,6.29);c.fill();c.stroke()
   }
  })
  c.save()
  c.beginPath();c.ellipse(771,481,88,20,0,0,6.29);c.clip()
  for(let k=0;k<8;k++){
   const u=(t-.69-k*.43)/1.13
   if(u<=0||u>=1)continue
   c.beginPath();c.ellipse(778,481,96*u,21*u,0,0,6.29)
   c.lineWidth=1.8;c.strokeStyle='rgba(255,237,171,'+.38*Math.sin(Math.PI*u)+')';c.stroke()
  }
  c.restore()
  // The stream thins before the last ripples settle.
  const ease=(a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
  const flow=ease(.48,.95)*(1-ease(3.22,3.78))
  if(flow>0){
   const end=481*ease(.48,.75),start=481*ease(3.56,3.78)
   const x=y=>778+104*(1-y/481)**1.65+1.7*Math.sin(t*4+y*.024)
   c.lineCap='round'
   for(const [offset,width,color] of [[0,13,'#654b3155'],[0,11,'#ffedb580'],[-3,2,'#fff9d7cf'],[3,1.6,'#fff5d9ad']]){
    c.beginPath()
    for(let y=start;y<=end;y+=2)c.lineTo(x(y)+offset*flow,y)
    c.strokeStyle=color;c.lineWidth=width*flow;c.stroke()
   }
   if(end===481){
    c.fillStyle='#fff2baad';c.beginPath();c.ellipse(x(end),end,10*flow,2.7*flow,0,0,6.29);c.fill()
   }
  }
  c.globalCompositeOperation='screen'
  for(let i=0;i<3;i++){
   const haze=c.createLinearGradient(0,474,0,187)
   haze.addColorStop(0,'#fff9e000');haze.addColorStop(.19,'#fff9e046');haze.addColorStop(1,'#fff9e000')
   c.strokeStyle=haze;c.lineCap='round';c.globalAlpha=Math.min(1,t*.44)
   c.beginPath()
   for(let y=0;y<268;y+=3){
    const x=751+14*i+y*(.12+.15*Math.sin(y*.032-t*2+i*.36))
    c.lineTo(x,475-y)
   }
   c.lineWidth=4+i*2;c.shadowBlur=10;c.shadowColor='#ffefb9';c.stroke()
  }
  c.shadowBlur=0
  for(let i=0;i<28;i++){
   const x=840+746*Math.sin(i*37)+9*Math.sin(t+i),y=505+311*Math.sin(i*23)-t*9
   c.globalAlpha=.23+.2*Math.sin(i+t*1.6);c.fillStyle='#fff4c4'
   c.beginPath();c.arc(x,y,1+i%3*.54,0,6.29);c.fill()
  }
  c.globalCompositeOperation='multiply'
  for(let i=0;i<12;i++){
   const x=810+705*Math.sin(i*7)+19*Math.sin(i+t*1.5),y=589+155*Math.cos(i*8)
   const shadow=c.createRadialGradient(x,y,0,x,y,135)
   shadow.addColorStop(0,'#675378');shadow.addColorStop(1,'#ffffff')
   c.globalAlpha=.11+.075*Math.sin(i+t*2);c.fillStyle=shadow;c.fillRect(x-135,y-135,270,270)
  }
  c.restore()
  return false
 }
}
