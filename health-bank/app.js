import {downloadBackup,mergeBackup} from './backup.js';
import {cloudIntakeAvailable, summarizeWithCloud, interpretWithCloud, interpretPhotoWithCloud, openCloudVoice} from './cloud-voice.js?v=summary';
import {createIntakeQueue} from './intake-queue.js';
import {intradayScores, matchTrendPoints} from './trend.js';
import {recordDescription, estimatedBedtime} from './record-copy.js';
import {interpretIntake, draftRetraction} from './intake.js';
import {MOVEMENT_INTENSITIES, movementFacts, RECORD_VERSION, MEALS, FOOD_TRAITS, MOODS, BOWEL_STATES, mood, bowelState, hasBlood} from './records.js';
import { TYPES, VERSION, dayOf, shift, localTime, settle, reminder, contributions } from './rules.js?v=daily-totals';

import { summarize, summaryPayload, demoEntries, demoSummary } from './summary.js?v=focus';
import {summaryIcons} from './summary-icons.js';

const app = document.querySelector('#app');
const key = 'qixue-ledger-v1';
const read = () => JSON.parse(localStorage.getItem(key) || '[]');
let entries = read(), drafts = [], edit = null, notice = '', transcript = '', revisedCount = 0, removedCount = 0;
let recordMode='voice', recordReply='', recordPhoto='', photoRequest=0, cameraStream=null, cameraError='', cameraStarting=false;
let detail = null;
let recordOverlay = null, recordBaseEntries = null;
const nav = document.querySelector('nav');
const slideTiming = {duration:320,easing:'cubic-bezier(.22,.7,.28,1)'};

