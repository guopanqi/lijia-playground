// A single fitted frame keeps the perspective camera, cels and hit tests aligned.
export const stage=document.querySelector('main')
export let width,height
let turned=false
export function fit(){
 const safe=stage.parentElement.getBoundingClientRect()
 turned=safe.height>safe.width && (navigator.maxTouchPoints>0||matchMedia('(pointer: coarse)').matches)
 const w=turned?safe.height:safe.width,h=turned?safe.width:safe.height
 width=Math.max(1,Math.floor(Math.min(w,h*16/9)))
 height=Math.max(1,Math.round(width*9/16))
 Object.assign(stage.style,{width:width+'px',height:height+'px',transform:'translate(-50%,-50%) rotate('+(turned?90:0)+'deg)'})
}
export function local(e){
 const r=stage.getBoundingClientRect()
 return turned?[e.clientY-r.top,r.right-e.clientX]:[e.clientX-r.left,e.clientY-r.top]
}
fit()
