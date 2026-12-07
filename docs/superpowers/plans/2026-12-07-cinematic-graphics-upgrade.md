# Cinematic Graphics Upgrade (Phương án B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the deterministic Canvas2D Survival Engine (`engine/`) from flat vector cartoon visuals to Cinematic Graphic Novel quality (procedural surface textures, 3-plane parallax + closeup DOF, physical lighting & film color grading, anatomical scene-lit Hero IP, detailed 3-layer VN sets & props) and sync the Brand Kit & Survival Visual Catalog.

**Architecture:** Keep pure deterministic Canvas2D rendering (`Playwright + FFmpeg`) with zero WebGL dependencies and zero `Math.random()`. Add an offscreen-cached procedural texture library (`engine/look/textures.js`), extend `engine/core/render.js` with a 3-plane parallax (`far`/`mid`/`fg`) and optional backdrop-blur DOF pipeline while preserving full `BG_SET` backward compatibility, enrich `engine/look/atmosphere.js` with physical light/weather effects and split-toning, overhaul `hero_aovang.js` and `survival_props.js` with graphic-novel anatomy and scene-aware bounce lighting, and upgrade all 7 `survival_sets.js` environments with color-held lineart, textures, AO, and foreground framing.

**Tech Stack:** ES Modules Canvas2D (`engine/`), Node.js + Playwright (`scripts/render.mjs`, `scripts/lib/scene.mjs`, `tests/*.mjs`), Python 3 + Pillow (`scripts/brand_kit.py`, `scripts/survival_catalog.py`, `scripts/brain_index.py`).

**Spec:** `docs/superpowers/specs/2026-12-07-cinematic-graphics-upgrade-design.md`

## Global Constraints

- 100% isolated inside `/home/thanh2323/duanmoi`; never read, import, or link outside this directory.
- Pure deterministic Canvas2D code only; zero `Math.random()`, zero WebGL shaders, zero AI video/image assets.
- Preserve all 3 Hero IP Anchors: Parka `#E5A319` / `#FFD562`, Backpack `#2D4034`, Bedroll `#C8502C`.
- Strictly enforce atmosphere ceilings: `grain <= 0.045`, `vignette <= 0.52`; maintain `rooftop_storm(day)` minus `corridor_blackout(night)` luminance gap `>= 35`.
- Preserve static introspection contract in `scripts/lib/scene.mjs`: top-level `E.hero_aovang`, `E.prop`, all 8 `PROP.*`, all 7 `BG_SET.*`, and `O.*` registrations.
- Never call `c.fillText` inside `BG_SET` or `BG_LAYERS` (keep architectural text as vector paths so `engine/core/lint.js` reports 0 false positives).
- 100% backward compatibility with existing `scene.json` payloads (new options `dof`, `fg`, `light`, `godRays`, `lightning`, `embers`, `splashes`, `splash` must all be optional with smart defaults).
- Never `git push`; local commits only per task.

## Review Focus

1. **Canvas state leak (`c.filter` / `globalCompositeOperation`):** After DOF blur or blend-mode lighting/postfx, `c.filter` must always return to `'none'` and `c.globalCompositeOperation` to `'source-over'` so HUD overlays (`O.*`), `lint.js`, and transitions (`fade`/`whip`) never blur or corrupt — pinned in Tasks 2 and 3.
2. **Foreground (`fg`) framing obstructing 9:16 portrait HUD/captions:** Foreground framing must stay near outer edges so 9:16 Shorts captions and HUD pass `lintScene` with 0 issues, and `bg.fg === false` must suppress `fg` completely — pinned in Tasks 3, 5, and 6.
3. **Closeup DOF on fallback backdrop & during transitions:** Auto-DOF (`pose: 'closeup_face'`) must work without throwing or blanking when a shot has no `bg.set` (fallback gradient) and across `fade`/`whip` transitions — pinned in Task 3.
4. **Night lighting washing out Hero IP yellow parka:** Dynamic night ambient tint and bounce lighting must keep yellow parka anchor pixels clearly yellow and readable in both `night` and `day` renders — pinned in Task 4.
5. **Luminance compression / crushed blacks:** Adding textures, AO, foreground silhouettes, and split-toning must keep night scenes readable (`mean >= 14`) while preserving `day - night >= 35` — pinned in Tasks 2 and 5.

## File Structure