let period = 7, selectedDay = null, listening = false, recognizer = null;
let voiceStarting=false, finishing=false, cloudEnabled=false, liveText='', intakeSession=0;
const cloudStatus=cloudIntakeAvailable().then(enabled=>{cloudEnabled=enabled;return enabled;});
const intakeQueue=createIntakeQueue();
const signed = n => Math.abs(n)<.00001 ? '0.0' : (n<0?'−':'+')+(Math.round((Math.abs(n)+1e-9)*10)/10).toFixed(1);
const amount = n => '<span class="'+(n<0?'loss':n>0?'gain':'muted')+'">'+signed(n)+'</span>';
const escape = value => String(value ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state = n => n>=85?'充盈':n>=70?'饱满':n>=55?'平和':n>=40?'虚浮':'亏耗';
const shortDate = d => d.slice(5).replace('-',' 月 ')+' 日';
const now = () => new Date().toISOString();
const hashPage = () => location.hash.slice(1).split('?')[0];
const hashParam = name => new URLSearchParams(location.hash.split('?')[1]||'').get(name);
const page = () => ['record','ledger','why','summary'].includes(hashPage()) ? hashPage() : 'today';
function save(next) {
  try { localStorage.setItem(key,JSON.stringify(next)); entries=next; return true; }
  catch { notice='本机存储暂不可用，请保留当前页面后重试。'; return false; }
}
function row(e, draft = false) {
  const time = e.at ? localTime(e.at).slice(11) : '';
  const movement=e.type==='动' && e.id ? movementFacts(e) : null;
  const description=!draft && e.description ? '<small class="record-description">'+escape(e.description)+'</small>' : '';
  const tags = [
    ...(movement && !movement.kind ? [movement.minutes==null?'':movement.minutes+' 分钟',MOVEMENT_INTENSITIES[movement.intensity]] : e.tags ?? []),
    e.type==='食' ? MEALS[e.meal] : '',
    e.type==='情' && e.feeling!==undefined ? MOODS[e.feeling] : '',
    e.type==='情' && mood(e)==='negative' ? ['轻度','中度','重度'][e.severity-1] : '',
    e.type==='睡' ? (e.start?e.start+' 入睡':estimatedBedtime(e)?'约 '+estimatedBedtime(e)+' 入睡':'') : '',
    e.type==='睡' && e.end ? e.end+' 起床' : '',
    e.type==='睡' && e.sleepMinutes!=null ? '实睡 '+e.sleepMinutes+' 分钟' : '',
    e.type==='便' && e.bowelStatus!==undefined ? bowelState(e) : '',
    e.type==='便' && e.bloodPresent ? '便血' : '',
  ].filter(Boolean);
  const points = draft ? contributions(e).reduce((sum,[,value])=>sum+value,0) : e.points;
  const revised = draft && e.revised;
  const score = points ? amount(points)+'<small>'+(points<0?'耗':'养')+(revised?' · 已改':'')+'</small>' : '<span class="muted">—</span>';
  const heading = '<span class="stamp">'+e.type+'</span><span class="line-body"><strong>'+escape(e.title)+'</strong>'+description;
  const action = e.id ? ' data-edit="'+escape(e.id)+'"' : '';
  if (draft) {
    const old = revised && Number.isFinite(e.oldPoints) && points!==e.oldPoints ? '<del>'+signed(e.oldPoints)+'</del> ' : '';
    return '<button class="draft-card draft-body'+(revised?' revised':'')+'"'+action+'>'+heading+
      '<span class="tags">'+(tags.map(tag=>'<span>'+escape(tag)+'</span>').join(''))+'</span></span><span class="points">'+old+score+'</span></button>';
  }
  const tag = e.id ? 'button' : 'div';
  return '<'+tag+' class="line"'+action+'>'+heading+
    '<small>'+escape([time,...tags].filter(Boolean).join(' · '))+'</small></span><span class="points">'+score+'</span></'+tag+'>';
}
function home(day,calc) {
  const hour=Number(localTime(now()).slice(11,13));
  const branch='子丑寅卯辰巳午未申酉戌亥'[Math.floor((hour+1)/2)%12];
  const label=state(calc.score);
  const [lunarMonth,lunarDay]=new Intl.DateTimeFormat('zh-CN-u-ca-chinese',{timeZone:'Asia/Singapore',month:'long',day:'numeric'})
    .formatToParts(new Date(day+'T12:00:00+08:00')).filter(part=>['month','day'].includes(part.type)).map(part=>part.value);
  const digits='〇一二三四五六七八九';
  const n=Number(lunarDay);
  const lunar=lunarMonth+(n<10?'初'+digits[n]:n===10?'初十':n<20?'十'+digits[n-10]:n===20?'二十':n<30?'廿'+digits[n-20]:'三十');
  const parts=calc.lines.flatMap(line=>line.parts??[]);
  const suggestions=[];
  if(reminder(entries,day))suggestions.push(['便','建议就医','']);
  if(parts.some(([name,points])=>points<0&&name.includes('入睡')))
    suggestions.push(['睡','今晚可以把休息时间往前挪一点。','昨夜记录了较晚的入睡时间']);
  if(parts.some(([name,points])=>name==='负面感受'&&points<=-2))
    suggestions.push(['情','如果那件事还在影响你，可以先离开当前情境，给自己几分钟缓一缓。','今天记录了一次较强的负面感受']);
  return '<header><div><h1>'+branch+'时</h1><span class="date">'+shortDate(day)+' · '+lunar+'</span></div></header>'+
    '<section class="hero"><button type="button" class="orb-link" data-orb aria-label="气血 '+calc.score.toFixed(1)+'"><div class="orb" aria-hidden="true" style="--warmth:'+Math.round(Math.min(1,Math.max(0,(calc.score-36)/26))*100)+'%;--presence:'+(0.62+calc.score*.003)+'"><div class="halo"></div><div class="ember"></div><div class="mist"></div></div></button>'+
    '<div class="state">'+label+'</div><span class="explain">气血 <b>'+calc.score.toFixed(1)+'</b></span>'+
    '<a class="pill" href="#ledger">今日　养 '+amount(calc.gain)+'　耗 '+amount(calc.loss)+' <span aria-hidden="true">›</span></a><a class="pill summary-link" href="#summary">今日小结 <span aria-hidden="true">›</span></a></section>'+
    '<div class="moment"><span>今日宜</span><p>'+({便:'有关排便的记录需要留意。',睡:'今晚可以早一点休息。',情:'给自己留片刻安静。'}[suggestions[0]?.[0]]??'规律饮食，适量活动。')+'</p></div>'+
    (suggestions.length?'<section class="suggestions"><div class="advice-heading"><h2>今日建议</h2><small>'+('一二三'[suggestions.length-1])+'则</small></div>'+
      suggestions.map(([type,title,sub])=>'<div class="suggestion"><span>'+type+'</span><div>'+title+(sub?'<small>'+sub+'</small>':'')+'</div></div>').join('')+'</section>':'');
}
function why(day,calc,days) {
  const detail = type => calc.lines.filter(e=>e.type===type && e.points && e.id).map(e=>e.tags.filter(Boolean)[0]||e.parts.at(0)?.[0]||e.title)[0]||'';
  const focusDim=hashParam('dim');
  const previous=calc.previous*.9;
  const subtotal=previous+6+calc.net;
  const values=[['昨日留存',previous,calc.previous.toFixed(1)+' × 0.9'],['回归基线',6,'向 60 回落'],
    ...TYPES.map(t=>[t,calc.dimensions[t],detail(t)]),['区间调整',calc.score-subtotal,'']].filter(([label,n])=>label!=='区间调整'||Math.abs(n)>1e-7);
  let cursor=0;
  const segments=values.map(([label,n,note],i)=>{
    const start=cursor;
    cursor=i===0?n:cursor+n;
    return {label,n,note,start:i===0?60:start,end:cursor,kind:i===0?'retained':i===1?'basis':n<0?'cool':''};
  });
  segments.push({label:'今日气血',n:calc.score,note:'',start:60,end:calc.score,kind:'final'});
  const left=Math.min(60,...segments.slice(1).flatMap(e=>[e.start,e.end]));
  const scale=Math.max(20,Math.max(60,...segments.flatMap(e=>[e.start,e.end]))-left);
  const recent=Array.from({length:7},(_,i)=>days.get(shift(day,-i))).filter(Boolean).flatMap(e=>e.lines);
  const totals=new Map();
  for(const e of recent) {
    if(!e.id||!e.points) continue;
    const tag=e.tags.filter(Boolean)[0]||e.parts[0]?.[0]||e.type;
    totals.set(tag,(totals.get(tag)||0)+e.points);
  }
  const ordered=[...totals].sort((a,b)=>b[1]-a[1]);
  const extremes=[ordered.find(e=>e[1]>0),[...ordered].reverse().find(e=>e[1]<0)];
  const strongest=[...TYPES].sort((a,b)=>calc.dimensions[b]-calc.dimensions[a]);
  const high=strongest[0], low=strongest.at(-1);
  const summary=[calc.dimensions[high]>0?'今日「'+high+'」是最大的进项。':'',calc.dimensions[low]<0?'今日「'+low+'」耗 '+signed(calc.dimensions[low])+'。':''].join('')||'今日的养与耗相抵后，气血会随账本记录变化。';
  return '<header class="folio"><a class="back" href="#today" aria-label="返回">'+backIcon+'</a><h1>察其所以</h1><span></span></header>'+
    '<div class="formula"><span>今日气血是怎么来的</span><small>公式：昨日 × 0.9 + 6 + 今日净值</small></div><div class="breakdown">'+segments.map(({label,n,note,start,end,kind})=>
    '<div class="break-row '+kind+(label===focusDim?' focus':'')+'"><div>'+label+(note?'<small>'+escape(note)+'</small>':'')+'</div><span class="bar" aria-hidden="true"><i class="'+kind+'" style="--offset:'+(Math.min(start,end)-left)/scale*100+'%;--fill:'+Math.abs(end-start)/scale*100+'%"></i></span>'+(['retained','final'].includes(kind)?'<span>'+n.toFixed(1)+'</span>':amount(n))+'</div>').join('')+
    '</div><small class="axis-note">横轴以 60 为基线，仅示意各项的相对长短</small><section class="why-note"><h2>察其所以</h2><p>'+summary+'</p></section>'+
    '<div class="week-extremes">'+extremes.map((e,i)=>'<div><small>近七日最大'+(i?'亏空':'进项')+'</small><p>'+(e?escape(e[0])+' '+amount(e[1]):'—')+'</p></div>').join('')+'</div>';
}
const summaryPending=new Set();
let summaryResult=null, failedSummary=null;
function summaryAI(day,payload) {
  const text=JSON.stringify(payload);
  let hash=0;
  for(const ch of text)hash=(hash*31+ch.charCodeAt(0))|0;
  const cacheKey='qixue-summary-v2-'+day+'-'+hash;
  if(summaryResult?.key===cacheKey)return {data:summaryResult.data};
  if(failedSummary===cacheKey)return {failed:true};
  try{const cached=JSON.parse(localStorage.getItem(cacheKey)||'null');if(cached)return {data:cached};}catch{}
  if(!cloudEnabled||summaryPending.has(cacheKey))return {pending:summaryPending.has(cacheKey)};
  summaryPending.add(cacheKey);
  summarizeWithCloud(payload).then(data=>{
    summaryResult={key:cacheKey,data};
    try{
      Object.keys(localStorage).filter(k=>k.startsWith('qixue-summary-')&&k!==cacheKey).forEach(k=>localStorage.removeItem(k));
      localStorage.setItem(cacheKey,JSON.stringify(data));
    }catch{}
  }).catch(()=>{failedSummary=cacheKey;}).finally(()=>{summaryPending.delete(cacheKey);if(page()==='summary'&&!detail)render();});
  return {pending:true};
}
function summaryPage(today,calc,days) {
  const demo=hashParam('demo')!==null;
  const list=demo?demoEntries(today):entries;
  const view=demo?settle(list,today):days;
  const c=view.get(today)||calc;
  const hasRecords=c.lines.some(e=>e.id);
  let ai=demo?demoSummary:null, note=demo?'示例数据 · 不会写入账本':'';
  if(!demo&&hasRecords){
    const result=summaryAI(today,summaryPayload(today,c,state(c.score),localTime));
    ai=result.data??null;
    note=ai?'AI 小结 · 仅供生活参考':result.pending?'小结生成中…':result.failed?'暂时无法生成 AI 小结，已显示本地小结。 <button data-summary-retry>重试</button>':'';
  }
  const s=summarize(today,c,ai);
  const weekday='日一二三四五六'[new Date(today+'T12:00:00Z').getUTCDay()];
  const title=!hasRecords?'从一笔开始。':c.gain+c.loss<0?'今天，慢一点。':'今天，辛苦了。';
  const key=today+(demo?'-demo':'');
  const previous=app.querySelector('.summary [data-day="'+key+'"]')?.parentElement;
  const tasks=s.todos.map(t=>{
    const checked=previous?.querySelector('input[data-task="'+t.type+'"]')?.checked;
    return '<label><input type="checkbox" data-task="'+t.type+'"'+(checked?' checked':'')+'><span>'+escape(t.text)+'</span></label>';
  });
  const count=previous?.querySelectorAll('[data-task]:checked').length||0;
  const card=d=>{
    const open=previous?.querySelector('details[data-dim="'+d.type+'"]')?.open;
    const link=demo?'':'<a href="#why?dim='+encodeURIComponent(d.type)+'">查看'+d.name+'计分 ›</a>';
    return '<details class="dim-card '+d.status+'" data-dim="'+d.type+'"'+(open?' open':'')+'>'+
      '<summary>'+summaryIcons[d.type]+'<b>'+d.name+'</b><strong>'+(d.recorded?signed(d.total):'未记')+'</strong>'+summaryIcons.more+
      '<span class="fact">'+escape(d.fact)+'</span></summary>'+
      '<p class="advice">'+escape(d.advice)+'</p>'+link+'</details>';
  };
  return '<header class="sum-bar" data-day="'+key+'"><a class="back" href="'+(demo?'#summary':'#today')+'" aria-label="返回">'+backIcon+'</a>'+
    '<b>今日小结</b><time datetime="'+today+'">'+shortDate(today)+'　星期'+weekday+'</time></header>'+
    '<section class="lead"><div class="sun"><strong>'+c.score.toFixed(1)+'</strong>气 血</div>'+
    '<h1>'+title+'</h1><p>'+escape(s.verdict)+'</p></section>'+
    (tasks.length?'<section class="todo"><h2>明日三件事<small aria-live="polite">'+count+' / '+tasks.length+'</small></h2>'+tasks.join('')+'</section>':'')+
    '<h2>今日五项<small>点开看建议</small></h2><section class="dims">'+s.dims.map(card).join('')+'</section>'+
    '<section class="money"><div><b>今日存款</b><strong>'+signed(c.gain)+'</strong><p>'+escape(s.saved)+'</p></div>'+
    '<div><b>今日消耗</b><strong>'+signed(c.loss)+'</strong><p>'+escape(s.spent)+'</p></div></section>'+
    (note?'<small class="ai-note" role="status">'+note+'</small>':'')+
    (demo?'<a class="sum-cta" href="#summary">返回我的小结</a>':(hasRecords?'':'<p class="muted sum-empty">还没有记录。</p>')+
      '<a class="sum-cta" href="#summary?demo">查看示例小结</a><a class="sum-cta quiet" href="#why">察其所以 · 看分数怎么算出来 ›</a>');
}

app.addEventListener('change',event=>{
  if(!event.target.matches('[data-task]'))return;
  const todo=event.target.closest('.todo');
  todo.querySelector('small').textContent=todo.querySelectorAll(':checked').length+' / '+todo.querySelectorAll('input').length;
});

const backIcon='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const closeIcon='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>';
function ledgerChart(today,days) {
  const day=selectedDay||today;
  const calc=days.get(day)||settle([],day).get(day);
  const isDay=period===1;
  const dates=isDay?[]:Array.from({length:period},(_,i)=>shift(today,i-period+1));
  const daily=isDay?intradayScores(calc,localTime(now()),localTime):null;
  const series=daily?.points??dates.map((date,i)=>({date,minute:i*1440/(dates.length-1),score:days.get(date)?.score??60}));
  const topScale=48/Math.max(16,...series.map(point=>point.score-60));
  const bottomScale=28/Math.max(9,...series.map(point=>60-point.score));
  const plot=({minute,score})=>[14+minute*292/1440,72-(score-60)*(score<60?bottomScale:topScale)];
  const nodes=series.map(plot);
  const [selectedX,selectedY]=isDay?nodes.at(-1):nodes[dates.indexOf(day)]??nodes.at(-1);
  const dots=(daily?daily.markers.map(plot):nodes).filter(([x,y])=>x!==selectedX||y!==selectedY);
  const axis=isDay?'<div class="chart-dates day-axis">'+['04:00','10:00','16:00','22:00','次日 04:00'].map(label=>'<span>'+label+'</span>').join('')+'</div>':
    '<div class="chart-dates '+(period===30?'month':'')+'">'+dates.map((d,i)=>{
      return '<button style="--chart-x:'+nodes[i][0]/342*100+'%" data-day="'+d+'" aria-label="'+shortDate(d)+'" aria-pressed="'+(d===day)+'">'+
        '<span aria-hidden="true">'+d.slice(-2)+'</span></button>';
    }).join('')+'</div>';
  const chart='<svg class="trend-chart" viewBox="0 0 342 126" role="img" aria-label="'+(isDay?'今日气血，按发生时间记录，从凌晨 4 点起':'气血趋势，虚线为基线 60')+'">'+
    '<line x1="0" y1="72" x2="342" y2="72" stroke="#b9a58e" stroke-dasharray="4 4"/><text x="340" y="88" text-anchor="end">基线 60</text>'+
    '<polyline points="'+trendPointList(nodes)+'" fill="none" stroke="#2a2622" stroke-width="1.6"/><g class="trend-markers">'+
    dots.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3.2"/>').join('')+
    '<circle cx="'+selectedX+'" cy="'+selectedY+'" r="5.5" class="chosen"/><text class="chart-value" x="'+selectedX+'" y="'+Math.max(13,selectedY-12)+'" text-anchor="middle">'+calc.score.toFixed(1)+'</text></g></svg>';
  return '<div><span>气血 · '+(period===1?'今日':period===7?'近七日':'近三十日')+'</span><small>'+(day===today?'今日':shortDate(day))+' '+calc.score.toFixed(1)+'</small></div>'+chart+axis;
}
function ledgerLines(day,today,calc) {
  return '<div class="section-head"><h2>'+(day===today?'今日':shortDate(day))+'流水</h2><span>净 '+amount(calc.net)+'</span></div>'+
    (calc.lines.length?[...calc.lines].reverse().map(e=>row(e)).join(''):'<div class="empty"><p>这一日暂无流水。</p></div>');
}
function ledger(today,days) {
  const day=selectedDay||today;
  const calc=days.get(day)||settle([],day).get(day);
  return '<header><h1>察</h1><div class="tabs" aria-label="时间范围">'+[[1,'日'],[7,'周'],[30,'月']].map(([n,label])=>'<button data-period="'+n+'" aria-pressed="'+(period===n)+'">'+label+(period===n?'<span class="selection-mark" aria-hidden="true"></span>':'')+'</button>').join('')+'</div></header>'+
    '<section class="trend">'+ledgerChart(today,days)+'</section><div class="ledger-lines">'+ledgerLines(day,today,calc)+'</div>'+
    '<details class="backup"><summary>本机账本备份</summary><p>记录只保存在当前浏览器。换网址或设备时，请先导出，再到新页面导入。备份含个人记录，请妥善保管。</p>'+
    '<button data-export>导出备份</button><button data-import>导入备份</button><input type="file" accept=".json" hidden data-backup></details>';
}
function changeLedgerRange(button) {
  const {period:nextPeriod,day:date}=button.dataset;
  const previousPeriod=period;
  const today=dayOf(now());
  const previousDay=selectedDay||today;
  if(nextPeriod) {
    if(period===Number(nextPeriod))return;
    period=Number(nextPeriod);
    selectedDay=null;
    const oldTab=app.querySelector('[data-period][aria-pressed=true]');
    const mark=oldTab.querySelector('.selection-mark');
    const distance=oldTab.offsetLeft-button.offsetLeft;
    oldTab.setAttribute('aria-pressed','false');
    button.setAttribute('aria-pressed','true');
    button.append(mark);
    moveIndicator(mark,button,distance);
  } else {
    if(date===previousDay)return;
    selectedDay=date;
  }
  const day=selectedDay||today;
  const days=settle(entries,today);
  const trend=app.querySelector('.trend');
  const points=trend.querySelector('polyline').getAttribute('points');
  const axis=trend.querySelector('.chart-dates');
  const restoreDateFocus=axis.contains(document.activeElement);
  trend.innerHTML=ledgerChart(today,days);
  const newAxis=trend.querySelector('.chart-dates');
  if(nextPeriod)animateTrend(points,axis,period>previousPeriod);
  if(period===30&&nextPeriod){
    const selected=newAxis.querySelector('[aria-pressed=true]');
    if(selected)newAxis.scrollLeft=Math.max(0,selected.offsetLeft-newAxis.clientWidth+selected.offsetWidth);
  }
  if(restoreDateFocus)newAxis.querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
  if(day!==previousDay)app.querySelector('.ledger-lines').innerHTML=ledgerLines(day,today,days.get(day)||settle([],day).get(day));
}
function recordOrigin() {
  const origin=history.state?.recordOrigin;
  return ['today','ledger','why'].includes(origin?.page) ? origin : null;
}
function dismissRecord() {
  if(recordOrigin()) history.back();
  else location.replace('#today');
}
const cameraIcon='<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>';
const keyboardIcon='<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>';
const microphoneIcon='<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>';
const albumIcon='<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-8 8"/>';
const icon=path=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+path+'</svg>';
const grip='<span></span>';
function record() {
  const photo=recordMode==='photo', typing=recordMode==='text';
  const estimates=drafts.flatMap(e=>contributions(e).map(([,value])=>value));
  const gain=estimates.filter(x=>x>0).reduce((a,b)=>a+b,0);
  const loss=estimates.filter(x=>x<0).reduce((a,b)=>a+b,0);
  const total='本次　养 '+amount(gain)+'　耗 '+amount(loss);
  const initial=!transcript&&!recordReply&&!drafts.length;
  const response=recordReply||(drafts.length?'记下了 '+drafts.length+' 笔。':notice?'想记什么，也可以直接打字。':'我在听。想记什么，直接说，或发一张图。');
  const side=(mode,label,path)=>'<button type="button" class="record-side" data-mode="'+mode+'"><span>'+icon(path)+'</span>'+label+'</button>';
  return '<div class="record-glass" aria-hidden="true"></div><div class="record-light" aria-hidden="true"></div><div class="record-edge" aria-hidden="true"></div>'+
    '<header class="record-head"><button type="button" class="record-close" data-record-dismiss aria-label="收起">'+closeIcon+'</button>'+
    '<button type="button" class="record-grip" data-record-dismiss aria-label="下滑收起">'+grip+'</button>'+
    (initial&&!photo&&!typing?'<span class="record-grip-label">下滑收起</span>':'')+
    (!photo&&(drafts.length||typing||listening&&!initial)?'<button type="button" class="finish" data-finish '+(finishing||(!drafts.length&&!listening)?'disabled':'')+'>完成'+(drafts.length?' · '+drafts.length:'')+'</button>':'')+'</header>'+
    (photo?'<div class="record-viewfinder">'+(recordPhoto?'<img src="'+recordPhoto+'" alt="正在识别的照片">':cameraStream?'<video data-camera-preview autoplay muted playsinline aria-label="相机实时取景"></video>':'<svg viewBox="0 0 350 520" preserveAspectRatio="none" aria-hidden="true"><path d="M50 150V110h40M260 110h40v40M300 370v40h-40M90 410H50v-40"/></svg><div>'+escape(cameraError||'正在开启相机')+'<small>请允许使用摄像头，或从图库选择</small></div>')+'</div><p class="record-photo-note" role="status">'+escape(notice||(recordPhoto?'正在识别…':cameraError||'对准食物，轻按拍摄'))+'</p>':
      '<div class="record-cards">'+drafts.map(e=>row(e,true)).join('')+(drafts.length?'<div class="record-total">'+total+'</div>':'')+'</div>'+
      '<div class="record-response">'+(initial?'<div class="listen-status'+(listening?' live':'')+'">'+(listening?'正在听':notice?'已暂停':(recognizer||voiceStarting?'正在开启麦克风':'准备聆听'))+'</div>':'')+
        '<div class="record-transcript" data-transcript '+(!(liveText||transcript)?'hidden':'')+'>'+escape(liveText||transcript)+'</div>'+
        '<p class="record-reply" role="status">'+escape(response)+'</p>'+
        (initial&&!typing&&!notice?'<p class="record-example">比如：「午饭一碗牛肉面，下午被老板骂了」</p>':'')+
        (notice?'<small class="record-example" role="status">'+escape(notice)+'</small>':'')+'</div>'+
      (typing?'<form class="record-keyboard" id="capture-form"><button type="button" data-mode="voice" aria-label="切回语音">'+icon(microphoneIcon)+'</button><input id="utterance" name="utterance" required placeholder="接着说，或打字" aria-label="输入记录" autocomplete="off" enterkeyhint="send"><button aria-label="发送">'+icon('<path d="M12 19V5M5 12l7-7 7 7"/>')+'</button></form>':''))+
    (!typing?'<div class="record-controls">'+(photo?'<label class="record-side"><span>'+icon(albumIcon)+'</span>图库<input class="sr" type="file" accept="image/*" data-photo></label>':side('photo',drafts.some(e=>e.source==='照片')?'再拍一张':'拍照',cameraIcon))+
      (photo?'<button type="button" class="listen shutter" data-camera-capture aria-label="拍照" '+(cameraStarting||recordPhoto?'disabled':'')+'><span></span></button>':
        '<button type="button" class="listen'+(listening?' listening':'')+'" data-voice aria-label="'+(listening?'暂停聆听':'开始聆听')+'"><span class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button>')+
      (photo?side('voice','说话',microphoneIcon):side('text','文字',keyboardIcon))+'</div>':'');
}
const recordMotion={duration:640,easing:'cubic-bezier(.32,.08,.25,1)',fill:'both'};
const motionTiming=()=>recordMotion;
function recordGeometry(screen){
  const button=nav.querySelector('.record').getBoundingClientRect();
  const bounds=screen.getBoundingClientRect();
  const x=button.width?button.left+button.width/2-bounds.left:bounds.width/2;
  const y=button.height?button.top+button.height/2-bounds.top:bounds.height-58;
  return {x,y,radius:button.width/2||32,bounds};
}
function openRecordMotion(screen){
  const {x,y,radius,bounds}=recordGeometry(screen);
  const extent=Math.hypot(Math.max(x,bounds.width-x),Math.max(y,bounds.height-y))+1;
  const circle=r=>'circle('+r+'px at '+x+'px '+y+'px)';
  screen.classList.add('record-enter');
  const glass=screen.querySelector('.record-glass');
  glass.animate([
    {clipPath:circle(radius),borderRadius:'0px'},
    {clipPath:circle(extent),borderRadius:'44px'}
  ],{...motionTiming(),id:'record-glass'}).finished.catch(()=>{}).then(()=>screen.classList.remove('record-enter'));
  const orb=screen.querySelector('.listen');
  if(orb){
    const rect=orb.getBoundingClientRect();
    orb.animate([{transform:'translate('+(x+bounds.left-rect.left-rect.width/2)+'px,'+
      (y+bounds.top-rect.top-rect.height/2)+'px) scale('+2*radius/rect.width+')'},{transform:'none'}],motionTiming());
  }
}
function closeRecordMotion(screen){
  screen.inert=true;
  screen.classList.remove('record-enter');
  screen.classList.add('record-exit');
  const surface=screen.querySelector('.record-glass');
  const glass=surface.getAnimations().find(animation=>animation.id==='record-glass');
  if(glass)glass.reverse();
  const orb=screen.querySelector('.listen');
  const {x,y,radius,bounds}=recordGeometry(screen);
  if(orb){
    const visible=getComputedStyle(orb).transform;
    orb.getAnimations().forEach(animation=>animation.cancel());
    const rect=orb.getBoundingClientRect();
    orb.animate([{transform:visible},{transform:'translate('+(x+bounds.left-rect.left-rect.width/2)+'px,'+
      (y+bounds.top-rect.top-rect.height/2)+'px) scale('+2*radius/rect.width+')'}],motionTiming());
  }
  // Keep the backdrop composited independently while the glass contracts.
  const fade=surface.animate([{opacity:1},{opacity:1,offset:.84},{opacity:0}],{...motionTiming(),easing:'linear'});
  fade.finished.catch(()=>{}).then(()=>{
    screen.remove();
    if(!recordOverlay)nav.classList.remove('record-active');
  });
}
function moveIndicator(mark, label, distance) {
  if(!mark || !distance)return;
  mark.animate([{transform:'translateX('+distance+'px)'},{transform:'translateX(0)'}],
    {duration:280,easing:'ease-out'});
  label.animate([{color:'#4a3f35'},{color:'#b03e22'}],{delay:280,duration:140,fill:'backwards'});
}
function trendPointList(points) {
  return points.map(point=>point.join(',')).join(' ');
}
function animateTrend(previousPoints, previousAxis, widening) {
  const line=app.querySelector('.trend-chart polyline');
  if(!previousPoints || !line)return;
  const parse=points=>points.trim().split(/\s+/).map(pair=>pair.split(',').map(Number));
  const finalPoints=line.getAttribute('points');
  const pairs=matchTrendPoints(parse(previousPoints),parse(finalPoints));
  const duration=460;
  const start=performance.now();
  function frame(now){
    if(!line.isConnected)return;
    const time=Math.min(1,(now-start)/duration);
    const progress=1-(1-time)**3;
    line.setAttribute('points',time===1?finalPoints:trendPointList(pairs.map(([from,to])=>
      from.map((value,axis)=>value+(to[axis]-value)*progress))));
    if(time<1)requestAnimationFrame(frame);
  }
  line.setAttribute('points',trendPointList(pairs.map(([from])=>from)));
  requestAnimationFrame(frame);
  app.querySelector('.trend-markers')?.animate([{opacity:0},{opacity:0,offset:.32},{opacity:1}],{duration,fill:'both'});
  const axis=app.querySelector('.chart-dates');
  if(axis&&previousAxis){
    const copy=document.createElement('div');
    copy.className='chart-axis-closing';
    copy.inert=true;
    copy.append(previousAxis);
    axis.before(copy);
    copy.animate([{opacity:1,transform:'scaleX(1)'},{opacity:0,transform:'scaleX('+(widening ? .88 : 1.12)+')'}],
      {duration:220,fill:'forwards'}).finished.catch(()=>{}).finally(()=>copy.remove());
  }
  axis?.animate([{opacity:0,transform:'scaleX('+(widening?1.12:.88)+')'},{opacity:1,transform:'scaleX(1)'}],
    {duration:330,delay:100,fill:'backwards',easing:'ease-out'});
}
function updateRecordScreen(screen) {
  const template=document.createElement('template');
  template.innerHTML=record();
  const next=template.content;
  const edge=screen.querySelector('.record-edge');
  if(screen.dataset.mode!==recordMode){
    while(edge.nextSibling)edge.nextSibling.remove();
    screen.append(...[...next.children].slice(3));
    screen.dataset.mode=recordMode;
    return;
  }

  const head=screen.querySelector('.record-head');
  const nextHead=next.querySelector('.record-head');
  for(const selector of ['.record-grip-label','.finish']){
    const old=head.querySelector(selector), fresh=nextHead.querySelector(selector);
    if(old&&fresh){
      if(old.textContent!==fresh.textContent)old.textContent=fresh.textContent;
      if(selector==='.finish')old.disabled=fresh.disabled;
    }else if(fresh)head.append(fresh);
    else old?.remove();
  }
  const field=screen.querySelector('#utterance');
  if(field?.value.trim()&&!finishing)head.querySelector('.finish').disabled=false;
  const cards=screen.querySelector('.record-cards');
  if(cards){
    const existing=new Map([...cards.children].map(node=>[node.dataset.edit??'total',node]));
    const nextCards=[...next.querySelector('.record-cards').children];
    const keys=new Set(nextCards.map(node=>node.dataset.edit??'total'));
    const motion=true;
    const removed=[...existing].filter(([key])=>!keys.has(key));
    const positions=motion&&removed.length?new Map([...existing.values()].map(node=>[node,node.offsetTop])):null;
    for(const [,node] of removed)node.remove();
    let cursor=cards.firstElementChild;
    for(const fresh of nextCards){
      const old=existing.get(fresh.dataset.edit??'total');
      const node=old??fresh;
      if(old&&old.innerHTML!==fresh.innerHTML)old.innerHTML=fresh.innerHTML;
      if(old&&old.className!==fresh.className)old.className=fresh.className;
      if(node!==cursor)cards.insertBefore(node,cursor);
      cursor=node.nextElementSibling;
      if(!old&&fresh.dataset.edit&&motion){
        node.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],
          {duration:240,easing:'cubic-bezier(.22,.7,.28,1)',fill:'backwards'});
      }
    }
    if(positions){
      const shifted=[...cards.children].map(node=>[node,(positions.get(node)??node.offsetTop)-node.offsetTop]);
      for(const [node,distance] of shifted){
        if(distance)node.animate([{transform:'translateY('+distance+'px)'},{transform:'none'}],slideTiming);
      }
    }
  }

  for(const selector of ['.record-response','.record-viewfinder','.record-photo-note']){
    const old=screen.querySelector(selector), fresh=next.querySelector(selector);
    if(old&&fresh&&old.innerHTML!==fresh.innerHTML)old.innerHTML=fresh.innerHTML;
  }
  const orb=screen.querySelector('button.listen'), freshOrb=next.querySelector('button.listen');
  if(orb&&freshOrb){
    orb.classList.toggle('listening',freshOrb.classList.contains('listening'));
    orb.setAttribute('aria-label',freshOrb.getAttribute('aria-label'));
  }
  const photoLabel=screen.querySelector('[data-mode=photo]');
  const freshLabel=next.querySelector('[data-mode=photo]');
  if(photoLabel&&freshLabel&&photoLabel.textContent!==freshLabel.textContent){
    photoLabel.lastChild.textContent=freshLabel.lastChild.textContent;
  }
}

