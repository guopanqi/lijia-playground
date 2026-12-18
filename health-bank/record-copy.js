import {movementFacts} from './records.js';

export function recordDescription(record) {
  if(record.description!=null)return record.description;
  if(record.original)return [record.original,...(record.amendments??[])].join('\n');
  if(record.type!=='动')return '';
  const facts=movementFacts(record);
  if(facts.steps!=null)return facts.steps+' 步';
  if(facts.distanceMeters!=null)return facts.distanceMeters+' 米';
  return '';
}

export function estimatedBedtime(record) {
  if(record.start||!record.end||!Number.isFinite(record.sleepMinutes)||record.sleepMinutes<=0)return '';
  const [hour,minute]=record.end.split(':').map(Number);
  const start=((hour*60+minute-Math.round(record.sleepMinutes))%1440+1440)%1440;
  return String(Math.floor(start/60)).padStart(2,'0')+':'+String(start%60).padStart(2,'0');
}
