export function validateSequence(score,{fields,names,muscles}) {
  const check = (test, message) => { if (!test) throw Error(message); };
  const range = (v,min,max) => Number.isFinite(v) && v >= min && v <= max;
  check(score?.version === 1 && score.poses && Array.isArray(score.steps), '需要 version 1、poses 和 steps');
  check(score.steps.length >= 2 && score.steps.length <= 24, '每轮需要 2 到 24 段');
  for (const [name, pose] of Object.entries(score.poses)) {
    check(/^[a-zA-Z][\w-]{0,30}$/.test(name), '姿势名须用字母开头');
    for (const [k,[label,min,max]] of Object.entries(fields)) {
      check(range(pose?.[k],min,max), name+' 的'+label+'应在 '+min+' 至 '+max+' 之间');
    }
  }
  score.steps.forEach((step,i) => {
    const prefix = '第 '+(i+1)+' 段';
    check(step && Object.hasOwn(names,step.phase) && Object.hasOwn(score.poses,step.to), prefix+'的阶段或目标姿势不存在');
    check(range(step.seconds,.1,12), prefix+'时长需在 0.1 至 12 秒之间');
    check(['smooth','linear'].includes(step.ease), prefix+'仅支持 smooth 或 linear');
    for (const k in muscles) check(range(step.emphasis?.[k],0,1),prefix+'的 '+k+' 权重应在 0 到 1 之间');
  });
  return score;
}
export const duration = score => score.steps.reduce((n,s) => n+s.seconds,0);

export function sampleSequence(score,progress,{fields,muscles,solve}) {
  let t = Math.max(0, Math.min(1,progress))*duration(score);
  const steps = score.steps;
  let i = 0;
  while (i < steps.length-1 && t >= steps[i].seconds-1e-9) t -= steps[i++].seconds;
  const step = steps[i], prev = steps.at(i-1);
  const a = score.poses[prev.to], b = score.poses[step.to];
  const x = Math.max(0, Math.min(1,t/step.seconds));
  const u = step.ease === 'linear' ? x : x*x*(3-2*x);
  const pose = {}, activation = {};
  for (const k in fields) pose[k] = a[k]+(b[k]-a[k])*u;
  // 固定采样结果，不依赖上一次播放或拖动的方向。
  const fade = Math.min(1,t/.14, x*3);
  for (const k in muscles) activation[k] = prev.emphasis[k]+(step.emphasis[k]-prev.emphasis[k])*Math.max(0,fade);
  return {index:i, phase:step.phase, pose, activation, ...solve(pose)};
}

