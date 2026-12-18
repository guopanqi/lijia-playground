import {simpleMealOperation} from './meal-intake.js';
import { RECORD_VERSION, movementFacts } from './records.js';
import {recordDescription} from './record-copy.js';
import {localTime,shift} from './rules.js?v=daily-totals';

const numerals='零一二三四五六七八九';
function number(word){
  if(!word)return undefined;
  if(/^\d+(\.\d+)?$/.test(word))return Number(word);
  const [whole,fraction]=word.replaceAll('两','二').split('点');
  const [tens,ones]=whole.split('十');
  const integer=ones===undefined?numerals.indexOf(whole):(tens?numerals.indexOf(tens):1)*10+(ones?numerals.indexOf(ones):0);
  return integer+(fraction?Number('0.'+[...fraction].map(d=>numerals.indexOf(d)).join('')):0);
}
const quantity='(\\d+(?:\\.\\d+)?|[零一二两三四五六七八九十点]+)';
const durationPattern=new RegExp(quantity+'\\s*分钟');
const distancePattern=new RegExp(quantity+'\\s*(公里|千米|米)');
const stepsPattern=new RegExp(quantity+'\\s*步');
const timePattern='(凌晨|早上|上午|中午|下午|傍晚|晚上|昨晚|夜里)?'+quantity+'(?::(\\d{2})|点(半|'+quantity+'分)?)';
const clockPattern=new RegExp(timePattern,'g');
function clockIn(text) {
  return [...text.matchAll(clockPattern)].flatMap(match=>{
    const [raw,period,hour,colon,spoken,minute]=match;
    let h=number(hour);
    const m=colon?Number(colon):spoken==='半'?30:number(minute)??0;
    if(/晚上|昨晚|夜里|凌晨/.test(period??'')&&h===12)h=0;
    if(/下午|傍晚|晚上|昨晚|夜里/.test(period??'')&&h>=6&&h<12)h+=12;
    if(period==='中午'&&h<12)h+=12;
    if(!Number.isInteger(h)||h<0||h>23||m<0||m>59)return [];
    return [{time:String(h).padStart(2,'0')+':'+String(m).padStart(2,'0'),end:match.index+raw.length}];
  });
}
export function statedWakeTime(text) {
  return clockIn(text).find(clock=>
    /^(?:才|就|左右)?(?:起床|醒来|起|醒)/.test(text.slice(clock.end).trim()))?.time;
}
function hoursMinutes(text){
  const h=number(text.match(new RegExp(quantity+'\\s*(?:个)?小时'))?.[1]);
  const m=number(text.match(durationPattern)?.[1]);
  if(h!=null||m!=null)return (h??0)*60+(m??0);
  return /半[个個]?小时/.test(text)?30:undefined;
}
function occurrence(at,time,previousDay=false){
  if(!time)return at;
  const local=localTime(at);
  const day=local.slice(0,10);
  const date=previousDay||time>local.slice(11)?shift(day,-1):day;
  return new Date(date+'T'+time+'+08:00').toISOString();
}
function sleepFields(text,at){
  const clocks=clockIn(text);
  const after=clock=>text.slice(clock.end).replace(/^[\s，,]+/,'');
  const start=clocks.find(clock=>/^(?:才|就|左右)?(?:入睡|睡下|睡了|睡的|睡着|睡)/.test(after(clock)))?.time;
  const end=statedWakeTime(text);
  const actual=text.match(/(?:实际|实睡|一共|总共|只)(?:睡了?|有)?([^，。；]*)/);
  const sleepMinutes=actual?hoursMinutes(actual[1]):clocks.length===0?hoursMinutes(text):undefined;
  if(!start&&!end&&sleepMinutes==null)return null;
  return {type:'睡',title:'昨夜睡眠',start,end,sleepMinutes,at:occurrence(at,end??start,!end&&/昨晚/.test(text))};
}
function movementFrom(text){
  const minutes=/半[个個]?小时/.test(text)?30:number(text.match(durationPattern)?.[1]);
  const title=/晒[^，。；]{0,20}太阳|日照/.test(text)?'晒太阳':
    /跑步|跑[了个一两三四五六七八九十\d]|是跑/.test(text)?'跑步':
    /快走/.test(text)?'快走':/散步|走的|走了/.test(text)?'步行':
    /骑车|骑行/.test(text)?'骑行':/游泳/.test(text)?'游泳':
    stepsPattern.test(text)?'步数':/运动|锻炼/.test(text)?'运动':undefined;
  const intensity=/高强度/.test(text)?'vigorous':/低强度|轻度运动/.test(text)?'light':
    /中等强度|快走/.test(text)?'moderate':undefined;
  const hasDistance=distancePattern.test(text);
  if(title||intensity||hasDistance||minutes!=null)return {title,minutes,intensity,hasDistance};
  return null;
}
function movementFields(title,description,minutes,intensity) {
  return {title,description,movement:{minutes,intensity},tags:[]};
}
function correction(text,drafts){
  const end=statedWakeTime(text);
  const sleep=drafts.at(-1);
  if(end&&sleep?.type==='睡'&&!/入睡|睡了|睡的/.test(text))return {id:sleep.id,fields:{end}};
  const move=movementFrom(text);
  const activity=drafts.findLast(e=>e.type==='动');
  if(activity&&move&&
     (/其实|刚才那|改成|说错|应该是/.test(text)||(drafts.at(-1)===activity&&!move.title&&move.minutes!=null&&!move.hasDistance))){
    const prior=movementFacts(activity);
    const intensity=move.intensity??(!move.title||move.title===activity.title?prior.intensity:undefined);
    const description=[recordDescription(activity),text].filter(Boolean).join('\n');
    return {id:activity.id,fields:movementFields(move.title||activity.title,description,move.minutes??prior.minutes,intensity)};
  }
  const severity=text.match(/情绪.{0,5}([轻中重])度/);
  const emotion=severity&&drafts.findLast(e=>e.type==='情');
  if(emotion)return {id:emotion.id,fields:{feeling:'negative',severity:'轻中重'.indexOf(severity[1])+1}};
  const omitted=text.match(/(?:没吃|没有吃)([^，。,. ]+)/);
  const meal=omitted&&drafts.findLast(e=>e.type==='食'&&(e.title.includes(omitted[1])||recordDescription(e).includes(omitted[1])));
  if(meal)return {id:meal.id,fields:{title:meal.title.replace(omitted[1],'').replace(/[、，, ]+$/,'')||'饮食记录'}};
  return null;
}

