import {channels,describe,getMotionHistory} from '../js/perception/motion-history.js';

const $=id=>document.getElementById(id);
const seconds=ms=>(ms/1000).toFixed(2)+' s';
export function observations(jump){
  const list=$('events');
  let selected=null,last=-Infinity;
  function reset(){
    selected=null;last=-Infinity;
    $('evidence').hidden=true;
    list.replaceChildren('试试单手抬起、屈肘或屈膝，动作变化会显示在这里。');
    list.scrollLeft=0;
  }
  reset();
  function update(history,force=false){
    const now=history.at(-1)?.t;
    if(!history.length||(!force&&now-last<300))return;
    last=now;
    const events=getMotionHistory(history.map(f=>f.state));
    if(!events.length){
      list.replaceChildren(history.at(-1).points?'等待清晰、持续的姿态变化…':'等待人体入镜…');
      return;
    }
    const buttons=events.map(event=>{
      const {title,magnitude}=describe(event);
      const b=document.createElement('button');
      const label=document.createElement('strong'),time=document.createElement('small'),amount=document.createElement('small');
      label.textContent=title;
      time.textContent=seconds(event.startMs)+' – '+seconds(event.endMs);
      amount.textContent=magnitude+(event.holdMs?' · 稳定 '+(event.holdMs/1000).toFixed(1)+' 秒':'');
      b.append(time,label,amount);
      b.setAttribute('aria-pressed',String(selected?.end===event.end&&selected.key===event.key));
      b.onclick=()=>{
        selected=event;
        if(!jump(event.end)){selected=null;update(history,true);return;}
        for(const item of list.children)item.setAttribute('aria-pressed',String(item===b));
      };
      return b;
    });
    list.replaceChildren(...buttons);
  }
  $('fromFrame').onclick=()=>jump(selected.start);
  $('toFrame').onclick=()=>jump(selected.end);
  function focus(frame,hasRig){
    $('evidence').hidden=!selected;
    if(!selected)return null;
    const {key,start,end}=selected;
    $('fromFrame').classList.toggle('active',frame.id===start);
    $('toFrame').classList.toggle('active',frame.id===end);
    const relevant=frame.id>=start&&frame.id<=end;
    $('focusText').textContent=describe(selected).title+' · '+seconds(frame.t)+' · 第 '+frame.id+' 帧'+
      (relevant?'':' · 片段外')+(hasRig?'':' · 3D 数据不足');
    return relevant?channels[key]:null;
  }
  function release(){
    selected=null;$('evidence').hidden=true;
    for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed','false');
  }
  return {update,reset,focus,release,selection:()=>selected};
}
export function highlight(ctx,p,ch){
  const {width:w,height:h}=ctx.canvas;
  const i=ch.ids.length===3?ch.ids[1]:ch.ids.at(-1);
  const targets=ch.side?[i]:ch.ids;
  ctx.save();
  ctx.strokeStyle='#f4ad26';ctx.fillStyle='#ffcf6166';ctx.lineWidth=w*.005;
  for(const id of targets){
    ctx.beginPath();ctx.arc(p[id].x*w,p[id].y*h,.02*w,0,2*Math.PI);ctx.fill();ctx.stroke();
  }
  ctx.restore();
}
