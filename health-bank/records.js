export const TYPES = ['睡','食','动','情','便'];
export const RECORD_VERSION = 4;

export function movementFacts(record) {
  if(record.movement)return record.movement;
  const tag=record.tags?.[0];
  if(tag==='步数')return {kind:'steps',steps:record.amount};
  if(tag==='晒太阳')return {kind:'sunlight',minutes:record.amount};
  return {kind:'activity',minutes:record.amount,intensity:tag==='中等强度'?'moderate':undefined};
}

export const MOVEMENT_INTENSITIES = {light:'低强度',moderate:'中等强度',vigorous:'高强度'};

export const MEALS = {'早':'早餐','午':'午餐','晚':'晚餐','加餐':'加餐'};
export const FOOD_TRAITS = ['清淡均衡','蔬果丰富','油重','甜饮','油重／甜饮','饮酒'];
export const MOODS = {positive:'开心／放松',negative:'负面感受'};
export const BOWEL_STATES = ['顺畅','不畅','腹泻','未排便'];

export function mood(record) {
  if(record.feeling!==undefined)return record.feeling;
  if(record.tags?.includes('开心／放松'))return 'positive';
  if(record.tags?.some(Boolean))return 'negative';
  return '';
}

export function bowelState(record) {
  return record.bowelStatus ?? record.tags?.find(tag=>BOWEL_STATES.includes(tag));
}

export function hasBlood(record) {
  return record.bloodPresent ?? record.tags?.includes('便血') ?? false;
}