function render() {
  const oldNav=nav.querySelector('[aria-current=page]');
  const openingRecord=page()==='record' && !recordOverlay;
  const current=page(), today=dayOf(now()), days=settle(entries,today), calc=days.get(today);
  const views={today:()=>home(today,calc),why:()=>why(today,calc,days),summary:()=>summaryPage(today,calc,days),ledger:()=>ledger(today,days),record};
  const basePage=current==='record' ? recordOrigin()?.page||'today' : current;
  if(openingRecord){
    app.querySelector('.record-exit')?.remove();
    if(!app.firstElementChild?.classList.contains(basePage)){
      app.innerHTML='<div class="page '+basePage+'">'+views[basePage]()+'</div>';
    }
    app.firstElementChild.inert=true;
    recordBaseEntries=entries;
    recordOverlay=document.createElement('div');
    recordOverlay.className='page record record-overlay';
    recordOverlay.innerHTML=record();
    recordOverlay.dataset.mode=recordMode;
    app.append(recordOverlay);
  }
  const recordScreen=current==='record'&&!openingRecord?recordOverlay:null;
  if(recordScreen)updateRecordScreen(recordScreen);
  else if(current!=='record'){
    app.innerHTML='<div class="page '+current+'">'+views[current]()+ (notice&&current!=='record'?'<p class="capture-error" role="status">'+escape(notice)+'</p>':'')+'</div>';
  }
  nav.hidden=basePage==='why'||basePage==='summary';
  nav.inert=current==='record' || Boolean(detail);
  document.querySelectorAll('[data-nav]').forEach(a=>{
    if (a.dataset.nav===(basePage==='why'||basePage==='summary'?'today':basePage)) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  const selectedNav=nav.querySelector('[aria-current=page]');
  if(oldNav && selectedNav && !nav.hidden && oldNav!==selectedNav && !oldNav.classList.contains('record')){
    moveIndicator(selectedNav.querySelector('.selection-mark'),selectedNav,oldNav.offsetLeft-selectedNav.offsetLeft);
  }
  if(openingRecord){
    nav.classList.add('record-active');
    openRecordMotion(recordOverlay);
  }
  attachCameraPreview();

}
function detailHeader(title) {
  return '<header class="folio"><button type="button" class="back" data-detail-back aria-label="返回">'+backIcon+'</button><h1>'+title+'</h1><span></span></header>';
}
function openDetail(content, cleanup, entryId, fromHistory = false) {
  if (detail) {
    detail.cleanup?.();
    detail.cleanup=cleanup;
    detail.panel.innerHTML=content;
    detail.panel.scrollTop=0;
  } else {
    const frame=document.createElement('div');
    frame.className='detail-frame';
    const panel=document.createElement('section');
    panel.className='detail-page';
    panel.setAttribute('aria-label','记录详情');
    panel.innerHTML=content;
    frame.append(panel);
    app.after(frame);
    const shiftsOrigin=page()!=='record';
    // A draft editor slides over the recording surface, independently of its entrance.
    if(!shiftsOrigin)app.querySelector('.record-overlay')?.getAnimations().forEach(animation=>animation.finish());
    detail={frame,panel,cleanup,trigger:document.activeElement,entryId,usesHistory:true,shiftsOrigin,origin:page(),animateReturn:false};
    app.inert=true;
    nav.inert=true;
    if(shiftsOrigin)document.body.classList.add('detail-open');
    if(!fromHistory)history.pushState({detail:true,entryId,recordDetail:!shiftsOrigin},'');
    panel.animate([{transform:'translateX(100%)'},{transform:'none'}],{...slideTiming,fill:'backwards'});
  }
  detail.panel.querySelector('[data-detail-back]').focus({preventScroll:true});
}
function returnFromDetail(changed = false) {
  if(!detail || detail.returning)return;
  detail.returning=true;
  detail.changed=changed;
  if(detail.usesHistory && history.state?.detail){detail.animateReturn=true;history.back();}
  else void closeDetail();
}
async function closeDetail(animate = true) {
  const current=detail;
  if(!current || current.closing)return;
  current.closing=true;
  current.panel.inert=true;
  current.frame.classList.add('detail-closing');
  if(animate) {
    const active=current.panel.getAnimations()[0];
    const transform=getComputedStyle(current.panel).transform;
    active?.cancel();
    const closing=current.panel.animate([{transform},{transform:'translateX(100%)'}],{...slideTiming,fill:'forwards'});
    await closing.finished.catch(()=>{});
  }
  current.cleanup?.();
  if(current.changed && page()===current.origin)render();
  current.frame.remove();
  detail=null;
  app.inert=false;
  nav.inert=page()==='record';
  if(current.shiftsOrigin)document.body.classList.remove('detail-open');
  const item=current.entryId && [...app.querySelectorAll('[data-edit]')].find(button=>button.dataset.edit===current.entryId);
  (current.trigger?.isConnected?current.trigger:item)?.focus({preventScroll:true});
}
function stopCamera(){
  cameraStream?.getTracks().forEach(track=>track.stop());
  cameraStream=null;
}
function attachCameraPreview(){
  const video=recordOverlay?.querySelector('[data-camera-preview]');
  if(video&&cameraStream&&video.srcObject!==cameraStream){
    video.srcObject=cameraStream;
    void video.play().catch(()=>{});
  }
}
async function startCamera(){
  if(cameraStarting)return;
  cameraStarting=true;
  cameraError='';
  if(!navigator.mediaDevices?.getUserMedia){cameraError='此浏览器无法使用摄像头';cameraStarting=false;render();return;}
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}});
    if(page()!=='record'||recordMode!=='photo'){stream.getTracks().forEach(track=>track.stop());cameraStarting=false;return;}
    stopCamera();
    cameraStream=stream;
    cameraError='';
  }catch{
    cameraError='无法打开相机，请允许摄像头权限或从图库选择';
  }
  cameraStarting=false;
  render();
}
async function captureCameraPhoto(){
  if(!cameraStream){void startCamera();return;}
  const video=recordOverlay?.querySelector('[data-camera-preview]');
  if(!cameraStream||!video?.videoWidth||!video.videoHeight)return;
  const scale=Math.min(1,2048/Math.max(video.videoWidth,video.videoHeight));
  const canvas=document.createElement('canvas');
  canvas.width=Math.round(video.videoWidth*scale);
  canvas.height=Math.round(video.videoHeight*scale);
  canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));
  if(!blob)return;
  stopCamera();
  await showPhoto(new File([blob],'camera-capture.jpg',{type:'image/jpeg'}));
}
function changeRecordMode(mode){
  if(mode===recordMode)return;
  photoRequest++;
  if(recordPhoto)URL.revokeObjectURL(recordPhoto);
  recordPhoto='';
  recordMode=mode;
  notice='';
  if(mode!=='photo')stopCamera();
  if(mode!=='voice'){
    const capture=recognizer;
    recognizer=null;
    listening=false;
    liveText='';
    capture?.abort();
  }
  render();
  if(mode==='photo')void startCamera();
  if(mode==='text')document.querySelector('#utterance').focus({preventScroll:true});
  if(mode==='voice')void voice();
}
async function showPhoto(file){
  stopCamera();
  const request=++photoRequest;
  if(recordPhoto)URL.revokeObjectURL(recordPhoto);
  recordPhoto=URL.createObjectURL(file);
  notice='';
  render();
  try{
    const changes=await interpretPhotoWithCloud(file,now());
    if(request!==photoRequest)return;
    if(!changes.length){notice='没有识别到可记录的内容。';return;}
    applyIntake('',changes,false);
    recordMode='voice';
    recordReply='照片已整理成 '+changes.length+' 张卡片。';
  }catch{
    if(request===photoRequest)notice='照片暂时无法识别，可以再试一次。';
  }finally{
    if(request===photoRequest){
      URL.revokeObjectURL(recordPhoto);
      recordPhoto='';
      render();
      if(recordMode==='voice')void voice();
    }
  }
}

