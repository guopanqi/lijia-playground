const DAY_MINUTES=24*60;

function dayMinute(time) {
  const [hour,minute]=time.slice(11,16).split(':').map(Number);
  return (hour*60+minute-4*60+DAY_MINUTES)%DAY_MINUTES;
}

export function intradayScores(calc, currentTime, toLocalTime) {
  let balance=calc.previous*.9+6;
  const score=()=>Math.max(0,Math.min(100,balance));
  const points=[{minute:0,score:score()}];
  const end=currentTime?dayMinute(currentTime):DAY_MINUTES;
  const changes=new Map();
  for(const line of calc.lines){
    if(!line.points)continue;
    const minute=line.at?dayMinute(toLocalTime(line.at)):end;
    if(minute<=end)changes.set(minute,(changes.get(minute)??0)+line.points);
  }
  const markers=[];
  for(const [minute,pointsChange] of [...changes].sort(([a],[b])=>a-b)){
    points.push({minute,score:score()});
    balance+=pointsChange;
    const point={minute,score:score()};
    points.push(point);
    markers.push(point);
  }
  if(points.at(-1).minute!==end||points.length===1)points.push({minute:end,score:score()});
  return {points,markers};
}

export function matchTrendPoints(before, after) {
  const indices=points=>points.map((_,i)=>i/Math.max(1,points.length-1));
  const progress=[...new Set([...indices(before),...indices(after)])].sort((a,b)=>a-b);
  const sample=(points,t)=>{
    const position=t*(points.length-1);
    const i=Math.floor(position);
    const from=points[i],to=points[i+1]??from;
    return from.map((value,axis)=>value+(to[axis]-value)*(position-i));
  };
  return progress.map(t=>[sample(before,t),sample(after,t)]);
}
