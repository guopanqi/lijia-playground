import {matMotion,matMoves} from '../js/exercises/mat.js';
import {selectExercise,exercises} from '../js/exercises/catalog.js';
import {supportMotion} from '../js/exercises/support.js';
import { createSquatScene } from '../js/exercises/squat/animation.js';
import * as squat from '../js/exercises/squat/motion.js';

const $ = id => document.getElementById(id);
const q=new URLSearchParams(location.search);
const id=selectExercise($('exercise'),q.get('exercise'));
const mat=Object.hasOwn(matMoves,id);
const support=id!=='squat';
const motion=mat?matMotion(id):support?supportMotion(id):null;
const {defaultScore,loadScore,sample,duration,fields,names,muscles,validate,validateCourse,key}=motion||squat;
$('exercise').value=id;
document.querySelector('a[href="./capture.html"]').href='./capture.html?exercise='+id;
$('exercise').onchange=()=>{
  if((dirty||$('state').textContent==='仅预览')&&!confirm('切换动作将丢弃尚未保存的编辑，继续吗？')){
    $('exercise').value=id;return;
  }
  location.search='?exercise='+$('exercise').value;
};
if(support){
  $('apply').textContent='保存动作';
  $('saveNote').textContent='保存到本机工作台。'+(id==='plank'?'平板支撑按呼吸节奏循环，身体保持稳定。':'脚尖和双手固定，肩部高度决定屈肘幅度。');
  $('axis').parentElement.lastChild.textContent=' 肩踝参考线';
  $('parallel').parentElement.hidden=true;
}
if(mat){
  $('axis').parentElement.hidden=true;
  $('saveNote').textContent='偏差示例用于观察动作差异。标准示范和偏差按钮只修改当前目标姿势，保存后在本机生效。';
  $('compare').hidden=false;
  const [label,field,value]=motion.example;
  $('deviation').textContent=label;
  function compare(example){
    const pose=score.poses[step().to];
    pose[field]=example?value:motion.peak[field];
    changed();renderEditor();
  }
  $('standard').onclick=()=>compare(false);
  $('deviation').onclick=()=>compare(true);
}
const ctrl = createSquatScene($('scene'), {motion,onDrag:()=>selectView(null)});
let score = loadScore('normal'), selected = 1, dirty = false;
const step = () => score.steps[selected];
const start = i => score.steps.slice(0,i).reduce((sum,s)=>sum+s.seconds,0);
const options = (el, entries) => el.replaceChildren(...Object.entries(entries).map(([v,label])=>new Option(label,v)));
const error = text => { $('error').textContent=text; };
const status = text => { $('state').textContent=text; };
const buttons = (id,on) => [...$(id).children].forEach((b,i)=>b.classList.toggle('active',on(b,i)));

