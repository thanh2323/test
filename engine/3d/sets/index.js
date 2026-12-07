// Bộ đăng ký bối cảnh 3D (SET_3D) — 3 flagship sets (Task 4) và 4 sets còn lại (Task 5)
import { SET_3D } from '../../core/ctx.js';
import { buildCorridorBlackout } from './corridor_blackout.js';
import { buildRooftopStorm } from './rooftop_storm.js';
import { buildCutaway3D } from './cutaway_3d.js';
import { buildBasementB2 } from './basement_b2.js';
import { buildSupermarketDark } from './supermarket_dark.js';
import { buildFloodedStreet } from './flooded_street.js';
import { buildForestCamp } from './forest_camp.js';

SET_3D.corridor_blackout = buildCorridorBlackout;
SET_3D.rooftop_storm = buildRooftopStorm;
SET_3D.cutaway_3d = buildCutaway3D;
SET_3D.basement_b2 = buildBasementB2;
SET_3D.supermarket_dark = buildSupermarketDark;
SET_3D.flooded_street = buildFloodedStreet;
SET_3D.forest_camp = buildForestCamp;

export {
  SET_3D,
  buildCorridorBlackout,
  buildRooftopStorm,
  buildCutaway3D,
  buildBasementB2,
  buildSupermarketDark,
  buildFloodedStreet,
  buildForestCamp,
};
