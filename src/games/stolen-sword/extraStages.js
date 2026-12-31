// New encounters reuse the upstream water arena and combat rules.
import waterStage from '../../../third_party/github-games/stolen-sword/src/stages/stage3'
import {
  circularMovement,
  slideIn,
} from '../../../third_party/github-games/stolen-sword/src/animation'
import {
  KEY_STAGE_INITIATE,
  KEY_STAGE_WAVES,
  KEY_STAGE_ENDING_CUT_SCENE,
} from '../../../third_party/github-games/stolen-sword/src/constants'
import {
  enemy,
  shell,
  firework,
} from '../../../third_party/github-games/stolen-sword/src/helper/enemy'
import {
  drawCaption,
  wipe,
} from '../../../third_party/github-games/stolen-sword/src/helper/graphic'
import {
  $backgroundColor,
  $backgroundV,
  effects,
} from '../../../third_party/github-games/stolen-sword/src/state'

function guard(glyph, x, y, armored = false, shoots = false, pace = 6000) {
  const actions = [slideIn(1800, x < 0 ? -260 : 260, y + 180), circularMovement(pace, 30, 35, 1800)]
  if (shoots) actions.push(firework(4, 5500, 2200, 0.2))
  return (armored ? shell : enemy)(glyph, x, y, actions)
}

export default [
  {
    ...waterStage,
    [KEY_STAGE_INITIATE]() {
      waterStage[KEY_STAGE_INITIATE]()
      $backgroundColor.$ = '#d6e5df'
      $backgroundV.$ = 0.35
    },
    [KEY_STAGE_WAVES]: [
      () => [guard('竹', -100, 130), guard('林', 100, 210)],
      () => [guard('叶', -130, 100), guard('木', 0, 240, true), guard('枝', 130, 160)],
      () => [guard('风', -130, 230, false, true), guard('山', 130, 100, true)],
      () => [guard('青', -140, 100, true), guard('石', 0, 270), guard('泉', 140, 160, true)],
      () => [
        guard('影', -120, 230, false, true),
        guard('松', 120, 230, false, true),
        guard('径', 0, 90, true),
      ],
      () => [
        guard('霜', -140, 110, true),
        guard('竹', 140, 110, true),
        guard('峰', 0, 270, true, true),
      ],
    ],
    [KEY_STAGE_ENDING_CUT_SCENE]: [
      [() => drawCaption('竹影渐远，剑光仍在前方。'), 500, true],
      [() => effects.push(wipe())],
      [() => {}, 1000],
    ],
  },
  {
    ...waterStage,
    [KEY_STAGE_INITIATE]() {
      waterStage[KEY_STAGE_INITIATE]()
      $backgroundColor.$ = '#e4dbe8'
      $backgroundV.$ = 0.65
    },
    [KEY_STAGE_WAVES]: [
      () => [guard('舟', -120, 120, true), guard('帆', 120, 230, false, true)],
      () => [guard('波', -140, 210), guard('澜', 0, 100, true), guard('潮', 140, 210, false, true)],
      () => [guard('月', -130, 100, true, false, 4500), guard('星', 130, 260, false, true, 4500)],
      () => [
        guard('渡', -140, 100, true),
        guard('桥', 0, 270, false, true),
        guard('岸', 140, 100, true),
      ],
      () => [
        guard('回', -140, 230, true, false, 4500),
        guard('流', 140, 230, true, false, 4500),
        guard('浪', 0, 100, false, true),
      ],
      () => [
        guard('归', -140, 100, true, true),
        guard('航', 140, 100, true, true),
        guard('光', 0, 270, true, false, 4000),
      ],
    ],
    [KEY_STAGE_ENDING_CUT_SCENE]: [
      [() => drawCaption('越过回澜，继续向群山追去。'), 500, true],
      [() => effects.push(wipe())],
      [() => {}, 1000],
    ],
  },
]
