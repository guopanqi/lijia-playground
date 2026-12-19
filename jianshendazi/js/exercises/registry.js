// 模块化动作库注册表。
// 每个动作是独立目录（js/exercises/<id>/），包含：
//   - spec.js       结构化科学规范（生物力学、肌群激活、节奏档位、口令、默认计划）
//   - theory.md     人类可读的运动科学依据
//   - animation.js  可控 3D 场景模块（导出统一控制器接口）
// 未来扩展新动作（如俯卧撑、臀桥、平板支撑）只需新增目录并在此注册。

import { SQUAT_SPEC } from './squat/spec.js';
import { createSquatScene } from './squat/animation.js';

export const EXERCISE_MODULES = {
  squat: {
    id: 'squat',
    spec: SQUAT_SPEC,
    createScene: createSquatScene,
  },
};

export function getExerciseModule(id = 'squat') {
  return EXERCISE_MODULES[id] || EXERCISE_MODULES.squat;
}

export function listExerciseSpecs() {
  return Object.values(EXERCISE_MODULES).map((m) => m.spec);
}
