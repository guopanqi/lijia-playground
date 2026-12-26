import './music.js'
import {setSkin,resume} from './milk.js'
import {paper} from './pencil.js'
import {milk,cream,preview,flat,grove} from './milk.js'
import {stage,width,height,fit} from './stage.js'
import {cabinet} from "./cabinet.js"
import {createPortrait} from "./portrait.js"
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
T.Cache.enabled=true
async function mount(){
const previous=[...stage.children].filter(el=>!el.matches('audio,.music'))
const renderer=new T.WebGLRenderer({antialias:true}), scene=new T.Scene()
stage.append(renderer.domElement)
const [room,leaves]=await Promise.all([new GLTFLoader().loadAsync('./room.min.glb'),new T.TextureLoader().loadAsync('./garden.webp')])
if(milk)leaves.copy(grove()).needsUpdate=true
const camera=room.cameras[0]
scene.add(room.scene)
const uniforms={tone:{value:0},brew:{value:0},size:{value:1},time:{value:0},garden:{value:leaves}}
const noise=`
float gust(float t){return .24+.76*pow(.5+.5*sin(.76*t+.8*sin(.37*t)),2.);}
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
`
// Short, irregular gusts shared by the canopy and its light.
function shader(extra,body,transparent=false){
 return new T.ShaderMaterial({uniforms:{...uniforms,...extra},side:T.DoubleSide,transparent,depthWrite:!transparent,
 vertexShader:`varying vec3 p,N;varying vec2 u;void main(){u=uv;p=(modelMatrix*vec4(position,1.)).xyz;N=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
 fragmentShader:`uniform sampler2D garden;uniform float brew,tone,time;uniform vec3 pigment;uniform float kind,size;varying vec3 p,N;varying vec2 u;${noise}
 void main(){float grit=(hash(gl_FragCoord.xy)-.5)*.043;float t=time;${body}
 gl_FragColor.rgb+=grit*${milk?'0.':'1.'};}`})
}
room.scene.traverse(o=>{
 if(!o.isMesh)return
 let k=['oak','screen','tea','pages','porcelain','saucer','chair','case','handle','indigo','rim','frame','satchel','pen'].findIndex(a=>o.name.startsWith(a))+1
 if((milk&&!/^oak|^wall|^rule|^spiral|^key/.test(o.name))||[5,6,7,8,9,13,14].includes(k)){
  const edge=new T.Mesh(o.geometry,new T.ShaderMaterial({
   side:T.BackSide,
   vertexShader:`void main(){vec4 clip=projectionMatrix*modelViewMatrix*vec4(position,1.);
   clip.xy+=(normalMatrix*normal).xy*vec2(.0011,.002)*clip.w;gl_Position=clip;}`,
   fragmentShader:`void main(){gl_FragColor=vec4(.26,.186,.135,1.);}`
  }))
  if(milk)edge.material.fragmentShader='void main(){gl_FragColor=vec4(.48,.32,.24,1.);}'
  if(cream)edge.material.fragmentShader='void main(){gl_FragColor=vec4(.65,.48,.41,1.);}'
  if(milk)edge.material.vertexShader=edge.material.vertexShader.replace('.0011,.002','.0032,.0057')
  if(cream){
   edge.material.vertexShader=edge.material.vertexShader.replace('clip.xy+=',`
    vec2 q=clip.xy/clip.w;
    float pencil=1.+.19*sin(105.*q.x+76.*q.y)+.12*sin(430.*q.x-215.*q.y);
    clip.xy+=pencil*`)
   edge.material.fragmentShader='void main(){float h=fract(sin(dot(gl_FragCoord.xy,vec2(13.1,51.2)))*1341.1);gl_FragColor=vec4(vec3(.63,.455,.39)+h*.10,1.);}'
  }
  edge.position.copy(o.position);edge.rotation.copy(o.rotation);edge.scale.copy(o.scale)
  edge.name=o.name;scene.add(edge)
 }
 if(milk)return flat(o)
 o.material=shader({kind:{value:k},pigment:{value:new T.Color("#"+o.material.name.slice(0,6)).convertLinearToSRGB()}},`
 vec3 normal=normalize(N);
 vec2 q=p.xz+vec2(-.57,.61)*p.y;
 vec2 strokes=mat2(.85,.53,-.53,.85)*q;
 float brush=.55*n(strokes*vec2(32,128)+n(q*38.)*.9)+.45*n(strokes*vec2(84,355));
 float light=dot(normal,normalize(vec3(-.65,.72,-.55)));
 float shade=.70+.12*smoothstep(-.55,-.25,light)+.18*smoothstep(.19,.39,light);
 vec3 c=pigment*shade*vec3(.93,.94,.98);
 vec2 v=q*vec2(1.,1.55);
 float wind=gust(t);
 float pool=n(v*3.3)*.46+n(v*9.+wind*.11*sin(t*1.5+v.y*3.))*.32+n(v*23.+wind*.19*sin(t*2.+v.x*7.))*.22+.055*(brush-.5);
 float sun=(.32*smoothstep(.42,.7,pool)+.68*smoothstep(.546,.64,pool))*smoothstep(-.77,-.33,p.z);
 if(kind==1.){
 vec2 grain=p.xz*vec2(3.,156.)+n(p.xz*4.)*2.;
 c=mix(vec3(.265,.215,.192),c,.68)+.11*(n(grain)-.5)+.044*(n(grain*3.)-.5);
 float shadow=0.;
 for(int i=0;i<4;i++){
 vec2 center=i==0?vec2(.19,.035):i==1?vec2(-.42,.18):i==2?vec2(-.098,.616):vec2(-1.,.14);
 vec2 radius=i==0?size*vec2(.19,.16):i==1?vec2(.28,.14):i==2?vec2(.285,.192):vec2(.57,.41);
 shadow=max(shadow,1.-smoothstep(.68,1.1,length((p.xz-center)/radius)));}
 c*=1.-.47*shadow;sun*=1.-shadow;
 }
 if(kind==2.)sun=0.;if(kind==2.&&pigment.r>.35)c=mix(c,texture2D(garden,p.xy*.6+.75).rgb,.12);
 vec2 cup=(p.xz-vec2(.17,0.))/size;
 if(kind==3.){
  c=mix(vec3(.57,.22,.045),vec3(1.,.67,.14),smoothstep(-.06,.095,cup.y));
  c+=vec3(.06,-.22,-.03)*tone;
  vec2 r=cup-vec2(.019,-.007);
  float radius=length(r);
  float waves=sin(radius*247.-brew*18.+1.7*n(cup*43.+brew*.65));
  float envelope=smoothstep(.4,.58,brew)*(1.-smoothstep(1.88,2.8,brew));
  c+=envelope*(.064*waves+.16*pow(max(0.,waves),9.))*(1.-smoothstep(.055,.104,radius));
  c+=.2*exp(-abs(radius-(brew-2.1)*.21)*380.)*(1.-smoothstep(2.36,2.62,brew));
  c+=.36*smoothstep(.091,.102,length(cup));
 }
 if(kind==5.||kind==9.||kind==6.){
  float glaze=dot(normal,normalize(vec3(-.7,.24,.67)));
  float band=smoothstep(.21,.36,glaze+.09*brush);
  c=mix(vec3(.61,.565,.55),vec3(1.,.901,.709),.24+.31*glaze+.51*band);
  c+=vec3(.13,.12,.1)*smoothstep(.92,.97,glaze);
  if(kind==6.)c*=.58+.42*smoothstep(.055,.118,length(cup));
  if(kind==5.)c+=vec3(.15,.114,.08)*smoothstep(.136,.16,(p.y-.75)/size);
 }
 if(kind==10.)c=mix(vec3(.135,.206,.27),vec3(.35,.49,.59),smoothstep(-.4,.62,-normal.x));
 if(kind==7.||kind==8.)c+=.02*sin(p.x*600.)*sin(p.y*620.);
 if(kind==12.)sun*=.18;
 c+=vec3(.36,.293,.112)*sun*(.48+.52*max(0.,light));
 c+=.115*(brush-.5);
 gl_FragColor=vec4(c,1.);`)
})
function plane(x,y,z,w,h,body,alpha){
 const o=new T.Mesh(new T.PlaneGeometry(w,h),shader({},body,alpha))
 o.position.set(x,y,z);scene.add(o);return o
}
plane(0,1.23,-2,6,3.5,`
 vec3 c=texture2D(garden,u).rgb;
 float glow=smoothstep(.32,.8,c.g)*n(u*26.);
 gl_FragColor=vec4(c*${cream?'1.':'(.97+.08*glow)'},1.);`)
// Each instance is one leaf. Members of a spray share a pivot and a passing gust.
const leafGeo=new T.PlaneGeometry(1,1)
const leafMat=shader({},`
 float width=.45*pow(max(.0,sin(3.14159*u.y)),.76);
 float edge=abs(u.x-.5+.08*sin(u.y*3.14))/max(.001,width);
 if(edge>1.)discard;
 vec3 paint=texture2D(garden,restUV,1.7).rgb;
 vec3 leaf=mix(paint,vec3(.64,.746,.164),.26);
 gl_FragColor=vec4(leaf*(.85+.21*u.y+.08*step(.49,u.x)+tint),1.);`)
leafMat.fragmentShader='varying vec2 restUV; varying float tint;\n'+leafMat.fragmentShader
leafMat.vertexShader=`
 uniform float brew,tone,time;
 varying vec2 restUV,u;
 varying float tint;
 float rand(float x){return fract(sin(x*19.137)*4375.1);}
 mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
 void main(){
  u=uv;
  float i=float(gl_InstanceID), j=floor(i/15.), k=mod(i,15.);
  vec2 base=vec2(-2.2+.4*(mod(j,11.)+rand(j+3.)),.67+.29*(floor(j/11.)+rand(j+61.)));
  float delay=time-base.x*.65+.37*rand(j+18.);
  float gust=.28+.72*pow(.5+.5*sin(delay*1.13+.62*sin(delay*.61)),2.);
  float sway=gust*(.24+.18*sin(delay*2.15+j*.41)+.055*sin(delay*3.4+j));
  float branch=rand(j+33.)*1.8-.9;
  float reach=.085+.165*floor(k/3.)/4.;
  float a=(mod(k,3.)-1.)*1.04+.64*(rand(i+7.)-.5);
  vec2 stem=vec2(.024*sin(k*2.1),reach);
  vec2 blade=vec2(position.x*.65,uv.y)*(.068+.054*rand(i+1.));
  vec2 rest=base+turn(branch)*(stem+turn(a)*blade);
  restUV=(rest-vec2(0.,1.23))/vec2(6.,3.5)+.5;
  float flutter=.16*gust*sin(delay*4.3+i*.77);
  vec2 xy=base+turn(branch-sway)*(stem+turn(a+flutter)*blade);
  tint=.14*(rand(i+8.)-.5)+.06*sin(delay*2.+j);
  gl_Position=projectionMatrix*viewMatrix*vec4(xy,-1.98+i*.00001,1.);
 }`
const sprigs=new T.InstancedMesh(leafGeo,leafMat,11*6*15)
sprigs.frustumCulled=false
if(!milk)scene.add(sprigs)
const steam=plane(.17,1.085,0,.35,.38,`
 float h=u.y;float x=u.x-.5-h*.22*sin(10.*h-t*1.45)-.09*sin(18.*h-t*1.3)*h;
 float a=0.;
 for(int i=0;i<3;i++){
 float f=float(i);float d=x+.08*sin(h*15.-t*1.7+f)*h+.016*f;
 a+=exp(-d*d/(.00032+.001*h))*.26;}
 gl_FragColor=vec4(${milk?".64,.47,.38,1.55*a": "1.,.96,.82,a"}*smoothstep(.66,1.83,brew-h*.72)*smoothstep(0.,.1,h)*(1.-smoothstep(.24,1.,h)));`,true)
function resize(){
 fit()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
 renderer.setSize(width,height)
 camera.aspect=width/height
 camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(.314, .48/camera.aspect)))
 camera.updateProjectionMatrix()
}
const shelf=preview?{set(){},onTake(fn){fn([{id:6}])},render(){return false}}:await cabinet(renderer)
const framePortrait=await createPortrait(scene,room,camera,steam,shelf,switchSkin)
if(cream)paper(stage)
const observer=new ResizeObserver(resize)
resize();observer.observe(stage.parentElement)
previous.forEach(el=>el.remove())
stage.inert=false
async function switchSkin(next,state){
 if(stage.inert)return
 const oldNodes=new Set(stage.children),oldState=resume
 stage.inert=true
 renderer.setAnimationLoop(null)
 observer.disconnect()
 setSkin(next,state)
 try{
  await mount()
  try{localStorage.setItem('tea-study.skin',next)}catch{}
 }catch(error){
  console.error(error)
  for(const el of [...stage.children])if(!oldNodes.has(el))el.remove()
  setSkin(next==='cream'?'original':'cream',oldState)
  stage.inert=false
  observer.observe(stage.parentElement)
  renderer.setAnimationLoop(frame)
  return
 }
 renderer.dispose()
 renderer.forceContextLoss()
}
let last=0,paused=false
onkeydown=e=>{if(e.code==='Space'&&e.target.tagName!=='BUTTON')paused=!paused}
function frame(ms){
 if(ms-last<32)return
 if(!paused)uniforms.time.value+=Math.min(.08,(ms-last)/1000)
 const view=framePortrait(uniforms.time.value);last=ms;if(view&&!shelf.render(ms))renderer.render(scene,view)
}
renderer.setAnimationLoop(frame)
}
await mount()
