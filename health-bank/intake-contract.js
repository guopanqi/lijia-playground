import {interpretIntake, statedWakeTime} from './intake.js';
import {localTime} from './rules.js?v=daily-totals';
import {BOWEL_STATES, FOOD_TRAITS, MEALS, MOODS, MOVEMENT_INTENSITIES, RECORD_VERSION, TYPES} from './records.js';

const optionalNumber={type:'number'};
const time={type:'string',description:'24 小时制 HH:mm'};
const choice=keys=>({type:'string',enum:keys});
export const categoryFields={
  睡:{start:time,end:time,sleepMinutes:optionalNumber},
  食:{meal:choice(Object.keys(MEALS)),tags:{type:'array',items:choice(FOOD_TRAITS.filter(tag=>tag!=='油重／甜饮'))}},
  动:{minutes:optionalNumber,intensity:choice(Object.keys(MOVEMENT_INTENSITIES))},
  情:{feeling:choice(Object.keys(MOODS)),severity:{type:'integer',enum:[1,2,3]}},
  便:{bowelStatus:choice(BOWEL_STATES),bloodPresent:{type:'boolean'},symptomDays:{type:'integer'}}
};
const commonFields={
  title:{type:'string',description:'简短记录标题'},
  description:{type:'string',description:'自然中文描述，保留用户明确说过的细节'},
  at:{type:'string',description:'仅在能确定发生日期和时间时填 ISO 8601，包含时区'}
};
export const intakeSchema={
  type:'object',additionalProperties:false,required:['operations'],properties:{
    operations:{type:'array',items:{
      type:'object',additionalProperties:false,required:['action','category','targetId','fields'],
      properties:{
        action:choice(['create','update','delete']),category:choice(TYPES),
        targetId:{type:'string',description:'修改或删除时填已有草稿 ID，新建时填空字符串'},
        fields:{type:'object',additionalProperties:false,properties:{
          ...commonFields,...Object.assign({},...Object.values(categoryFields))
        }}
      }
    }}
  }
};

const clock=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
function agreedFields(category, fields, at) {
  const keys=new Set([...Object.keys(commonFields),...Object.keys(categoryFields[category])]);
  const result={};
  for(const [name,value] of Object.entries(fields)){
    if(!keys.has(name))throw new Error('Invalid category field');
    if(name==='at'){
      const parsed=new Date(value);
      if(!/(?:Z|[+-]\d{2}:\d{2})$/.test(value)||!Number.isFinite(+parsed)||+parsed>+new Date(at))throw new Error('Invalid occurrence time');
      result.at=parsed.toISOString();
    }else if(name==='start'||name==='end'){
      if(!clock.test(value))throw new Error('Invalid clock time');
      result[name]=value;
    }else if(typeof value==='number'){
      if(value<0||value>1440||(name==='symptomDays'&&value<1))throw new Error('Invalid number');
      result[name]=value;
    }else if(name==='title'||name==='description'){
      if(value.length>(name==='title'?100:1600))throw new Error('Invalid text length');
      result[name]=value.trim();
    }else result[name]=value;
  }
  return result;
}

export function cardOperations(operations, drafts, text, at, createId, source='语音') {
  const addressed=new Set();
  return operations.map(({action,category,targetId,fields})=>{
    if(!TYPES.includes(category))throw new Error('Invalid category');
    const current=action==='create'?null:drafts.find(entry=>entry.id===targetId&&entry.type===category);
    if(action!=='create'){
      if(!current||addressed.has(targetId))throw new Error('Invalid card target');
      addressed.add(targetId);
    }
    if(action==='delete'){
      if(source==='照片'||Object.keys(fields).length)throw new Error('Invalid deletion');
      return {kind:'delete',id:current.id};
    }
    const values=agreedFields(category,fields,at);
    if(category==='动'){
      const {minutes,intensity,...rest}=values;
      if(minutes!==undefined||intensity!==undefined||action==='create'){
        rest.movement={...current?.movement,...(minutes!==undefined?{minutes}:{}),...(intensity!==undefined?{intensity}:{})};
      }
      Object.assign(values,rest);
      delete values.minutes;
      delete values.intensity;
    }
    if(category==='食'&&(action==='create'||values.at)){
      values.foodObserved=true;
      values.mealTimeKnown=Boolean(values.at)||!(values.meal??current?.meal);
    }
    if(category==='睡' && !values.end)values.end=statedWakeTime(text);
    if(category==='睡'&&values.end&&!values.at){
      const date=localTime(current?.at??at).slice(0,10);
      const occurrence=new Date(date+'T'+values.end+'+08:00');
      if(+occurrence<=+new Date(at))values.at=occurrence.toISOString();
    }
    if(action==='update'){
      if(!values.description&&text)values.description=[current.description||current.original,text].filter(Boolean).join('\n').slice(0,1600);
      return {kind:'update',id:current.id,fields:values,original:text};
    }
    if(action!=='create')throw new Error('Invalid operation');
    const generic=!values.title||/^(?:食|饮食|早餐|午餐|晚餐|加餐)(?:记录)?$|未知食物/.test(values.title);
    if(category==='食'&&source!=='照片'){
      const local=interpretIntake(text,[],'文字',at,()=> '').find(change=>change.entry?.type==='食')?.entry;
      if(local && local.title!=='饮食记录'){
        if(generic)values.title=local.title;
        values.meal??=local.meal;
        if(local.meal&&!values.at)values.mealTimeKnown=false;
        if(values.tags)values.tags=values.tags.filter(tag=>local.tags.includes(tag));
      }
    }
    return {kind:'create',entry:{
      id:createId(),type:category,at,tags:[],source,confidence:'待核对',recordVersion:RECORD_VERSION,
      original:text,...values,title:values.title||category+'记录',description:values.description||text
    }};
  });
}