- Create: `engine/look/textures.js` — Offscreen-cached procedural texture tiles & patterns (`concrete`, `wetFloor`, `rainGlass`, `organicFog`).
- Modify: `engine/core/ctx.js` — Add `BG_LAYERS` registry alongside `BG_SET`.
- Modify: `engine/main.js` — Import and expose `textures` on `window.ENGINE`.
- Modify: `engine/look/atmosphere.js` — Upgrade `drawFlashlightBeam`, `drawRain`, `applyAtmospherePostFX`; add `drawGodRays`, `drawLightningFlash`, `drawHalation`, `drawAmbientOcclusion`, `drawEmbers`.
- Modify: `engine/core/render.js` — Implement 3-plane parallax (`far`/`mid`/`fg`), optional/auto closeup DOF backdrop blur, and new `atmo` triggers (`godRays`, `lightning`, `embers`).
- Modify: `engine/elements/hero_aovang.js` — Full graphic-novel redesign (~6-head anatomy, 2-eye 3/4 face, contoured parka/hands/pack, scene-aware bounce lighting & cast shadows).
- Modify: `engine/elements/survival_props.js` — Upgrade all 8 `PROP.*` with AO shadows, material highlights, micro-details, and `0.75×` line weight hierarchy.
- Modify: `engine/look/world/survival_sets.js` — Upgrade all 7 sets to 3-layer (`far`/`mid`/`fg`) `BG_LAYERS` + backward-compatible `BG_SET` with color-held lineart, textures, AO, and rich VN architectural details.
- Create: `tests/test_cinematic_graphics.mjs` — Dedicated Playwright verification suite covering all new cinematic graphics features and all 5 Review Focus conditions.
- Modify (only if framing needs micro-adjustment): `scripts/brand_kit.py`, `scripts/survival_catalog.py`.
- Regenerate: `brand/avatar-chinh.png`, `brand/visual-lab/thumb-16x9-mau.jpg`, `brand/visual-lab/thumb-9x16-mau.jpg`, `brand/visual-lab/survival-catalog.jpg`.
- Update: `brain/rules/visual-style.md` + regenerate `brain/INDEX.md` via `python3 scripts/brain_index.py`.

---

### Task 1: Procedural Texture Cache & `BG_LAYERS` Registry

**Files:**
- Create: `engine/look/textures.js`
- Modify: `engine/core/ctx.js:200-210`
- Modify: `engine/main.js:1-24`
- Create: `tests/test_cinematic_graphics.mjs`

**Interfaces:**
- Consumes: `c, rng, hash, rgba, clamp` from `engine/core/ctx.js`.
- Produces:
  - `BG_LAYERS` exported from `engine/core/ctx.js` (plain object `{}`).
  - From `engine/look/textures.js` (also exposed as `window.ENGINE.textures`):
    - `getConcreteTile(variant = 'night') -> HTMLCanvasElement` (cached 256×256 tileable concrete/plaster + vertical damp streaks)
    - `getConcretePattern(variant = 'night') -> CanvasPattern | null` (cached `c.createPattern(..., 'repeat')`)
    - `getWetFloorTile(variant = 'night') -> HTMLCanvasElement` (cached 256×256 tileable scuffed wet floor sheen)
    - `getWetFloorPattern(variant = 'night') -> CanvasPattern | null`
    - `getRainGlassOverlay(seed = 'storm') -> HTMLCanvasElement` (cached 256×256 vertical rain streaks & condensation beads)
    - `getOrganicFogTile(seed = 'fog') -> HTMLCanvasElement` (cached 256×256 soft radial-blob cloud/mist tile)
    - `fillTexturedRect(x, y, w, h, pattern, alpha = 0.14, composite = 'overlay') -> void`
    - `clearTextureCache() -> void`

- [ ] **Step 1: Write the failing test in `tests/test_cinematic_graphics.mjs`**

