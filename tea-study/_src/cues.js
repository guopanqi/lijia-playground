function light(c,path,u,w,h){
 if(u<=0||u>=1)return
 c.save()
 c.globalAlpha=Math.sin(Math.PI*u)**.55
 c.shadowColor='#ffbd41';c.shadowBlur=14
 c.lineWidth=3.5;c.strokeStyle='#fff2ac';c.stroke(path)
 c.shadowBlur=0;c.clip(path)
 const x=(w+145)*u-74
 const g=c.createLinearGradient(x-40,0,x+37,-28)
 for(const [pos,col] of [[0,'#ffe17400'],[.37,'#ffdc7288'],[.5,'#fffadae0'],[.66,'#ffdd7a88'],[1,'#ffeea800']])g.addColorStop(pos,col)
 c.fillStyle=g;c.fillRect(-2,-2,w+4,h+4);c.restore()
}
const jar=new Path2D('M7 21V9Q7 1 19 1H75Q87 1 87 9V21Q94 23 94 30V105Q94 112 85 112H9Q0 112 0 105V30Q0 23 7 21Z')
export function cues(layer){
 const c=layer.getContext('2d')
 let last=performance.now()
 const reset=()=>{last=performance.now()}
 function draw(ms,filled,still){
  const elapsed=ms-last
  const phase=still&&elapsed>0?(elapsed%10500):-1
  if(filled)return
  if(phase<3800||phase>6900)return
  for(let i=0;i<24;i++){
   const u=(phase-3800-(i%6)*238-Math.floor(i/6)*96)/1400
   if(u<=0||u>=1)continue
   c.save();c.translate(396+i%6*159,[134,272,410,548][Math.floor(i/6)])
   light(c,jar,u,94,113);c.restore()
  }
 }
 return {reset,draw,phase:ms=>((ms-last)%10500-1800)/1800,full(){last=performance.now()-1700}}
}
