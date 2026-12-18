import { TYPES, movementFacts, MOVEMENT_INTENSITIES, bowelState, hasBlood, mood } from './records.js';
export { TYPES };
export const VERSION = 1;
export const OPTIONS = {
  睡: {},
  食: {'清淡均衡': .8, '蔬果丰富': .5, '油重／甜饮': -1, '饮酒': -1.5, '夜宵': -1.5},
  动: {'中等强度': 0, '晒太阳': 0, '步数': 0},
  情: {'开心／放松': 1, '怒／郁': 0, '忧思': 0, '悲': 0, '惊恐': 0},
  便: {'顺畅': 1, '不畅': -1, '腹泻': -1.5},
};
const MOVEMENT_POINTS_PER_MINUTE={moderate:.05};
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Singapore', year:'numeric', month:'2-digit', day:'2-digit',
  hour:'2-digit', minute:'2-digit', hourCycle:'h23'
});
export function localTime(value) {
  const parts = Object.fromEntries(clock.formatToParts(new Date(value)).map(({type,value}) => [type,value]));
  return parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;
}
export function shift(day, delta) {
  const date = new Date(day+'T12:00:00Z');
  date.setUTCDate(date.getUTCDate()+delta);
  return date.toISOString().slice(0,10);
}
export function dayOf(value) {
  const local = localTime(value);
  const day = local.slice(0,10);
  return local.slice(11,13) < '04' ? shift(day,-1) : day;
}
const minutes = time => Number(time.slice(0,2))*60 + Number(time.slice(3));
const clockDistance = (a,b) => ((a-b+2160)%1440)-720;
export function contributions(entry, wakes = [], closed = false) {
  const {type,tags=[],start,end,severity,at} = entry;
  if (type === '睡') {
    const bed = start?minutes(start):NaN, wake = end?minutes(end):NaN;
    const duration = entry.sleepMinutes ?? (wake-bed+1440)%1440;
    const offset = clockDistance(bed, 23*60);
    const items = [];
    if (offset <= 0) items.push(['23:00 前入睡',3]);
    if (bed <= 60) items.push(['凌晨入睡',-1.5]);
    if (bed > 60 && bed < 720) items.push(['1 点后入睡',-3]);
    if (duration >= 420 && duration <= 510) items.push(['睡足 7–8.5 小时',2]);
    if (Number.isFinite(wake) && wakes.length >= 3) {
      const distance = Math.abs(wakes.reduce((sum, previous) => sum+clockDistance(wake,previous),0)/wakes.length);
      if (distance <= 30) items.push(['起床规律',1]);
      if (distance > 90) items.push(['起床时间波动',-1.5]);
    }
    return items;
  }
  if (type === '动') {
    const facts=movementFacts(entry);
    const rate=MOVEMENT_POINTS_PER_MINUTE[facts.intensity];
    if (rate!=null && Number.isFinite(facts.minutes)) return [[MOVEMENT_INTENSITIES[facts.intensity],facts.minutes*rate]];
    if (facts.kind==='sunlight' && Number.isFinite(facts.minutes)) return [['晒太阳',facts.minutes>=20?2.3:0]];
    if (facts.kind==='steps' && Number.isFinite(facts.steps)) return [['步数',facts.steps>10000?2.5:facts.steps>=6000?2:closed&&facts.steps<3000?-1:0]];
    return [];
  }
  if (type === '情') {
    const feeling=mood(entry);
    if(feeling==='positive')return [['开心／放松',1]];
    return feeling==='negative' && Number.isFinite(severity) ? [['负面感受',-severity]] : [];
  }
  if(type==='便'){
    const status=bowelState(entry);
    return Object.hasOwn(OPTIONS.便,status)?[[status,OPTIONS.便[status]]]:[];
  }
  if(type==='食'){
    const clock=localTime(at).slice(11);
    const late=clock>'21:00'||clock<'04:00';
    const parts=tags.filter(tag=>!['夜宵','油重','甜饮','油重／甜饮'].includes(tag))
      .map(tag=>[tag,OPTIONS.食[tag]??0]);
    const rich=tags.filter(tag=>['油重','甜饮','油重／甜饮'].includes(tag));
    if(rich.length)parts.push([rich.join('／'),OPTIONS.食['油重／甜饮']]);
    if(late&&((entry.foodObserved&&entry.mealTimeKnown!==false)||tags.includes('夜宵')))parts.push(['夜宵',OPTIONS.食.夜宵]);
    return parts;
  }
  return [];

}
export function settle(entries, today) {
  const groups = new Map();
  for (const entry of entries) {
    const day = dayOf(entry.at);
    if (day > today) continue;
    if (!groups.has(day)) groups.set(day,[]);
    groups.get(day).push(entry);
  }
  const first = [...groups.keys(),today].sort()[0];
  const days = new Map();
  let previous = 60;
  for (let day=first; day<=today; day=shift(day,1)) {
    const closed = day < today;
    const rows = (groups.get(day) ?? []).sort((a,b)=>a.at.localeCompare(b.at) || a.id.localeCompare(b.id));
    const latest = predicate => rows.findLast(predicate);
    const sleep = latest(e=>e.type==='睡');
    const bathroom = latest(e=>e.type==='便' && Object.hasOwn(OPTIONS.便,bowelState(e)));
    const steps = latest(e=>e.type==='动' && movementFacts(e).kind==='steps');
    const wakes = Array.from({length:7},(_,i)=>days.get(shift(day,-i-1))?.wake).filter(Number.isFinite);
    const lines = rows.map(e=>{
      const applies = (e.type!=='睡'||e===sleep) && (e.type!=='便'||e===bathroom) &&
        (e.type!=='动'||movementFacts(e).kind!=='steps'||e===steps);
      const parts = applies ? contributions(e,wakes,closed) : [];
      return {...e, parts, points:parts.reduce((n,[,p])=>n+p,0)};
    });
    const meals = new Set(rows.filter(e=>e.type==='食').map(e=>e.meal));
    if (closed && ['早','午','晚'].every(meal=>meals.has(meal))) {
      lines.push({type:'食', title:'三餐规律', points:1, source:'日结', confidence:'规则'});
    }
    const dimensions = Object.fromEntries(TYPES.map(type=>[type,0]));
    for(const line of lines)dimensions[line.type]+=line.points;
    const gain = lines.reduce((n,e)=>n+Math.max(0,e.points),0);
    const loss = lines.reduce((n,e)=>n+Math.min(0,e.points),0);
    const net = gain+loss;
    const score = clamp(previous*.9+6+net,0,100);
    days.set(day,{previous,score,gain,loss,net,lines,dimensions,wake:sleep?.end ? minutes(sleep.end) : null});
    previous = score;
  }
  return days;
}
export function reminder(entries,today) {
  const bowel=entries.filter(e=>e.type==='便');
  if(bowel.some(e=>dayOf(e.at)===today&&hasBlood(e)))return true;
  for(const [status,count] of [['腹泻',4],['不畅',6]]){
    if(bowel.some(e=>dayOf(e.at)===today&&bowelState(e)===status&&e.symptomDays>=count))return true;
    const recordedDays=new Set(bowel.filter(e=>bowelState(e)===status).map(e=>dayOf(e.at)));
    if([0,1].some(offset=>Array.from({length:count},(_,i)=>shift(today,-i-offset))
      .every(day=>recordedDays.has(day))))return true;
  }
  return false;
}