Create `tests/test_cinematic_graphics.mjs` with section 1 (`testTexturesAndRegistry`) checking:
- `engine/look/textures.js` exists and contains zero `Math.random(`.
- `window.ENGINE.BG_LAYERS` is an object and `window.ENGINE.textures` exports all 8 functions.
- `getConcreteTile('night') === getConcreteTile('night')` (memoized cache hit), dimensions `256×256`, pixel luminance variance `>= 10`.
- `getConcreteTile('night') !== getConcreteTile('day')`.
- `getWetFloorTile('night')`, `getRainGlassOverlay('storm')`, `getOrganicFogTile('fog')` each have non-zero pixel variance and identical PNG data URLs after `clearTextureCache()` + regenerate (100% deterministic).

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/test_cinematic_graphics.mjs`
Expected: FAIL (missing `engine/look/textures.js` / `BG_LAYERS`).

- [ ] **Step 3: Add `BG_LAYERS` to `engine/core/ctx.js`, create `engine/look/textures.js`, and wire `engine/main.js`**

- In `engine/core/ctx.js`: add `export const BG_LAYERS = {};` right after `export const BG_SET = {};`.
- In `engine/look/textures.js`: implement the 4 deterministic offscreen tile builders (256×256 each) using `rng(hash(...))` with a module-level `Map` cache for tiles and patterns, plus `fillTexturedRect` (wraps `c.save()`/`c.restore()`, sets `globalAlpha` and `globalCompositeOperation`, restores cleanly) and `clearTextureCache()`.
  - Concrete variants: `'night'`, `'day'`, `'dusk'`, `'b2'` — subtle organic grain + low-contrast plaster blotches + faint vertical rain-stain streaks.
  - WetFloor variants: `'night'`, `'day'`, `'dusk'` — fine micro-speckle + subtle horizontal reflection smears.
  - RainGlass: translucent vertical drip trails + soft circular condensation beads.
  - OrganicFog: layered low-alpha overlapping soft radial puffs that tile cleanly.
- In `engine/main.js`: `import * as textures from './look/textures.js';` and include `textures` on `window.ENGINE`.

- [ ] **Step 4: Run tests to verify pass**

Run: `node tests/test_cinematic_graphics.mjs && node tests/test_engine_core.mjs`
Expected: PASS on both.

- [ ] **Step 5: Commit**

```bash
git add engine/look/textures.js engine/core/ctx.js engine/main.js tests/test_cinematic_graphics.mjs
git commit -m "feat(engine): add deterministic offscreen texture cache and BG_LAYERS registry"
```

---

### Task 2: Physical Cinematic Lighting, Weather & Film Split-Toning (`engine/look/atmosphere.js`)

**Files:**
- Modify: `engine/look/atmosphere.js:1-303`
- Modify: `tests/test_cinematic_graphics.mjs`

**Interfaces:**
- Consumes: `S, W, H, K, c, TAU, clamp, lerp, hash, rng, T, rgba` from `engine/core/ctx.js`.
- Produces (exported from `engine/look/atmosphere.js` and exposed on `window.ENGINE.atmo`):
  - Existing (backward-compatible signatures + optional options):
    - `drawFlashlightBeam(x0, y0, angle = 0, len = 720 * K, spread = 0.34, t = 0, alpha = 0.32, color = null, opts = {})` — supports `opts.splash` (default `true`: draws warm elliptical wall/surface bounce pool at beam end), `opts.lensStreak` (default `true`: subtle horizontal anamorphic lens flare at emitter), and subtle internal volumetric rays.
    - `drawDustCone(x0, y0, angle, len, spread, t, count, seed)` — preserved.
    - `drawRain(x, y, w, h, t, count, slant, opts)` — supports optional `opts.splashes: { y, count, color, alpha }` drawing deterministic animated surface splash V-sprays & ripples along `y`.
    - `drawFloorSpill(poly, col, alpha)` — preserved.
    - `drawMist(y0, y1, col, alpha, t)` — preserved.
    - `applyAtmospherePostFX(opts)` — adds subtle mood-aware cinematic split-toning (`opts.grade !== false`, alpha `0.06–0.09` via `soft-light`) while strictly clamping `grain <= 0.045` and `vig <= 0.52`, and guarantees `c.globalCompositeOperation === 'source-over'` and `c.filter === 'none'` on return.
  - New:
    - `drawGodRays(opts = {})` — `{ x0, y0, angle = 0.52, spread = 0.55, len = Math.max(W, H) * 1.15, count = 6, color = null, alpha = 0.16, t = 0, seed = 'godrays' }`.
    - `drawLightningFlash(t = 0, opts = {})` — `{ period = 9.5, phase = 1.4, intensity = 0.38, color = '#D8F3FF', region = null }` -> returns numeric flash strength `0..1` so sets can also brighten distant silhouettes/windows synchronously.
    - `drawHalation(x, y, r, color = '#2DD4BF', alpha = 0.36)` — two-layer photographic halation glow (tight bright core + wider tinted film-bloom halo) in `screen` mode.
    - `drawAmbientOcclusion(x, y, w, h, side = 'bottom', alpha = 0.42, color = '#04090F')` — directional soft shadow strip (`'top' | 'bottom' | 'left' | 'right'`) for wall-floor seams, ceiling corners, and under-prop contact.
    - `drawEmbers(x, y, w, h, t = 0, opts = {})` — `{ count = 28, color = '#FF9B42', coreColor = '#FFF3C4', speed = 42, drift = 18, alpha = 0.8, seed = 'embers' }` for rising campfire embers or cold drifting spores.

- [ ] **Step 1: Add failing tests for new atmosphere APIs & Review Focus #1/#5 to `tests/test_cinematic_graphics.mjs`**

Add section 2 (`testCinematicAtmosphere`) asserting:
- All 5 new exports exist on `window.ENGINE.atmo`.
- `drawGodRays`, `drawHalation`, `drawAmbientOcclusion`, `drawEmbers` each visibly alter pixels on a dark canvas (mean delta > 1.5 for light functions, mean drop > 1.5 for AO on mid-gray canvas).
- `drawFlashlightBeam(..., { splash: true })` illuminates the beam endpoint (`x0 + len * 0.95`) brighter than `{ splash: false }`.
- `drawRain(..., { splashes: { y: 920, count: 24 } })` draws visible splash pixels near `y = 920`.
- `drawLightningFlash(t, { period: 4, phase: 0.5 })` returns `> 0.2` during its flash window (`t = 0.52`) and `=== 0` outside (`t = 2.5`), deterministically.
- `applyAtmospherePostFX({ t: 0.5, grain: 0.5, vig: 0.99 })` leaves `c.globalCompositeOperation === 'source-over'` and `c.filter === 'none'`, and does not crush a mid-tone frame to black (center luminance retains >= 75% of input).

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/test_cinematic_graphics.mjs`
Expected: FAIL (new exports undefined).

