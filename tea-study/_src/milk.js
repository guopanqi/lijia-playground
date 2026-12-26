import * as T from 'three'
let saved
try{saved=localStorage.getItem('tea-study.skin')}catch{}
const skin=new URLSearchParams(location.search).get('skin')||saved
export const resume=history.state?.teaSwitch
if(resume)history.replaceState({...history.state,teaSwitch:null},'')
export const cream=skin==='cream'
export const milk=cream||skin==='milk'
export const preview=milk&&new URLSearchParams(location.search).has('preview')
export const palette={
 oak:'#ffdec2',frame:'#fff4df',wall:'#fff5de',drape:'#ffd3b6',sill:'#e2b388',chair:'#f5d0aa',case:'#86b6a7',satchel:'#d89878',strap:'#9b684f',clasp:'#ffdf87',porcelain:'#fff9e5',saucer:'#fff2d7',handle:'#fff7dc',indigo:'#85b5cb',rim:'#d5a76b',tea:'#d88d43',pages:'#fff6dd',rule:'#d8ad8c',spiral:'#ab805e',pen:'#719e97',band:'#ffdb79',nib:'#ae8460',screen:'#b7d8d4',key:'#a38271',laptop:'#eac6af',zip:'#ffdb80',pull:'#efc570'}
if(cream)Object.assign(palette,{
 oak:'#ffe2cf',frame:'#fff8eb',wall:'#fff6e6',drape:'#ffe9bf',sill:'#ead3b8',chair:'#fff2d9',case:'#cbd8ca',satchel:'#d9a790',strap:'#b27d69',clasp:'#ffe7a9',porcelain:'#fffaf3',saucer:'#fff5e9',handle:'#fff8e9',indigo:'#abc7db',rim:'#bf9072',tea:'#daa576',pages:'#fff8e6',rule:'#edcfb2',spiral:'#b78d74',pen:'#c79d78',screen:'#ebe9e8',laptop:'#e6dcd7'
})
export function flat(o){
 const name=Object.keys(palette).find(key=>o.name.startsWith(key))
 const base=palette[name]||'#daae84'
 const col=new T.Color(base).convertLinearToSRGB()
 o.material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{col:{value:col},table:{value:name==='oak'}},
 vertexShader:`varying vec3 N,p;void main(){N=normalize(normalMatrix*normal);p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`varying vec3 N,p;uniform vec3 col;uniform bool table;
 void main(){
 float a=dot(normalize(N),normalize(vec3(-.64,.8,.44)));
 vec3 c=col;
 if(a<.04)c=mix(c,vec3(.58,.32,.23),.22);
 if(a>.89)c=mix(c,vec3(1.,.97,.78),.36);
 if(table){
 vec2 q=p.xz;
 float m=sin(q.x*11.+q.y*6.)+sin(q.y*21.-q.x*5.)+.55*cos(q.x*33.+q.y*11.);
 if(m>1.32)c=vec3(1.,.94,.76);
 if(length((q-vec2(.19,.02))/vec2(.12,.102))<1.||length((q-vec2(-.42,.16))/vec2(.29,.13))<1.)c=vec3(.91,.72,.55);
 }
 ${cream?'c=mix(c,col,.43);if(table&&c.g>.93)c=vec3(1.,.952,.82);':''}
 gl_FragColor=vec4(c,1.);}`})
}
export function grove(){
 const a=document.createElement('canvas');a.width=2400;a.height=1400
 const c=a.getContext('2d')
 c.fillStyle=(cream?'#fffaf2':'#fff5de');c.fillRect(0,0,2400,1400)
 let seed=53
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function puff(x,y,r,color){
  c.beginPath()
  for(let i=0;i<10;i++){
   const t=i*Math.PI*.2,R=r*(.34+.21*rand()),X=x+r*.76*Math.cos(t),Y=y+r*.64*Math.sin(t)
   c.moveTo(X+R,Y);c.arc(X,Y,R,0,Math.PI*2)
  }
  c.fillStyle=color;c.fill()
 }
 for(let i=0;i<11;i++)puff(i*250,760+rand()*110,280,(cream?'#eef2d6':'#dce9ba'))
 c.strokeStyle=(cream?'#cca790':'#b58a68');c.lineWidth=29;c.lineCap='round'
 for(const [x,y] of [[230,120],[1850,70],[1140,530],[590,540]]){
  c.beginPath();c.moveTo(x+290,y+600);c.quadraticCurveTo(x+100,y+350,x,y);c.stroke()
  c.lineWidth=16;c.beginPath();c.moveTo(x+142,y+324);c.lineTo(x+390,y+131);c.stroke();c.lineWidth=29
 }
 for(const [x,y,r] of [[390,140,390],[945,188,166],[1730,130,308],[2190,258,330],[370,671,334],[860,605,215],[1380,690,258],[1940,623,215]]){
  puff(x,y,r,(cream?'#dfe9c0':'#b3d4a0'));puff(x-20,y-44,r*.91,(cream?'#e6eeca':'#d4e7b7'))
  for(let j=0;j<6;j++){
   const X=x+(rand()-.5)*r*1.42,Y=y+(rand()-.5)*r
   c.fillStyle=j%2?(cream?'#d0df9f':'#ecf1ab'):(cream?'#b4cb89':'#9cc38e')
   for(const sign of [-1,1]){c.beginPath();c.ellipse(X+sign*16,Y,22,10,-sign*.64,0,Math.PI*2);c.fill()}
  }
 }
 return new T.CanvasTexture(a)
}