function selectView(angle) {
  if (angle!==null) ctrl.setAngle(angle);
  buttons('views',b=>Number(b.dataset.angle)===angle);
}
for (const b of $('views').children) b.onclick=()=>selectView(+b.dataset.angle);
selectView(motion?.view??(support?90:45));
function pause(){ ctrl.pause(); $('play').textContent='播放'; }
function seek(p){pause(); ctrl.setProgress(p);}
function targetTime(){
  const hold=step().to===score.steps.at(selected-1).to;
  return (start(selected)+(hold ? step().seconds*.5 : step().seconds-1e-7))/duration(score);
}
function changed(at=targetTime()){
  validate(score);
  ctrl.setScore(score);
  seek(at);
  status('仅预览');
  error('');
  $('source').value=JSON.stringify(score,null,2);
  renderTrack();
}
function renderTrack(){
  $('track').replaceChildren(...score.steps.map((s,i)=>{
    const b=document.createElement('button');
    b.style.flex=s.seconds+' 0 0';
    b.classList.toggle('selected',selected===i);
    b.classList.toggle('current',ctrl.getState().index===i);
    b.textContent=names[s.phase];
    const seconds=document.createElement('small');
    seconds.textContent=s.seconds+' s';
    b.append(seconds);
    b.onclick=()=>{selected=i;seek(targetTime());renderEditor();};
    return b;
  }));
}
function slider(parent,label,min,max,increment,obj,k,suffix=''){
  const row=document.createElement('label'), out=document.createElement('output');
  const control=document.createElement('input');
  Object.assign(control,{type:'range',min,max,step:increment,value:obj[k]});
  control.setAttribute('aria-label',label);
  out.textContent=obj[k]+suffix;
  control.oninput=()=>{
    obj[k]=Number(control.value);
    if(mat&&k==='reach')$('compare').hidden=!obj[k];
    out.textContent=control.value+suffix;
    if(k==='hipOffset'){$('axis').checked=true;overlay();}
    if (parent==='weights') {
      $('focus').value='all'; overlay();
      changed((start(selected)+step().seconds*.9)/duration(score));
    } else changed();
  };
  row.append(label,out,control);
  if(k==='hipOffset'){
    const actions=document.createElement('div');
    actions.className='alignment';
    for(const [title,value] of [['塌腰',-8],['对齐',0],['抬臀',8]]){
      const button=document.createElement('button');
      button.type='button';button.textContent=title;
      button.onclick=e=>{
        e.preventDefault();control.value=value;control.oninput();
      };
      actions.append(button);
    }
    row.append(actions);
  }
  $(parent).append(row);
}
function renderEditor(){
  const s=step();
  if(mat&&motion.fields.reach)$('compare').hidden=!score.poses[s.to].reach;
  renderTrack();
  $('kind').value=s.phase;
  $('ease').value=s.ease;
  $('earlier').disabled=selected===0;
  $('later').disabled=selected===score.steps.length-1;
  $('copy').disabled=score.steps.length>=24;
  $('remove').disabled=score.steps.length<=2;
  options($('target'),Object.fromEntries(Object.keys(score.poses).map(k=>[k,k])));
  $('target').value=s.to;
  const refs=score.steps.filter(item=>item.to===s.to).length;
  $('share').textContent=refs===1?'仅当前片段使用此目标。':refs+' 段共用此姿势，修改会同步。只改本段请先点独立副本。';
  $('detach').disabled=refs===1;
  for (const id of ['timing','controls','weights']) $(id).replaceChildren();
  slider('timing','持续时间',.1,12,.01,s,'seconds',' 秒');
  for(const [k,[label,min,max,unit='°']] of Object.entries(fields)) slider('controls',label,min,max,.1,score.poses[s.to],k,unit);
  $('weightsTitle').textContent=names[s.phase]+' · 片段 '+(selected+1);
  for(const [k,label] of Object.entries(muscles)) slider('weights',label,0,1,.01,s.emphasis,k);
}
options($('kind'),names);
for(const [id,k] of [['kind','phase'],['ease','ease'],['target','to']]){
  $(id).onchange=()=>{step()[k]=$(id).value;changed();renderEditor();};
}
function newPose(pose){
  let n=1;
  while(Object.hasOwn(score.poses,'pose'+n)) n++;
  score.poses['pose'+n]=Object.fromEntries(Object.entries(pose).map(([k,v])=>[k,+v.toFixed(3)]));
  return 'pose'+n;
}
$('detach').onclick=()=>{step().to=newPose(score.poses[step().to]);changed();renderEditor();};
function arrange(offset,copy=false){
  const item=copy ? structuredClone(step()) : score.steps.splice(selected,1)[0];
  selected+=offset;
  score.steps.splice(selected,0,item);
  changed();renderEditor();
  $('track').children[selected].scrollIntoView({block:'nearest',inline:'nearest'});
}
$('earlier').onclick=()=>arrange(-1);
$('later').onclick=()=>arrange(1);
$('copy').onclick=()=>arrange(1,true);
$('remove').onclick=()=>{
  score.steps.splice(selected,1);
  selected=Math.min(selected,score.steps.length-1);
  changed();renderEditor();
};
$('insert').onclick=()=>{
  const p=ctrl.getState().progress, frame=sample(score,p);
  const current=score.steps[frame.index];
  const before=+(p*duration(score)-start(frame.index)).toFixed(3);
  const after=+(current.seconds-before).toFixed(3);
  if(before<.1 || after<.1) return error('请把时间轴拖到片段内部，两端各留至少 0.1 秒。');
  if(score.steps.length>=24) return error('每轮最多 24 段。');
  selected=frame.index;
  current.seconds=after;
  score.steps.splice(selected,0,{...structuredClone(current),to:newPose(frame.pose),seconds:before});
  changed();renderEditor();
};
$('progress').oninput=()=>{
  const p=Number($('progress').value);
  seek(p);
  const i=sample(score,p).index;
  if(i!==selected){selected=i;renderEditor();}
};
$('begin').onclick=()=>{selected=0;seek(0);renderEditor();};
$('play').onclick=()=>{
  if(ctrl.getState().playing){
    pause();selected=ctrl.getState().index;renderEditor();return;
  }
  if(ctrl.getState().progress>=1) seek(0);
  ctrl.play();$('play').textContent='暂停';
};
$('speed').onchange=()=>ctrl.setSpeedScale(+$('speed').value);
function overlay(){
  const focus=$('focus').value;
  ctrl.setOverlay({muscleGlow:focus==='all',focus:Object.hasOwn(muscles,focus)?focus:null,
    comLine:$('axis').checked,parallelLine:$('parallel').checked,points:$('points').checked});
}
for(const [k,label] of Object.entries(muscles)) $('focus').add(new Option(label,k));
for (const id of ['focus','axis','parallel','points']) $(id).onchange=overlay;
for (const tab of $('tabs').children) tab.onclick=()=>{
  if(dirty) return error('请先预览数据或撤销文本修改。');
  buttons('tabs',b=>b===tab);
  for(const id of ['pose','muscle','data']) $(id).hidden=tab.dataset.tab!==id;
  error('');
};
function textDirty(value){
  dirty=value;
  for(const id of ['apply','export','insert','reset']) $(id).disabled=value;
}
$('source').oninput=()=>textDirty(true);
$('discard').onclick=()=>{textDirty(false);error('');$('source').value=JSON.stringify(score,null,2);};
$('preview').onclick=()=>{
  try{
    const next=validate(JSON.parse($('source').value));
    textDirty(false);score=next;selected=0;changed(0);renderEditor();
  } catch(e){error(e.message);}
};
$('export').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(score,null,2)],{type:'application/json'}));
  a.download=id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('reset').onclick=()=>{score=defaultScore();selected=1;changed(motion?.initial??.5);renderEditor();};