- [ ] **Step 3: Implement upgrades & new exports in `engine/look/atmosphere.js`**

- Upgrade `drawFlashlightBeam` (keep exact default parameters; add 9th parameter `opts = {}`), `drawRain` (add splash loop inside existing clipped pass when `opts.splashes` is set), and `applyAtmospherePostFX` (add subtle split-toning pass before vignette/grain, strictly preserving `MAX_GRAIN_ALPHA = 0.045` and `MAX_VIGNETTE_ALPHA = 0.52`).
- Implement `drawGodRays`, `drawLightningFlash`, `drawHalation`, `drawAmbientOcclusion`, `drawEmbers` using `rng(hash(...))` and `c.save()`/`c.restore()`.

- [ ] **Step 4: Run tests to verify pass**

Run: `node tests/test_cinematic_graphics.mjs && node tests/test_engine_core.mjs`
Expected: PASS on both.

- [ ] **Step 5: Commit**

```bash
git add engine/look/atmosphere.js tests/test_cinematic_graphics.mjs
git commit -m "feat(engine): add god rays, lightning, halation, AO, embers, and film split-toning"
```

---

### Task 3: 3-Plane Parallax Camera & Optional Closeup DOF Pipeline (`engine/core/render.js`)

**Files:**
- Modify: `engine/core/render.js:1-265`
- Modify: `tests/test_cinematic_graphics.mjs`

**Interfaces:**
- Consumes: `BG_LAYERS, BG_SET` from `engine/core/ctx.js`; `drawGodRays, drawLightningFlash, drawEmbers` from `engine/look/atmosphere.js`.
- Produces:
  - `BG_LAYERS.<name>` contract: `{ far?: (bg, t, tl, sh) => void, mid?: (bg, t, tl, sh) => void, fg?: (bg, t, tl, sh) => void, defaultFg?: boolean }`.
  - Shot schema extensions (all optional):
    - `sh.bg.fg`: `boolean` (overrides `layer.defaultFg ?? true`; `false` disables `fg` pass).
    - `sh.dof`: `false | { blur?: number }` (when omitted, auto-applies `{ blur: 3.5 }` if `sh.els` has an active `hero_aovang` with `pose === 'closeup_face'`).
    - `sh.atmo.godRays`, `sh.atmo.lightning`, `sh.atmo.embers`: optional configs wired in `drawShotAtmosphere`.

- [ ] **Step 1: Add failing tests for 3-plane parallax, auto/explicit DOF, fallback closeup, transitions, and filter reset to `tests/test_cinematic_graphics.mjs`**

Add section 3 (`testParallaxAndDOF`) testing:
- Register a temporary synthetic `BG_LAYERS.__test_parallax` with distinct colored vertical bars in `far` (red), `mid` (green), and `fg` (blue).
  - Render at `cam: { mode: 'still', x: 0, y: 0 }` vs `cam: { mode: 'still', x: 100, y: 0 }`: assert the horizontal centroid shift of the `far` bar is ~`48px` (±8), `mid` bar is ~`100px` (±8), and `fg` bar is ~`132px` (±8).
  - Render with `bg: { set: '__test_parallax', fg: false }`: assert blue `fg` pixels are absent.
- DOF test: render a shot with sharp alternating stripes in background + a `hero_aovang` (`pose: 'closeup_face'`):
  - With default auto-DOF vs `sh.dof: false`: assert high-frequency edge contrast in a background-only patch is significantly softer with auto-DOF than with `sh.dof: false`, while hero region remains sharp.
  - Review Focus #3: render `pose: 'closeup_face'` on a shot with NO `bg.set` (fallback backdrop) and across a `fade` transition from a previous shot: assert 0 runtime errors, non-empty frame, byte-identical determinism on repeat render.
  - Review Focus #1: assert `c.filter === 'none'` and `c.globalCompositeOperation === 'source-over'` after rendering a DOF shot.

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/test_cinematic_graphics.mjs`
Expected: FAIL (`BG_LAYERS` not used / no parallax or DOF).

- [ ] **Step 3: Implement 3-plane parallax & offscreen DOF buffer in `engine/core/render.js`**

- Add a dedicated offscreen `bgCanvas`/`bgCtx` inside `ensureBuffers()` (never colliding with transition `bufCanvas`/`curCanvas`).
- Add helper `applyCam(ctx2d, cam, parallaxFactor = 1, zoomFactor = 1)` that applies centered rotation, interpolated zoom `lerp(1, cam.zoom || 1, zoomFactor)`, and scaled translation `-(cam.x || 0) * K * parallaxFactor`, `-(cam.y || 0) * K * parallaxFactor`.
- In `renderShot(sh, t)`:
  - Resolve `dofBlur`: if `sh.dof === false` -> `0`; else if `sh.dof && typeof sh.dof.blur === 'number'` -> `clamp(sh.dof.blur, 0, 14) * K`; else if any active element in `sh.els` has `e.type === 'hero_aovang' && e.pose === 'closeup_face'` -> `3.5 * K`; else `0`.
  - When `dofBlur > 0.2`: render `far` (`0.48` pan, `0.72` zoom) + `mid` (`1.0` pan, `1.0` zoom) background + `drawShotAtmosphere` onto `c`, snapshot `cv` into `bgCanvas`, clear `c`, draw `bgCanvas` back with `c.filter = \`blur(${dofBlur.toFixed(2)}px)\`` inside `c.save()`/`c.restore()`, explicitly reset `c.filter = 'none'`, then draw `E.*` world elements at `1.0` cam transform and `fg` layer (`1.32` pan, `1.12` zoom) when enabled.
  - When `dofBlur <= 0.2`: draw `far`, `mid`, `drawShotAtmosphere`, `E.*`, and `fg` directly onto `c` with their respective parallax transforms (zero extra copy overhead!).
  - Fallback to `BG_SET[bgCfg.set]` (drawn at `1.0` cam) when `BG_LAYERS[bgCfg.set]` is not defined, and `drawFallbackBackdrop()` when neither exists.
