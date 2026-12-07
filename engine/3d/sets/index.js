// Bộ đăng ký bối cảnh 3D (SET_3D) — 3 flagship sets (Task 4) và 4 sets còn lại (Task 5)
import { SET_3D } from '../../core/ctx.js';
import { buildCorridorBlackout } from './corridor_blackout.js';
import { buildRooftopStorm } from './rooftop_storm.js';
import { buildCutaway3D } from './cutaway_3d.js';

SET_3D.corridor_blackout = buildCorridorBlackout;
SET_3D.rooftop_storm = buildRooftopStorm;
SET_3D.cutaway_3d = buildCutaway3D;

// [Task 5] basement_b2, supermarket_dark, flooded_street, forest_camp

export {
  SET_3D,
  buildCorridorBlackout,
  buildRooftopStorm,
  buildCutaway3D,
};
