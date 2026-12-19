// IDs stay stable across saved scores and URLs. Add English to ambiguous names.
export const exercises={
  squat:'深蹲',
  bridge:'臀桥',
  proneY:'俯卧 Y 字抬臂',
  birdDog:'鸟狗式（Bird Dog）',
  plank:'平板支撑',
  deadBug:'死虫式（Dead Bug）',
  pushup:'俯卧撑',
};

export function selectExercise(select,requested){
  select.replaceChildren(...Object.entries(exercises).map(([id,name])=>new Option(name,id)));
  select.value=Object.hasOwn(exercises,requested)?requested:'squat';
  return select.value;
}
