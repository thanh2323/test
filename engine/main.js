// Điểm vào chính của Survival Engine — nạp lõi, khí quyển, (nhân vật/bối cảnh/HUD ở Tasks 4–5) và S.props theo tập
import * as ctx from './core/ctx.js';
import * as anim from './core/anim.js';
import * as atmo from './look/atmosphere.js';
import * as textures from './look/textures.js';
import { draw } from './core/render.js';
import { initReady } from './core/lint.js';

// [Task 4] Nhân vật Anh Áo Vàng, 6+1 bối cảnh sinh tồn VN & 8 đạo cụ sinh tồn
import './look/world/survival_sets.js';
import './elements/hero_aovang.js';
import './elements/survival_props.js';
// [Task 5] HUD sinh tồn kính mờ, radar, lựa chọn A/B, phụ đề Shorts & chữ
import './overlays/survival_hud.js';
import './overlays/text.js';

const propsTask = ctx.S.props ? import(ctx.S.props) : Promise.resolve();
initReady(propsTask);

window.ENGINE = {
  ...ctx,
  anim,
  atmo,
  textures,
  draw,
};