- Wire `atmo.godRays`, `atmo.lightning`, and `atmo.embers` inside `drawShotAtmosphere`.

- [ ] **Step 4: Run tests to verify pass**

Run: `node tests/test_cinematic_graphics.mjs && node tests/test_engine_core.mjs`
Expected: PASS on both.

- [ ] **Step 5: Commit**

```bash
git add engine/core/render.js tests/test_cinematic_graphics.mjs
git commit -m "feat(engine): add 3-plane parallax camera and optional closeup DOF pipeline"
```

---

### Task 4: Graphic-Novel Hero Redesign (`engine/elements/hero_aovang.js`) & Props Polish (`engine/elements/survival_props.js`)

**Files:**
- Modify: `engine/elements/hero_aovang.js`
- Modify: `engine/elements/survival_props.js`
- Modify: `tests/test_cinematic_graphics.mjs`

**Interfaces:**
- Consumes: `W, H, K, c, TAU, clamp, lerp, seg, eo, eio, T, E, PROP, rrect, rgba` from `engine/core/ctx.js`; `drawFlashlightBeam, drawDustCone, drawHalation` from `engine/look/atmosphere.js`.
- Produces:
  - `E.hero_aovang(e, t, tl, sh)` preserving all existing props (`x, y, s, facing, pose` [6], `expr` [6], `hold` [6], `beam`, `beamLen`, `beamSpread`, `beamAlpha`, `beamColor`, `dustCount`, `dustSeed`, `actionAt`, `blinkAt`, `rimColor`) plus optional `e.light = { ambientTint, bounceColor, bounceStrength, shadowDir }` (auto-derived from `T.time`, `hold`, and `beam` when omitted).
  - `E.prop` and all 8 `PROP.*` (`water_jugs`, `rain_tarp`, `backpack_open`, `radio_wave`, `danger_shadow`, `door_lock`, `battery_pack`, `inox_tank`).

