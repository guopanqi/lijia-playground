import {exercises} from '../catalog.js';
// 深蹲（Squat）结构化科学规范。
// 本文件是 3D 动画与语音教练的共同真相源（Single Source of Truth）。
// 理论依据见同目录 theory.md。

export const SQUAT_SPEC = {
  id: 'squat',
  name: exercises.squat,
  enName: 'Squat',
  family: 'squat',
  pattern: 'squat',
  metric: 'reps',

  // 1. 当前示范人体的固定尺寸，单位米。关节角度由动作实时解算。
  biomechanics: {
    stance: .402, toeOutDeg: 17, ankleHeight: .096, heel: .084, toe: .198,
    shin: .433, thigh: .445, pelvis: .19, torso: .485, shoulder: .384,
    upperArm: .304, forearm: .258,
  },

  // 2. 肌群激活强度（0~1），按阶段驱动 3D 肌肉发光
  muscles: {
    labels: {
      quads: '股四头肌',
      glutes: '臀大肌',
      hamstrings: '腘绳肌',
      core: '核心与竖脊肌',
      calves: '小腿肌群',
    },
    activationByPhase: {
      idle:       { quads: 0.08, glutes: 0.08, hamstrings: 0.05, core: 0.10, calves: 0.05 },
      ready:      { quads: 0.18, glutes: 0.15, hamstrings: 0.10, core: 0.35, calves: 0.12 },
      eccentric:  { quads: 0.78, glutes: 0.48, hamstrings: 0.36, core: 0.58, calves: 0.22 },
      bottom:     { quads: 0.68, glutes: 0.82, hamstrings: 0.48, core: 0.76, calves: 0.26 },
      concentric: { quads: 0.96, glutes: 0.96, hamstrings: 0.65, core: 0.72, calves: 0.32 },
      top:        { quads: 0.25, glutes: 0.35, hamstrings: 0.18, core: 0.30, calves: 0.12 },
      rest:       { quads: 0.05, glutes: 0.05, hamstrings: 0.05, core: 0.08, calves: 0.05 },
    },
  },

  // 3. 节奏档位（单位：秒）
  tempoPresets: {
    normal:  { label: '标准 2-0.5-1.5', eccentric: 2.0, bottom: 0.5, concentric: 1.5, top: 0.5 },
    slow:    { label: '慢速 3-1-2',     eccentric: 3.0, bottom: 1.0, concentric: 2.0, top: 0.8 },
    control: { label: '深控 4-1.5-2',   eccentric: 4.0, bottom: 1.5, concentric: 2.0, top: 1.0 },
    brisk:   { label: '轻快 1.5-0.2-1', eccentric: 1.5, bottom: 0.2, concentric: 1.0, top: 0.3 },
  },

  // 4. 语音教练提示词
  cues: {
    setup: '双脚略宽于肩，脚尖微微朝外，胸口挺直。',
    breathing: {
      eccentric: '下蹲吸气稳住腰腹',
      concentric: '站起呼气',
    },
    external: ['屁股往后坐', '膝盖朝脚尖外展', '脚跟踩实地面', '胸口保持朝前'],
    compensations: {
      kneeValgus: '膝盖往外推，别内扣',
      heelLift:   '脚跟压实地面，重心往后放',
      shallow:    '再蹲深一点，大腿尽量平行地面',
      roundBack:  '胸口朝前，腰背挺直',
    },
  },

  // 5. 默认周期计划模板（用于 V1 单动作验证）
  defaultWeeklyPlan: {
    sessionsPerWeek: 3,
    sets: 4,
    reps: 10,
    restSec: 45,
    warmupSec: 15,
    prepSec: 10,
    resumePrepSec: 5,
    tempo: 'normal',
  },
};