// Match complete retractions only. Clauses that add or change details still go through intake.
export function draftRetraction(text,drafts,at) {
  const statement=text.trim().replace(/[。！!]+$/u,'').replace(/^(?:不对|我说错了|刚才说错了)[，,。\s]+/u,'');
  if(/^(?:刚才|上一)(?:那|一)?(?:条|张)(?:卡片|记录)?(?:删掉|删除|不用记|不算了)$/u.test(statement)){
    const last=drafts.at(-1);
    return last?[{kind:'delete',id:last.id}]:[];
  }
  const denied=statement.match(/^(今天|昨天|刚才)?(?:其实)?(?:没有|没|并未)(?:去)?(跑步|跑|运动|锻炼|快走|散步|游泳|骑车|骑行|晒太阳|吃早餐|吃早饭|吃午餐|吃午饭|吃晚餐|吃晚饭)(?:了|过)?$/u);
  if(!denied)return null;
  const [,when,activity]=denied;
  const expectedDay=shift(localTime(at).slice(0,10),when==='昨天'?-1:0);
  const movementTitle=movementFrom(activity)?.title??(activity==='跑'?'跑步':activity==='散步'?'步行':undefined);
  const meal={吃早餐:'早',吃早饭:'早',吃午餐:'午',吃午饭:'午',吃晚餐:'晚',吃晚饭:'晚'}[activity];
  const matches=drafts.filter(entry=>
    (!(when==='今天'||when==='昨天')||localTime(entry.at).slice(0,10)===expectedDay)&&
    (meal?entry.type==='食'&&entry.meal===meal:entry.type==='动'&&entry.title===movementTitle));
  return matches.length===1?[{kind:'delete',id:matches[0].id}]:[];
}

