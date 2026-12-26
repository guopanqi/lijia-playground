import {creamTray,creamRim} from './creamProps.js'
import {milk,cream} from './milk.js'
// One carved board, in local coordinates. The grain runs through the neck.
const board=new Path2D('M57 4 H622 C657 4 662 16 692 16 Q727 15 733 39 L740 60 Q746 83 721 84 C684 82 676 96 642 96 H34 Q-2 96 6 72 L25 22 Q31 4 57 4Z')
const well=new Path2D('M59 12 H611 Q638 12 646 31 L663 69 Q670 87 639 87 H39 Q13 87 21 69 L39 25 Q44 12 59 12Z')
const art=document.createElement('canvas')
art.width=1600;art.height=228
const a=art.getContext('2d')
a.scale(2,2)
function gradient(y,h,colors){
 const g=a.createLinearGradient(0,y,0,y+h)
 colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
 return g
}
a.lineWidth=1.6
a.strokeStyle='#512c17'
for(let i=12;i>=0;i--){
 a.save();a.translate(0,i)
 a.fillStyle=i?gradient(80,30,['#542a16','#8d5027','#61351e']):gradient(3,94,['#bc935f','#94653e','#875736','#c58245'])
 a.fill(board);if(i===0||i===12)a.stroke(board);a.restore()
}
a.save();a.clip(board)
for(let i=0;i<76;i++){
 const y=i*1.4
 a.strokeStyle=i%2?'#ffdf9d28':'#69341939';a.lineWidth=.65
 a.beginPath();a.moveTo(0,y);a.bezierCurveTo(300,y+6,600,y+Math.sin(i*.5)*14,680,y)
 a.bezierCurveTo(735,y-6*Math.cos(i*.31),752,y+4,798,y);a.stroke()
}
a.strokeStyle='#efce8977';a.lineWidth=4;a.stroke(board);a.restore()
a.fillStyle=gradient(12,76,['#896644','#d0b788','#ead6ab','#e4c99a','#f0d8ad']);a.fill(well)
a.lineWidth=1.5;a.stroke(well)
a.save();a.clip(well)
let seed=127
const rand=()=> (seed=seed*16807%2147483647)/2147483647
for(let i=0;i<22000;i++){
 a.fillStyle=i%2?'#fff9cc1c':'#7c45230e'
 a.fillRect(rand()*675,rand()*90,rand()*5,1)
}
a.restore()
// A recessed finger pull with a softly lit lower bevel.
for(const [y,r,col] of [[53,9,'#c99860'],[50,9,'#704831'],[52,6,'#855534']]){
 a.fillStyle=col;a.beginPath();a.roundRect(685,y-r,37,r*2,r);a.fill()
}
export function wood(c,x,y,sx,sy,u=0){
 c.save();c.translate(x,y);c.scale(sx,sy)
 if(cream)creamTray(c)
 else if(milk){
  c.strokeStyle='#946e59';c.lineWidth=6
  for(const [path,color,offset] of [[board,'#dfab83',10],[board,'#f4d3ab',0],[well,'#fff6df',0]]){
   c.save();c.translate(0,offset);c.fillStyle=color;c.fill(path);c.stroke(path);c.restore()
  }
  c.beginPath();c.ellipse(703,50,14,7,0,0,Math.PI*2);c.stroke()
 }else c.drawImage(art,0,0,800,114)
 c.restore()
 handleLight(c,x,y,sx,sy,u)
}

const creamEdge=new Path2D(creamRim)
const woodFace=new Path2D(board)
woodFace.roundRect(685,41,37,18,9)
export function handleLight(c,x,y,sx,sy,u){
 if(!(u>0&&u<1))return
 c.save();c.translate(x,y);c.scale(sx,sy)
 c.clip(cream?creamEdge:milk?board:woodFace,'evenodd')
 c.globalAlpha=Math.sin(Math.PI*u)**.7
 const pos=633+145*u
 const shine=c.createLinearGradient(pos-38,60,pos+38,38)
 shine.addColorStop(0,'#fff6c700')
 shine.addColorStop(.5,cream?'#fffad980':'#fff4bfd0')
 shine.addColorStop(1,'#fff6c700')
 c.fillStyle=shine;c.fill(cream?creamEdge:board)
 const edge=c.createLinearGradient(610,0,707,0)
 edge.addColorStop(0,'#ffebac00')
 edge.addColorStop(1,'#ffebac')
 c.strokeStyle=edge;c.lineWidth=5;c.stroke(cream?creamEdge:board)
 c.restore()
}