$('apply').onclick=()=>{
  try{
    localStorage.setItem(key,JSON.stringify(validateCourse(score)));
    status('已应用到本机');error('');
  }catch(e){error(e.message);}
};
const metricNames=mat?motion.metrics:support?{elbowDeg:'肘屈',tiltDeg:'躯干仰角'}:{hipDeg:'髋屈',kneeDeg:'膝屈',ankleDeg:'踝屈',torsoLeanDeg:'前倾'};
for(const [id,label] of Object.entries(metricNames)){
  const div=document.createElement('div');div.textContent=label;
  const val=document.createElement('b');val.id=id;div.append(val);$('angles').append(div);
}

if(q.has('angle')) selectView(Number(q.get('angle')));
const initial=q.has('p')?Number(q.get('p')):(motion?.initial??.5);
changed(Number.isFinite(initial)?initial:.5);
selected=ctrl.getState().index;
renderEditor();status('本机预览');
const rest=sample(score,0).joints;
let lastFrame;

function refresh(){
  const s=ctrl.getState();
  requestAnimationFrame(refresh);
  if(lastFrame===s.joints) return;
  lastFrame=s.joints;
  $('progress').value=s.progress;
  $('time').textContent=(s.progress*duration(score)).toFixed(2)+' / '+duration(score).toFixed(2)+' s';
  $('phase').textContent=names[s.phase];$('number').textContent='片段 '+(s.index+1)+' / '+score.steps.length;
  for(const id in metricNames) $(id).textContent=Math.round(s.angles[id])+'°';
  [...$('track').children].forEach((b,i)=>b.classList.toggle('current',i===s.index));
  if(mat){$('checks').textContent=s.check;return;}
  const {knee,hip}=s.joints.left;
  const drift=1000*Math.max(...['left','right'].flatMap(side=>
    ['heel','tip'].map(k=>s.joints[side][k].distanceTo(rest[side][k]))));
  $('checks').textContent=support?'脚尖位移 '+drift.toFixed(1)+' mm　髋部偏移 '+(s.alignment.offset*100).toFixed(1)+' cm':'足端位移 '+drift.toFixed(1)+' mm　髋膝高差 '+((hip.y-knee.y)*100).toFixed(1)+' cm';
}
refresh();

function stageMode(on){
  document.body.classList.toggle('tv',on);
  $('tv').textContent=on?'退出大屏':'大屏';
  $('tvName').hidden=!on;
  $('tvName').textContent=exercises[id]+'　';
}
$('tv').onclick=async()=>{
  const on=!document.body.classList.contains('tv');
  stageMode(on);
  if(!on&&document.fullscreenElement)await document.exitFullscreen();
  if(on)try{await document.documentElement.requestFullscreen?.();}catch{/* Keep focused layout in embedded browsers. */}
};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)stageMode(false);});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')stageMode(false);
  if(e.code==='Space'&&document.body.classList.contains('tv')&&!e.repeat){
    e.preventDefault();$('play').click();
  }
});
