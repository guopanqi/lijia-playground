// Sample each contour once. Pressure and offset follow the stroke, not the clock.
const cache=new Map()
function contour(d,w){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','path')
 svg.setAttribute('d',d)
 const len=svg.getTotalLength(), outline=new Path2D(),ghost=new Path2D()
 const a=[],b=[]
 for(let i=0;i<=Math.ceil(len/2);i++){
  const t=Math.min(i*2,len),p=svg.getPointAtLength(t)
  const l=svg.getPointAtLength(Math.max(0,t-1)),r=svg.getPointAtLength(Math.min(len,t+1))
  const angle=Math.atan2(r.y-l.y,r.x-l.x)
  const dx=-Math.sin(angle),dy=Math.cos(angle)
  const pressure=w*(.46+.11*Math.cos(t*.072)+.07*Math.sin(t*1.31))
  const shift=.56*Math.sin(t*.135)+.31*Math.sin(t*.43)+.22*Math.sin(t*1.74)
  const point=k=>[p.x+dx*(shift+k),p.y+dy*(shift+k)]
  a.push(point(pressure));b.push(point(-pressure))
  ghost.lineTo(...point(2.4*Math.cos(t*.026)+.9))
 }
 for(const p of a.concat(b.reverse()))outline.lineTo(...p)
 return {outline,ghost}
}
export function pencil(c,path,width,color){
 for(const d of path.split(/(?=M)/)){
  if(!cache.has(d))cache.set(d,contour(d,width))
  const {outline,ghost}=cache.get(d)
  c.save();c.fillStyle=c.strokeStyle=color;c.fill(outline)
  c.globalAlpha=.4;c.lineWidth=1;c.stroke(ghost);c.restore()
 }
}
export function paper(stage){
 const a=document.createElement('canvas')
 a.width=a.height=384
 const c=a.getContext('2d')
 let seed=451
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<58000;i++){
  const x=rand()*384,y=rand()*384
  c.strokeStyle=rand()<.45?'#6931150b':'#fffcf522'
  c.lineWidth=rand()+.35;c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*4,y-rand()*5);c.stroke()
 }
 const sheet=document.createElement('div')
 sheet.style='position:absolute;inset:0;z-index:3;pointer-events:none;opacity:.4;background-size:290px'
 sheet.style.backgroundImage='url('+a.toDataURL()+')'
 stage.append(sheet)
}