- [ ] **Step 1: Add failing tests for hero dynamic lighting & IP anchor preservation (Review Focus #4) to `tests/test_cinematic_graphics.mjs`**

Add section 4 (`testHeroCinematicLightingAndAnchors`) asserting:
- Render `hero_aovang` at `night` with `hold: 'flashlight', beam: true` vs `beam: false`: measure warm channel brightness (`R + G*0.6 - B`) specifically on the **hero's face & front chest region** (not ahead of the flashlight) -> `beam: true` must visibly bounce warm light onto the hero (`warmDelta >= 4.0`).
- Render `hero_aovang` with explicit `light: { bounceColor: '#2DD4BF', bounceStrength: 0.7 }` vs default -> verify green/cyan channel shift on hero front edge.
- Review Focus #4: Sample hero bounding box in both `night` and `day` renders and verify unmistakable yellow parka pixels (`R > 160 && G > 110 && B < 105`), olive backpack pixels, and terracotta bedroll pixels remain present above minimum pixel counts.
- Verify zero `Math.random(` in `hero_aovang.js` and `survival_props.js`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/test_cinematic_graphics.mjs`
Expected: FAIL (current hero ignores `beam` bounce light on face/chest and ignores `e.light`).

- [ ] **Step 3: Overhaul `engine/elements/hero_aovang.js` to Cinematic Graphic Novel quality**

Preserve all 6 poses (`stand_alert`, `walk_move`, `crouch_hide`, `act_use`, `closeup_face`, `wide_silhouette`), 6 expressions (`focused`, `tense`, `sweat`, `shock`, `relieved`, `determined`), 6 held items (`flashlight`, `radio`, `water`, `tool`, `map`, `none`), and deterministic math:
- **Anatomy & Silhouette (~6 heads):**
  - Contoured Bezier parka torso with natural sloped shoulders, raised windbreaker collar with dark interior shadow, draped layered hood behind neck, wind-flap seam + zipper pull, slanted chest & hip pocket flaps with cast creases, waist/hem fabric folds with subtle wind flutter (`Math.sin(tl * 3.1)`).
  - Sculpted upper-arm & cuffed forearm polygons (replacing uniform round strokes), elbow fold lines, and articulated hand silhouettes (thumb + wrapped fingers tailored to each held item).
  - Tactical trousers with thigh cargo pocket, knee crease folds, ankle taper, and detailed lug-sole boots with toe cap & laces.
  - Structured survival backpack (`#2D4034`) with top lid flap, dual compression straps, dark metallic buckles, side pouch contour, and textured coiled terracotta bedroll (`#C8502C`) with layered spiral end-cap & twin cinch straps.
- **Graphic Novel 3/4 Head & Face:**
  - Defined brow ridge, nose bridge + nostril shadow, cheekbone plane, jaw angle, neck tendon/collar shadow.
  - Two-eye 3/4 framing: full crisp near eye (shaped upper lid, dark-brown iris + dark pupil + specular catchlight) + subtly tucked far eye peeking past nose bridge; tailored brow/eye/mouth shapes + tension crease details across all 6 expressions + translucent animated sweat bead on `sweat`/`shock`.
  - Layered multi-lock hair (`#121B26`) with subtle wind sway on front bangs, cool indigo sheen band, and sharp `rimCol` rim arc.
- **Scene-Aware Dynamic Lighting:**
  - Soft contact shadow + angled directional cast shadow ellipse on ground.
  - Subtle cool shadow-side ambient glaze in `night`/`storm` (`rgba(8, 22, 38, 0.18)` clipped to back/shadow planes only, never muddying the parka highlight).
  - Clipped **front bounce light gradient** on face, neck, front parka chest, and hand when `hold === 'flashlight' && e.beam !== false` (warm `#FFE88A`), or from `e.light.bounceColor` (e.g., EXIT teal `#2DD4BF` / campfire `#FF8A3D`), or warm *Firewatch* sunlight rim slice in `day`/`dusk`.
- **Upgraded `closeup_face` & `wide_silhouette`:** High-detail portrait framing with raised collar, shoulder backpack straps, detailed facial lighting, and cleaner proportions in `wide_silhouette`.

- [ ] **Step 4: Polish all 8 `PROP.*` in `engine/elements/survival_props.js`**

- Upgrade all 8 props (`water_jugs`, `rain_tarp`, `backpack_open`, `radio_wave`, `danger_shadow`, `door_lock`, `battery_pack`, `inox_tank`) with soft layered AO ground shadows, richer 3-tone shading + specular rim highlights, micro-details (water refraction ripples, tarp creases & sky reflection, backpack straps/zippers, deadbolt scratches, eerie backlit halation rim on `danger_shadow`, metallic welded seams on `inox_tank`), and proportional line weights (~0.75× hero outer outline).

- [ ] **Step 5: Run tests to verify pass**

Run: `node tests/test_world_and_hero.mjs && node tests/test_cinematic_graphics.mjs`
Expected: PASS (`216` hero combos, beam toggle, determinism, all 8 props, dynamic bounce lighting, and IP anchor checks all green).

- [ ] **Step 6: Commit**

```bash
git add engine/elements/hero_aovang.js engine/elements/survival_props.js tests/test_cinematic_graphics.mjs
git commit -m "feat(engine): overhaul hero_aovang to graphic-novel anatomy with dynamic lighting and polish survival props"
```

---

### Task 5: 3-Layer Cinematic Upgrade of All 7 VN Survival Sets (`engine/look/world/survival_sets.js`)

**Files:**
- Modify: `engine/look/world/survival_sets.js`
- Modify: `tests/test_cinematic_graphics.mjs`

**Interfaces:**
- Consumes: `BG_SET, BG_LAYERS` from `engine/core/ctx.js`; `getConcretePattern, getWetFloorPattern, getRainGlassOverlay, getOrganicFogTile, fillTexturedRect` from `engine/look/textures.js`; `drawRain, drawFloorSpill, drawMist, drawGodRays, drawLightningFlash, drawHalation, drawAmbientOcclusion, drawEmbers` from `engine/look/atmosphere.js`.
- Produces: Both `BG_LAYERS.<name> = { far, mid, fg, defaultFg }` AND backward-compatible `BG_SET.<name>` (invoking `far`, `mid`, and `fg` when `bg.fg !== false`) for all 7 sets:
  1. `corridor_blackout`
  2. `basement_b2`
  3. `supermarket_dark`
  4. `rooftop_storm`
  5. `flooded_street`
  6. `forest_camp`
  7. `cutaway_plan` (`defaultFg: false`)

- [ ] **Step 1: Add failing tests for 7-set `BG_LAYERS`, parallax response, zero `fillText`, luminance floor, and 9:16 lint safety (Review Focus #2 & #5) to `tests/test_cinematic_graphics.mjs`**

Add section 5 (`testCinematicSets`) asserting:
- `engine/look/world/survival_sets.js` contains zero `Math.random(` and zero `.fillText(` / `.strokeText(`.
- All 7 sets exist in both `window.ENGINE.BG_SET` and `window.ENGINE.BG_LAYERS`, with `typeof far === 'function'` and `typeof mid === 'function'`.
- `BG_LAYERS.cutaway_plan.defaultFg === false`; the other 6 sets have `typeof fg === 'function'` and `defaultFg !== false`.
- On `rooftop_storm` (day) and `corridor_blackout` (night), rendering with `bg.fg: true` vs `bg.fg: false` produces a measurable difference near outer edges while keeping center hero region unobstructed.
- Review Focus #5: `corridor_blackout(night)` mean luminance `>= 14` (not crushed black) AND `rooftop_storm(day) - corridor_blackout(night) >= 35`.
- Review Focus #2: Run `lintScene` on a 9:16 scene with `corridor_blackout(night)` + `rooftop_storm(day)` + `hero_aovang` + `hud_panel` + `captions_short` -> assert `0` lint issues.

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/test_cinematic_graphics.mjs`
Expected: FAIL (`BG_LAYERS` missing all 7 sets).

- [ ] **Step 3: Upgrade all 7 survival sets in `engine/look/world/survival_sets.js`**

Create a helper `registerSet(name, { far, mid, fg, defaultFg = true })` that registers `BG_LAYERS[name]` AND `BG_SET[name]` (so static introspection sees top-level `BG_SET.<name> = ...` — **important:** write explicit top-level `BG_SET.corridor_blackout = ...` etc. so `scripts/lib/scene.mjs` regex if any always matches cleanly!).
Apply consistently across all 7 sets:
- **Color-held lineart:** Use dark tinted architectural ink (e.g., `#0F1E2B` / `#1D3444` / `#283D4D` by set & time) at `1.8–2.8 * K` instead of thick uniform `#091017`.
- **Textures & AO:** Overlay `getConcretePattern` / `getWetFloorPattern` via `fillTexturedRect` and anchor wall/floor/ceiling seams with `drawAmbientOcclusion`.
- **Per-set cinematic upgrades:**
  1. `corridor_blackout`: `far` (storm sky + distant city blocks + subtle deterministic `drawLightningFlash` outside window); `mid` (textured damp concrete corridor, dead ceiling fluorescent tube fixtures, upper conduit pipes, wall-mounted red fire cabinet, wet-glass storm window with `getRainGlassOverlay` + rain + floor spill, deeper warm stairwell crack, emerald EXIT box with `drawHalation` + wet tile reflection); `fg` (dark softly vignetted door jambs on outer left/right 8% edges).
  2. `basement_b2`: `far` (deep receding foggy basement bay + silhouettes of parked cars with subtle tail-light/window glints); `mid` (textured concrete pillars with weathered hazard stripes & `B2` stencil, overhead red sprinkler pipes & cable trays, wet puddle reflections of pulsing red/amber beacon + `drawHalation`, AO seams); `fg` (dark foreground concrete pillar silhouette edge on left/right outer margin).
  3. `supermarket_dark`: `far` (storm clerestory windows casting cold diagonal `drawGodRays` + upper warehouse rafters); `mid` (deep perspective aisles stocked with varied muted-color packaging blocks & fallen boxes on scuffed floor, glowing foggy chiller doors with cold spill, vector hanging aisle signs); `fg` (dark foreground shelf corner / cart rail silhouette on outer edge).
  4. `rooftop_storm`: `far` (*Firewatch* multi-stop sky + organic cloud bands via `getOrganicFogTile` + sunlit halo & diagonal `drawGodRays` on `day`/`dusk` + 3 depth-layered VN apartment skyline ridges with AC units, antennas, water towers, and sparse warm lit dusk/night windows); `mid` (cracked textured concrete rooftop slab, metal safety rail, upgraded brushed-inox tank with intake/outlet plumbing pipes & cast shadow, puddles + `drawRain` with `splashes` when raining); `fg` (dark rooftop parapet corner & thin antenna wire on outer edge).
  5. `flooded_street`: `far` (layered moody sky + distant skyline + diagonal rain/sun shafts); `mid` (VN *nhà ống* tube-houses with corrugated iron *mái tôn* awnings, balcony iron grilles, AC outdoor units, minimalist vertical vector signboxes [zero `fillText`], concrete utility poles with sagging power cables, animated floodwater with **inverted building reflections** & rain ripples/splashes); `fg` (dark overhanging awning/lamppost corner on outer edge).
  6. `forest_camp`: `far` (starry/moonlit highland sky + 4 atmospheric depth ridges of pine silhouettes + subtle moonbeams via `drawGodRays`); `mid` (textured clearing with moss rocks & tree trunks warmed by firelight bounce, detailed survival tent with guy-lines & fabric creases, multi-layer animated campfire with `drawHalation` + rising `drawEmbers`); `fg` (dark pine branch silhouettes framing top/bottom corners).
  7. `cutaway_plan` (`defaultFg: false`): `far` (clean deep blueprint slate + subtle drafting grid glow); `mid` (depth-shaded rooms, crisp structural beams, stairwell/elevator shaft micro-details, tactical pulsing room markers).

- [ ] **Step 4: Run all engine tests to verify pass**

Run: `node tests/test_engine_core.mjs && node tests/test_world_and_hero.mjs && node tests/test_hud_and_captions.mjs && node tests/test_cinematic_graphics.mjs`
Expected: ALL PASS with 0 errors and 0 browser lint issues.

- [ ] **Step 5: Commit**

```bash
git add engine/look/world/survival_sets.js tests/test_cinematic_graphics.mjs
git commit -m "feat(engine): upgrade all 7 VN survival sets to 3-layer cinematic parallax with textures and lighting"
```

---

### Task 6: Brand Kit & Visual Catalog Regeneration, Visual Inspection & Docs Sync

**Files:**
- Modify (if hero scale/offset or new cinematic opts benefit framing): `scripts/brand_kit.py`, `scripts/survival_catalog.py`
- Regenerate: `brand/avatar-chinh.png`, `brand/visual-lab/thumb-16x9-mau.jpg`, `brand/visual-lab/thumb-9x16-mau.jpg`, `brand/visual-lab/survival-catalog.jpg`
- Modify: `brain/rules/visual-style.md`
- Regenerate: `brain/INDEX.md` (via `python3 scripts/brain_index.py`)

**Interfaces:**
- Consumes: Upgraded `engine/` pipeline via `scripts/render.mjs --stills`.
- Produces: Updated official Avatar, sample 16:9 & 9:16 Thumbnails, updated `survival-catalog.jpg`, updated `brain/rules/visual-style.md` & `brain/INDEX.md`, and 100% passing test suite.

- [ ] **Step 1: Regenerate Brand Kit & Survival Visual Catalog**

Run:
```bash
python3 scripts/brand_kit.py avatar --out brand/avatar-chinh.png
python3 scripts/brand_kit.py thumb brand/visual-lab --ep 01 --line1 "NGÀY 03" --line2 "TẦNG 14 MẤT ĐIỆN" --sub "CHỈ CÒN 18% PIN" --out brand/visual-lab/thumb-16x9-mau.jpg
python3 scripts/brand_kit.py thumb-short brand/visual-lab --ep 01 --line1 "TẦNG 14" --line2 "MẤT ĐIỆN" --sub "CHỌN A HAY B?" --out brand/visual-lab/thumb-9x16-mau.jpg
python3 scripts/survival_catalog.py --out brand/visual-lab/survival-catalog.jpg
```
Expected: All 4 commands succeed with `0` browser lint issues.

- [ ] **Step 2: Visually inspect all 4 regenerated images**

Open `brand/visual-lab/survival-catalog.jpg`, `brand/avatar-chinh.png`, `brand/visual-lab/thumb-16x9-mau.jpg`, and `brand/visual-lab/thumb-9x16-mau.jpg` with `read_file` and inspect:
- Hero anatomy, 3/4 2-eye face, parka folds, backpack/bedroll anchors, and dynamic bounce light look genuinely cinematic across all 6 poses.
- All 7 sets show crisp texture, depth layers, AO, God rays/halation, and non-intrusive foreground framing.
- Avatar & thumbnails are properly framed with no clipped heads/props or text collisions. If any micro-alignment is needed in `scripts/brand_kit.py`, `scripts/survival_catalog.py`, or `engine/`, fix and re-render before proceeding.

- [ ] **Step 3: Document new cinematic scene parameters in `brain/rules/visual-style.md` and rebuild `brain/INDEX.md`**

- Update `brain/rules/visual-style.md` concisely to note the upgraded Cinematic Graphic Novel details (color-held background lineart, 3-layer parallax `bg.fg`, closeup auto-DOF `sh.dof`, scene-aware hero bounce `e.light`, and atmospheric helpers `godRays`/`lightning`/`embers`).
- Run: `python3 scripts/brain_index.py`

- [ ] **Step 4: Run complete project verification suite**

Run:
```bash
node tests/test_engine_core.mjs
node tests/test_world_and_hero.mjs
node tests/test_hud_and_captions.mjs
node tests/test_cinematic_graphics.mjs
python3 tests/test_brain.py
python3 tests/test_infra.py
python3 tests/test_sound_and_qa.py
```
Expected: Every single test suite reports PASS / 0 failures.

- [ ] **Step 5: Commit**

```bash
git add brand/ scripts/ brain/rules/visual-style.md brain/INDEX.md
git commit -m "feat(brand): regenerate avatar, sample thumbnails, and cinematic survival catalog"
```
