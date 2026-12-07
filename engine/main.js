// Điểm vào chính của Survival Engine — nạp lõi, khí quyển, động cơ 3D (Tasks 1–5) và S.props theo tập
import * as ctx from './core/ctx.js';
import * as anim from './core/anim.js';
import * as atmo from './look/atmosphere.js';
import * as textures from './look/textures.js';
import * as pbr from './3d/pbr_textures.js';
import * as fx3d from './3d/materials_and_fx.js';
import * as renderer3d from './3d/renderer3d.js';
import { draw } from './core/render.js';
import { initReady } from './core/lint.js';

// [Task 4] Nhân vật Anh Áo Vàng, 6+1 bối cảnh sinh tồn VN & 8 đạo cụ sinh tồn
import './look/world/survival_sets.js';
import './elements/hero_aovang.js';
import './elements/survival_props.js';
// [3D Engine] Đạo cụ 3D & kho bối cảnh 3D (Tasks 2–5)
import './3d/props_3d.js';
import './3d/sets/index.js';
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
  pbr,
  fx3d,
  renderer3d,
  draw,
};
