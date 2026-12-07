// Điểm vào chính của Survival Engine — nạp lõi, khí quyển, (nhân vật/bối cảnh/HUD ở Tasks 4–5) và S.props theo tập
import * as ctx from './core/ctx.js';
import * as anim from './core/anim.js';
import * as atmo from './look/atmosphere.js';
import { draw } from './core/render.js';
import { initReady } from './core/lint.js';

// [Task 4] Import hero_aovang.js, survival_sets.js, survival_props.js tại đây
// [Task 5] Import survival_hud.js, text.js tại đây

const propsTask = ctx.S.props ? import(ctx.S.props) : Promise.resolve();
initReady(propsTask);

window.ENGINE = {
  ...ctx,
  anim,
  atmo,
  draw,
};