function optionList(options, selected) {
  return Object.entries(options).map(([value,label])=>'<option value="'+value+'" '+(value===String(selected??'')?'selected':'')+'>'+label+'</option>').join('');
}
function editorFields(type, entry) {
  if(type==='动'){
    const facts=movementFacts(entry);
    return '<label>时长（分钟）<input type="number" name="minutes" min="0" step="any" value="'+(facts.minutes??'')+'"></label>'+
      '<label>强度<select name="intensity">'+optionList({'':'未记录',...MOVEMENT_INTENSITIES},facts.intensity)+'</select></label>';
  }
  if(type==='睡'){
    const estimate=estimatedBedtime(entry);
    return '<div class="pair"><label>入睡<input name="start" type="time" value="'+(entry.start??'')+'">'+(estimate?'<small>约 '+estimate+'（由起床与时长推算）</small>':'')+'</label><label>起床<input name="end" type="time" value="'+(entry.end??'')+'"></label></div>'+
    '<label>实际睡眠时长（分钟）<input name="sleepMinutes" type="number" min="0" step="1" value="'+(entry.sleepMinutes??'')+'"></label>';
  }
  if(type==='食')return '<label>餐次<select name="meal">'+optionList({'':'未记录',...MEALS},entry.meal)+'</select></label>'+
    '<fieldset><legend>饮食特征</legend><div class="choices">'+FOOD_TRAITS.filter(tag=>tag!=='油重／甜饮'||entry.tags?.includes(tag)).map(tag=>
      '<label><input name="tag" type="checkbox" value="'+tag+'" '+(entry.tags?.includes(tag)?'checked':'')+'><span>'+tag+'</span></label>').join('')+'</div></fieldset>';
  if(type==='情')return '<label>感受<select name="feeling">'+optionList({'':'未记录',...MOODS},mood(entry))+'</select></label>'+
    '<label>负面感受的程度<select name="severity">'+optionList({'':'未记录',1:'轻度',2:'中度',3:'重度'},entry.severity)+'</select></label>';
  return '<label>排便状态<select name="bowelStatus">'+optionList({'':'未记录',...Object.fromEntries(BOWEL_STATES.map(state=>[state,state]))},bowelState(entry))+'</select></label>'+
    '<label>持续天数（可选）<input name="symptomDays" type="number" min="1" step="1" value="'+(entry.symptomDays??'')+'"></label>'+
    '<label><span><input name="bloodPresent" type="checkbox" '+(hasBlood(entry)?'checked':'')+'> 便血</span></label>';
}
function editor(type, entry = {}, fromHistory = false) {
  const time=entry.at?localTime(entry.at):localTime(now());
  const saved=page()==='ledger' && entries.some(e=>e.id===entry.id);
  const label={睡:'昨夜睡眠',食:'例如：午餐 · 牛肉面',动:'例如：跑步、晒太阳',情:'当时的感受',便:'排便记录'}[type];
  edit={type,entry};
  const content=detailHeader(type+' · '+(entry.id?'修改记录':'记一笔'))+'<form id="editor">'+
    '<label>标题<input name="title" maxlength="100" placeholder="'+label+'" value="'+escape(entry.title)+'" required></label>'+
    '<label>描述<textarea name="description" rows="3">'+escape(recordDescription(entry))+'</textarea></label>'+
    '<label>发生时间<input type="datetime-local" name="time" required value="'+time+'" max="'+localTime(now())+'"></label>'+
    editorFields(type,entry)+
    '<p id="edit-error" role="status"></p><button class="primary">保存'+(saved?'修改':'卡片')+'</button>'+
    (entry.id?'<button class="editor-remove" type="button" data-remove="'+escape(entry.id)+'">'+(saved?'撤销这笔记录':'移除此卡')+'</button>':'')+'</form>';
  openDetail(content,undefined,entry.id,fromHistory);
}
function editorValue(form) {
  const f=new FormData(form), {type,entry}=edit;
  const time=f.get('time');
  const at=time?new Date(time+'+08:00').toISOString():entry.at||now();
  const title=f.get('title').trim();
  const number=name=>f.get(name)===''?undefined:Number(f.get(name));
  const value={...entry,id:entry.id,at,type,title,tags:f.getAll('tag'),description:f.get('description').trim(),
    source:entry.source||'手动',confidence:'已确认',version:VERSION,recordVersion:RECORD_VERSION};
  if(type==='睡')Object.assign(value,{start:f.get('start')||undefined,end:f.get('end')||undefined,sleepMinutes:number('sleepMinutes')});
  if(type==='食')Object.assign(value,{meal:f.get('meal')||undefined,foodObserved:true,mealTimeKnown:entry.mealTimeKnown!==false || localTime(entry.at)!==time});
  if(type==='动'){
    value.movement={minutes:number('minutes'),intensity:f.get('intensity')||undefined};
    delete value.amount;
  }
  if(type==='情')Object.assign(value,{feeling:f.get('feeling'),severity:number('severity')});
  if(type==='便')Object.assign(value,{bowelStatus:f.get('bowelStatus'),bloodPresent:f.has('bloodPresent'),symptomDays:number('symptomDays')});
  return value;
}
function applyEditor(form) {
  const value=editorValue(form);
  if(!value.title){document.querySelector('#edit-error').textContent='请填写标题。';return;}
  if(value.at>now()){document.querySelector('#edit-error').textContent='发生时间需在当前时刻之前。';return;}
  value.id||=crypto.randomUUID();
  if (entries.some(e=>e.id===value.id)) {
    if (!save(entries.map(e=>e.id===value.id?value:e))) {document.querySelector('#edit-error').textContent=notice; return;}
    notice='';
  } else if (drafts.some(e=>e.id===value.id)) drafts=drafts.map(e=>e.id===value.id?value:e);
  else drafts.push(value);
  returnFromDetail(true);
}
function applyIntake(text,changes,refresh = true) {
  notice='';
  transcript=text;
  revisedCount=0;
  removedCount=0;
  for(const change of changes){
    if(change.kind==='create')drafts.push(change.entry);
    else if(change.kind==='delete'){
      const remaining=drafts.filter(entry=>entry.id!==change.id);
      removedCount+=drafts.length-remaining.length;
      drafts=remaining;
    }else {
      drafts=drafts.map(entry=>entry.id===change.id ? {
        ...entry,...change.fields,
        amendments:[...(entry.amendments??[]),change.original],
        oldPoints:contributions(entry).reduce((sum,[,points])=>sum+points,0),
        confidence:'已修正',revised:true
      } : entry);
      revisedCount++;
    }
  }
  const created=changes.filter(change=>change.kind==='create').length;
  recordReply=removedCount?'已移除 '+removedCount+' 张卡片。':
    revisedCount?'已改好 '+revisedCount+' 张卡片。':
    created?'记下了 '+created+' 笔。':
    '这句没有生成新的记录。';
  if(refresh)render();
}
function ledgerQuestion(text,at){
  const asks=/[？?]$|(?:今天|现在|我).*?(?:多少|几笔|有没有|记了什么|还差什么|还没记什么|怎么样)[。！!]*$/u.test(text);
  if(!asks)return null;
  const day=dayOf(at);
  const today=entries.filter(entry=>dayOf(entry.at)===day);
  const pending=drafts.filter(entry=>dayOf(entry.at)===day);
  const observed=[...today,...pending];
  if(/气血/.test(text)){
    const score=settle(entries,day).get(day).score;
    return '今天已入账的气血是 '+score.toFixed(1)+'。';
  }
  if(/还差|没记什么/.test(text)){
    const missing=TYPES.filter(type=>!observed.some(entry=>entry.type===type));
    return missing.length?'今天还没有这些记录：'+missing.join('、')+'。':'今天五类都有记录。';
  }
  if(/几笔|多少条|记了什么|记了哪些/.test(text)){
    return observed.length?'今天已入账 '+today.length+' 笔，待完成 '+pending.length+' 笔。'+
      (/什么|哪些/.test(text)?'最近记了'+observed.slice(-3).map(e=>e.title).join('、')+'。':''):'今天还没有记录。';
  }
  return '这句暂时答不了。你可以问今天记了什么，或者现在的气血。';
}
function parse(text,source,refresh=true){
  const at=now();
  const reply=ledgerQuestion(text,at);
  applyIntake(text,reply?[]:interpretIntake(text,drafts,source,at,()=>crypto.randomUUID()),false);
  if(reply)recordReply=reply;
  if(refresh)render();
}
function queueUtterance(text,source='语音'){
  const at=now();
  return intakeQueue.enqueue(async()=>{
    const reply=ledgerQuestion(text,at);
    if(reply)return {changes:[],reply};
    const retraction=draftRetraction(text,drafts,at);
    if(retraction)return {changes:retraction};
    try{return {changes:await interpretWithCloud(text,drafts,at,source)};}
    catch{
      return {changes:interpretIntake(text,drafts,source,at,()=>crypto.randomUUID()),fallback:true};
    }
  },({changes,fallback,reply})=>{
    applyIntake(text,changes,false);
    if(reply)recordReply=reply;
    if(fallback)notice='暂时用本地规则整理了这段，可点开修改。';
    render();
  });
}
function showLiveTranscript(text){
  liveText=text;
  const line=app.querySelector('[data-transcript]');
  if(line){line.textContent=text||transcript;line.hidden=!(text||transcript);}
}
function startCloudVoice(){
  const delivered=new Set();
  let failed=false;
  const capture=openCloudVoice({
    start(){if(page()!=='record'||recordMode!=='voice'){capture.abort();return;} listening=true;notice='';render();},
    partial({text}){
      if(page()!=='record')return;
      showLiveTranscript(text);
    },
    final({id,text}){
      if(page()!=='record'||!text.trim()||delivered.has(id))return;
      if(id)delivered.add(id);
      // Keep the finalized ASR sentence visible while the card model is working.
      // Clearing liveText here made the last words appear only when the card reply
      // arrived, which looked like realtime transcription had dropped them.
      liveText='';
      transcript=text.trim();
      showLiveTranscript(transcript);
      void queueUtterance(transcript);
    },
    error(){failed=true;},
    async end(){
      if(recognizer!==capture)return;
      listening=false;
      const shouldFinish=finishing;
      const unfinished=liveText;
      liveText='';
      await intakeQueue.drain();
      if(recognizer!==capture)return;
      recognizer=null;
      finishing=false;
      if(page()!=='record')return;
      if(failed){
        notice='聆听已中断，可以继续录入。';
        render();
        if(unfinished)showLiveTranscript(unfinished);
        return;
      }
      if(shouldFinish)await finishRecord();
      else render();
    }
  });
  recognizer=capture;
  void capture.start();
}
async function voice() {
  if(recordMode!=='voice')return;
  if(listening){recognizer.stop();return;}
  if(voiceStarting||recognizer)return;
  if(cloudEnabled){
    try{startCloudVoice();}
    catch{notice='麦克风暂不可用，可以切到文字。';render();}
    return;
  }
  voiceStarting=true;
  const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
  try {
    if (!Speech?.available || await Speech.available({langs:['zh-CN'],processLocally:true})!=='available') {
      notice='此浏览器的设备端中文语音未就绪，可以切到文字。'; render(); return;
    }
    if(page()!=='record'||recordMode!=='voice')return;
    const speech=new Speech();
    if(!('processLocally' in speech)) throw new Error();
    recognizer=speech;
    speech.lang='zh-CN'; speech.processLocally=true; speech.continuous=true; speech.interimResults=true;
    speech.onstart=()=>{if(recognizer!==speech||page()!=='record'||recordMode!=='voice'){speech.abort();return;} listening=true; render();};
    let interim='';
    speech.onresult=event=>{
      if(recognizer!==speech||page()!=='record')return;
      let accepted=false;
      interim='';
      for(let i=event.resultIndex;i<event.results.length;i++){
        const result=event.results[i];
        if(result.isFinal){parse(result[0].transcript,'语音',false);accepted=true;}
        else interim+=result[0].transcript;
      }
      liveText=interim;
      if(accepted)render();
      else showLiveTranscript(interim);
    };
    speech.onerror=()=>{if(page()==='record'){notice='语音暂不可用，可以切到文字。';render();}};
    speech.onend=()=>{
      if(recognizer!==speech)return;
      liveText='';
      listening=false;
      recognizer=null;
      const shouldFinish=finishing;
      finishing=false;
      if(page()!=='record')return;
      if(shouldFinish){
        if(interim.trim())parse(interim,'语音',false);
        finishRecord();
      }else render();
    };
    speech.start();
  } catch {recognizer=null; notice='语音暂不可用，可以切到文字。';render();}
  finally{voiceStarting=false;}
}
async function finishRecord(){
  if(finishing)return;
  const session=intakeSession;
  const input=document.querySelector('#utterance');
  const pending=input?.value.trim();
  if(pending&&pending!==input.defaultValue.trim()){
    input.defaultValue=input.value;
    if(cloudEnabled)void queueUtterance(pending,'文字');
    else parse(pending,'文字',false);
  }
  finishing=true;
  document.querySelector('[data-finish]')?.setAttribute('disabled','');
  if(recognizer){
    const capture=recognizer;
    if(listening||cloudEnabled){capture.stop();return;}
    recognizer=null;
    capture.abort();
  }
  await intakeQueue.drain();
  if(session!==intakeSession)return;
  finishing=false;
  if(page()!=='record')return;
  if(!drafts.length){render();return;}
  const ids=new Set(entries.map(entry=>entry.id));
  const batch=drafts.filter(entry=>!ids.has(entry.id));
  if(save([...entries,...batch])){
    drafts=[]; notice=''; transcript=''; liveText=''; recordReply=''; revisedCount=0; removedCount=0; dismissRecord();
  }else render();
}
document.addEventListener('input',event=>{
  if(event.target.id!=='utterance')return;
  const input=event.target;
  document.querySelector('[data-finish]').disabled=finishing||(!drafts.length && !listening &&
    (!input.value.trim() || input.value.trim()===input.defaultValue.trim()));
});
document.addEventListener('submit',event=>{
  if(event.target.id==='editor'){event.preventDefault();applyEditor(event.target);}
  if(event.target.id==='capture-form'){
    event.preventDefault();
    const input=event.target.elements.utterance;
    const text=input.value.trim();
    if(text&&!finishing){
      input.value='';
      if(cloudEnabled)void queueUtterance(text,'文字');
      else parse(text,'文字');
    }
  }
});
document.addEventListener('pointerdown',event=>{
  const grip=event.target.closest('.record-grip');
  if(!grip||event.button!==0)return;
  grip.setPointerCapture(event.pointerId);
  const start=event.clientY;
  grip.addEventListener('pointerup',up=>{
    if(up.clientY-start<30)return;
    up.preventDefault();
    grip.click();
    grip.inert=true;
  },{once:true});
});
document.addEventListener('click',event=>{
  if(event.target.closest('nav .record')&&page()!=='record'){
    event.preventDefault();
    returnScroll={page:page(),y:window.scrollY};
    history.pushState({recordOrigin:returnScroll},'','#record');
    render();
    if(cloudEnabled)void voice();
    else void cloudStatus.then(()=>{if(page()==='record')void voice();});
    return;
  }
  if(event.target.closest('[data-record-dismiss]')){
    event.preventDefault();
    dismissRecord();
    return;
  }
  const button=event.target.closest('button');
  if(!button)return;
  const d=button.dataset;
  if (!Object.keys(d).length) return;
  if('summaryRetry' in d){failedSummary=null;render();return;}
  if('export' in d){downloadBackup(read());return;}
  if('import' in d){app.querySelector('[data-backup]').click();return;}
  if('detailBack' in d){returnFromDetail();return;}
  if('orb' in d){
    const orb=button.querySelector('.orb');
    orb.getAnimations().forEach(animation=>animation.cancel());
    orb.animate([{transform:'scale(1)',filter:'brightness(1)'},{transform:'scale(.95)',offset:.21},{transform:'scale(1.10)',filter:'brightness(1.16)',offset:.55},{transform:'scale(1)',filter:'brightness(1)'}],
      {duration:720,easing:'ease-out'});
    return;
  }
  if(d.type){editor(d.type);return;}
  if(d.mode){changeRecordMode(d.mode);return;}
  if('cameraCapture' in d){void captureCameraPhoto();return;}
  if(d.edit){const e=(page()==='ledger'?entries:drafts).find(e=>e.id===d.edit);if(e)editor(e.type,e);return;}
  if('voice' in d){if(!recognizer||listening)void voice();return;}
  if(d.period||d.day){changeLedgerRange(button);return;}
  if('finish' in d){finishRecord();return;}
  if(d.remove){
    const e=entries.find(e=>e.id===d.remove);
    if(e && page()==='ledger' && !save(entries.filter(e=>e.id!==d.remove))){
      document.querySelector('#edit-error').textContent=notice;
      return;
    }
    if(!e) drafts=drafts.filter(e=>e.id!==d.remove);
    notice='';
    returnFromDetail(true);
    return;
  }
  render();
});
document.addEventListener('change',event=>{
  const input=event.target;
  if(input.matches('[data-photo]')&&input.files[0]){showPhoto(input.files[0]);input.value='';}
});
window.addEventListener('popstate',event=>{
  if(detail&&!event.state?.detail){
    const animate=detail.animateReturn;
    detail.animateReturn=false;
    void closeDetail(animate);
    return;
  }
  if(!detail&&event.state?.detail){
    const entry=(page()==='ledger'?entries:drafts).find(e=>e.id===event.state.entryId);
    if(entry)editor(entry.type,entry,true);
    else history.replaceState(null,'');
  }
});
let returnScroll=recordOrigin();
window.addEventListener('hashchange',()=>{
  if(detail)void closeDetail(false);
  const screen=recordOverlay;
  const base=app.firstElementChild;
  const current=page();
  if(current==='record'&&!screen&&base){
    returnScroll={page:base.classList[1],y:window.scrollY};
    history.replaceState({...history.state,recordOrigin:returnScroll},'');
  }
  if(current==='record'){
    render();
    if(!screen)void cloudStatus.then(()=>{if(page()==='record'&&!listening)void voice();});
    return;
  }
  if(!screen){render();scrollTo(0,0);return;}

  stopCamera();
  intakeSession++;
  intakeQueue.reset();
  liveText='';
  finishing=false;
  const capture=recognizer;
  recognizer=null;
  listening=false;
  capture?.abort();
  notice='';
  photoRequest++;
  if(recordPhoto)URL.revokeObjectURL(recordPhoto);
  recordPhoto='';
  recordMode='voice';
  if(!drafts.length){transcript='';recordReply='';}

  recordOverlay=null;
  if(!base.classList.contains(current)||entries!==recordBaseEntries){
    screen.remove();
    render();
    app.firstElementChild.classList.add('record-origin-revealed');
    app.append(screen);
  }else {
    base.inert=false;
    nav.inert=false;
  }
  scrollTo(0,returnScroll?.page===current?returnScroll.y:0);
  closeRecordMotion(screen);
});
function fitRecordToViewport(){
  const viewport=window.visualViewport;
  if(!viewport)return;
  app.parentElement.style.setProperty('--record-height',viewport.height+'px');
  app.parentElement.style.setProperty('--record-top',viewport.offsetTop+'px');
}
window.visualViewport?.addEventListener('resize',fitRecordToViewport);
window.visualViewport?.addEventListener('scroll',fitRecordToViewport);
fitRecordToViewport();
window.addEventListener('storage',event=>{if(event.key===key){entries=read();render();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)recognizer?.abort();else if(page()!=='record'&&!detail)render();});
const resumeEntry=history.state?.detail && (page()==='ledger'?entries:drafts).find(e=>e.id===history.state.entryId);
if(history.state?.detail&&!resumeEntry)history.replaceState(null,'');
let activeDay=dayOf(now());
setInterval(()=>{const day=dayOf(now());if(day!==activeDay&&!detail&&page()!=='record'){activeDay=day;render();}},20000);
render();
void cloudStatus.then(enabled=>{if(enabled&&page()==="summary"&&!detail)render();});
if(resumeEntry)editor(resumeEntry.type,resumeEntry,true);

app.addEventListener('change',async event=>{
  const input=event.target;
  if(!input.matches('[data-backup]')||!input.files.length)return;
  const file=input.files[0];
  input.value='';
  try {
    if(file.size>10*1024*1024)throw Error('too large');
    const backup=JSON.parse(await file.text());
    const current=read();
    const next=mergeBackup(current,backup);
    const count=next.length-current.length;
    if(!count){alert('没有新的记录。');return;}
    settle(next,dayOf(now()));
    if(!confirm('导入 '+count+' 条新记录？已有记录将保留。请只导入自己的备份。'))return;
    if(save(next)){notice='已导入 '+count+' 条记录。';selectedDay=null;}
  }catch{notice='无法读取备份，请选择从账本导出的 JSON 文件。';}
  render();
});