export function interpretIntake(text,drafts,source,at,makeId) {
  const retraction=draftRetraction(text,drafts,at);
  if(retraction)return retraction;
  const changes=[];
  let current=[...drafts];
  for(const phrase of text.split(/[。；;！!\n]+|[，,](?=还晒|然后|接着|还跑|中午吃|晚上吃)/u)){
    const title=phrase.trim();
    if(!title)continue;
    const retraction=draftRetraction(title,current,at);
    if(retraction){
      for(const change of retraction){
        const created=changes.findIndex(item=>item.entry?.id===change.id);
        if(created<0)changes.push(change);
        else changes.splice(created,1);
        current=current.filter(entry=>entry.id!==change.id);
      }
      continue;
    }
    const mealChange=simpleMealOperation(title,current);
    if(mealChange){
      if(mealChange.action==='create'){
        const entry={id:makeId(),type:'食',at,tags:[],source,confidence:'待核对',recordVersion:RECORD_VERSION,
          original:title,foodObserved:true,mealTimeKnown:false,...mealChange.fields};
        changes.push({kind:'create',entry});
        current.push(entry);
      }else{
        changes.push({kind:'update',id:mealChange.targetId,fields:mealChange.fields,original:title});
        current=current.map(entry=>entry.id===mealChange.targetId?{...entry,...mealChange.fields}:entry);
      }
      continue;
    }
    const update=correction(title,current);
    if(update){
      if(update.fields.end&&!update.fields.at)update.fields.at=occurrence(at,update.fields.end);
      if(update.fields.description===undefined){
        const previous=current.find(entry=>entry.id===update.id);
        update.fields.description=[recordDescription(previous),title].filter(Boolean).join('\n');
      }
      changes.push({kind:'update',...update,original:title});
      current=current.map(entry=>entry.id===update.id?{...entry,...update.fields}:entry);
      continue;
    }
    const movement=movementFrom(title);
    const entry={id:makeId(),at,title:title.slice(0,100),description:title,original:title,tags:[],source,confidence:'待核对',recordVersion:RECORD_VERSION};
    const sleep=/入睡|睡眠|睡了|睡的|睡着|昨晚.*睡|[点\d]睡|起床/.test(title)?sleepFields(title,at):null;
    if(sleep){
      Object.assign(entry,sleep);
    }else if(/排便|腹泻|便秘|便血|拉肚子/.test(title)){
      const bowelStatus=/腹泻|拉肚子/.test(title)?'腹泻':/便秘|不畅|不顺/.test(title)?'不畅':
        /(?:没有|没|未)排便/.test(title)?'未排便':/顺畅|很顺|挺顺/.test(title)?'顺畅':undefined;
      const bloodPresent=/便血/.test(title)&&!/没有便血|没便血|无便血/.test(title);
      const symptomDays=number(title.match(new RegExp('(?:连续|持续|已经)?(?:第)?'+quantity+'\\s*天'))?.[1]);
      Object.assign(entry,{type:'便',title:bowelStatus==='顺畅'?'排便顺畅':bowelStatus==='不畅'?'排便不畅':bowelStatus|| (bloodPresent?'便血':'排便记录'),
        bowelStatus,bloodPresent,symptomDays});
    } else if (movement && !/午饭|午餐|晚饭|晚餐|早餐|感觉很放松/.test(title)) {
      Object.assign(entry,{type:'动'},movementFields(movement.title||'运动',title,movement.minutes,movement.intensity));
    } else if (/情绪|开心|放松|生气|怒|被.*骂|难过|担心|害怕|焦虑|惊恐/.test(title)) {
      const positive=/开心|放松/.test(title)&&!/不开心|不放松/.test(title);
      const negative=/生气|怒|被.*骂|难过|担心|害怕|焦虑|惊恐|不开心/.test(title);
      const feeling=positive?'positive':negative?'negative':'';
      const severity=/重度/.test(title)?3:/中度/.test(title)?2:/轻度|有点/.test(title)?1:undefined;
      const summary=positive?(/放松/.test(title)?'放松':'开心'):/生气|怒|被.*骂/.test(title)?(severity===1?'有点生气':'生气'):
        /难过/.test(title)?'难过':/担心|焦虑/.test(title)?'担心':/害怕|惊恐/.test(title)?'害怕':'情绪记录';
      Object.assign(entry,{type:'情',title:summary,feeling,severity});
    } else {
      const tags=[];
      if(/清淡|均衡/.test(title)) tags.push('清淡均衡');
      if(/蔬果丰富/.test(title)) tags.push('蔬果丰富');
      if(/油重|油腻|有点油|很油|太油/.test(title)) tags.push('油重');
      if(/甜饮|甜奶茶|有糖/.test(title)) tags.push('甜饮');
      if(/饮酒|喝酒/.test(title)) tags.push('饮酒');
      const meal=/早饭|早餐/.test(title)?'早':/午餐|午饭|中午/.test(title)?'午':/晚餐|晚饭/.test(title)?'晚':/夜宵|加餐/.test(title)?'加餐':undefined;
      const label={早:'早餐',午:'午餐',晚:'晚餐',加餐:'加餐'}[meal];
      const foodObserved=Boolean(meal)||/吃|喝|饮|餐|饭/.test(title);
      const intake=title.match(/(吃|喝)(?:了)?([^，、。；]+)/);
      const dish=intake?.[2]?.replace(/^(?:半|一|两|二|三|[0-9]+)(?:杯|碗|盘|份|个|顿)/,'');
      const clock=clockIn(title)[0]?.time;
      Object.assign(entry,{type:'食',title:label?[label,dish].filter(Boolean).join(' · '):dish?intake[1]+'了'+dish:'饮食记录',tags,meal,foodObserved,
        mealTimeKnown:Boolean(clock)||!meal||meal==='加餐',at:occurrence(at,clock,/昨天|昨晚/.test(title))});
    }

    entry.tags=entry.tags.filter(Boolean);
    changes.push({kind:'create',entry});
    current.push(entry);
  }
  return changes;
}
