# Three.js 3D Stylized Cinema Engine (16:9 Long-form Only) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a high-detail, deterministic Three.js WebGL2 3D Stylized Cinema Engine (`engine/3d/`) tailored exclusively for 16:9 Long-form survival storytelling (6–12 min, dropping Shorts), featuring an expressive stylized 3D Anh Áo Vàng (6 expressions + blink + 6 animated poses), 7 lived-in Vietnamese 3D environments (including *Fern*-style 3D cutaway diorama with `pin3d` tracked HUD callouts), real GPU post-processing (GTAO + PCFSoftShadowMap + UnrealBloom + Cinema Grade), and updated 16:9 Brand Kit & 30fps motion showcase.

**Architecture:** Use a dual-canvas **Build-Once-Per-Shot, Animate-Per-Frame** pipeline (`#c3d` WebGL2 Three.js composited onto `#c` 2D Canvas beneath crisp `engine/overlays/` HUD/Radar/Choice A-B/Subtitles/3D-pinned Callouts). Reuse cached deterministic FBM PBR textures (`pbr_textures.js`) and dispose per-shot GPU geometry on shot switches to stay safely inside the 4GB VRAM budget of the NVIDIA GeForce GTX 960M while keeping 100% backward compatibility with `scripts/qa.py`, `scripts/sound.py`, `scripts/render.mjs`, and 2D legacy scenes.

**Tech Stack:** Three.js (`three`, MIT) WebGL2 + `EffectComposer` (`GTAOPass`, `UnrealBloomPass`, `ShaderPass`, `OutputPass`, `RoomEnvironment`), ES Modules Canvas2D (`engine/overlays/`), Node.js + Playwright Vulkan GPU (`scripts/render.mjs`, `scripts/lib/scene.mjs`), FFmpeg NVENC/x264, Python 3 + Pillow (`scripts/brand_kit.py`, `scripts/cinema_3d_catalog.py`, `scripts/brain_index.py`).

**Spec:** `docs/superpowers/specs/2026-12-08-threejs-3d-cinema-engine-design.md`

## Global Constraints

- 100% isolated inside `/home/thanh2323/duanmoi`; never read, import, or link outside this directory.
- Pure deterministic code only (WebGL2 Three.js + Canvas2D); zero `Math.random()`, zero external `.glb`/raster packs, zero AI video credits.
- Log `three` (MIT) in `rights/LICENSES.md`; never modify `brain/rules/invariants.md`.
- Preserve all 3 Hero IP Anchors unmistakably: Parka `#E5A319`, Tactical Backpack `#2D4034`, Coiled Terracotta Bedroll `#C8502C`.
- Keep `scene.environmentIntensity` controlled (`0.08–0.14` night/diorama, `0.22–0.28` day) and `bloomThreshold >= 1.12` so walls and yellow parka never wash out or bloom white.
- Keep post-processing ceilings: `grain <= 0.045`, `vignette <= 0.52`, default `postfx.letterbox = 0.039` (`42px` on 1080p, auto-zeroed when `O.cinema_bars` is active).
- Preserve `scripts/qa.py` and `scripts/sound.py` untouched by using canonical `sh.cam` (with `sh.cam3d` alias) and canonical `O.hud_panel` (`time` + `stats`).
- Focus 100% on 16:9 Long-form (`1920×1080`); skip Shorts 9:16 deliverables.
- Never `git push`; local commits only per task.

## Review Focus

1. **GPU memory leaks across long multi-shot episodes (`renderer3d.js`, `sets/*.js`):** Switching shots in a 6–12 minute video (50–120 shots) must dispose previous shot geometries/materials without disposing shared cached PBR textures or `RoomEnvironment`, preventing 4GB GTX 960M VRAM exhaustion — pinned in Task 3.
2. **Dynamic face texture & blink determinism (`hero_aovang_3d.js`):** Redrawing the 512×512 stylized expression canvas texture only when `(expr, blink)` state changes (with `tex.needsUpdate = true`) must be 100% deterministic and never cause per-frame canvas allocations or GPU texture leaks — pinned in Task 2.
3. **`pin3d` callouts projecting behind camera or off-screen (`renderer3d.js`, `text.js`):** When a 3D landmark moves behind the camera (`z > 1` in NDC) or near canvas edges during `orbit`/`dolly`, `O.callout` must clamp/hide cleanly without NaN coordinates or `lint.js` overflow errors — pinned in Task 3.
4. **Letterbox vs 16:9 HUD/Subtitle collision (`renderer3d.js`, `survival_hud.js`, `text.js`):** With default `postfx.letterbox = 0.039` (`42px`) or active `O.cinema_bars`, `O.choice_ab`, `O.subtitle_cinema`, and `O.hud_panel` must pass `lintScene` with 0 contrast/overflow/overlap issues — pinned in Tasks 3 and 6.
5. **WebGL2 GPU vs SwiftShader software fallback (`scripts/render.mjs`, `scripts/lib/scene.mjs`):** `mode: '3d'` scenes must render cleanly on NVIDIA Vulkan GPU (`launchBrowser(true)`) AND still render cleanly without crashing when `--gpu off` forces SwiftShader — pinned in Task 3.

## File Structure

- Modify: `package.json`, `rights/LICENSES.md`, `engine/index.html`, `engine/core/ctx.js`, `engine/core/render.js`, `engine/main.js`, `engine/overlays/text.js`.
- Create: `engine/3d/pbr_textures.js` — Deterministic FBM PBR texture generators with memoized cache.
- Create: `engine/3d/materials_and_fx.js` — Volumetric Fresnel cone shader, Firewatch & Storm sky domes, `CinemaGradeShader`, 3D rain/dust/embers/lightning helpers.
- Create: `engine/3d/props_3d.js` — 12 high-detail reusable Vietnamese survival 3D prop builders + `PROP_3D` registry.
- Create: `engine/3d/hero_aovang_3d.js` — Expressive stylized 3D Anh Áo Vàng (continuous `TubeGeometry` sleeves, sculpted hair/hood, MOLLE pack + ribbed bedroll, 512×512 dynamic 6-expr face + 3D brows + sweat drop, 6 animated 30fps poses, 6 held props).
- Create: `engine/3d/camera_rig.js` — 7 deterministic 3D camera modes (`still`, `over_shoulder_push`, `dolly`, `orbit`, `handheld_tense`, `low_angle_hero`, `keys`).
- Create: `engine/3d/renderer3d.js` — Persistent `WebGLRenderer` + `EffectComposer` (`GTAOPass`, `UnrealBloomPass`, `CinemaGradeShader`, `OutputPass`), Build-Once-Per-Shot cache & VRAM disposal, `#c3d`→`#c` compositing, `pin3d` projection.
- Create: `engine/3d/sets/index.js` + 7 dedicated high-detail set modules:
  - `corridor_blackout.js`, `rooftop_storm.js`, `cutaway_3d.js` (Task 4)
  - `basement_b2.js`, `supermarket_dark.js`, `flooded_street.js`, `forest_camp.js` (Task 5)
- Modify: `scripts/lib/scene.mjs`, `scripts/render.mjs` — 3D validation (`SET_3D`, `PROP_3D`, `hero3d`, `props3d`, `pin3d`) & GPU auto-enable for 3D `--stills`.
- Create: `tests/test_engine_3d.mjs` — Comprehensive Playwright WebGL2 test suite (Sections 1–5).
- Modify: `scripts/brand_kit.py` (3D 800×800 Avatar & 16:9 1920×1080 Thumbnail), Create: `scripts/cinema_3d_catalog.py` (16:9 3D Showcase).
- Regenerate: `brand/avatar-chinh.png`, `brand/visual-lab/thumb-16x9-mau.jpg`, `brand/visual-lab/cinema-3d-catalog.jpg`, `brand/visual-lab/demo-3d-motion.mp4`.
- Update: `brand/kenh.md`, `brain/decisions.md`, `brain/roadmap.md`, `brain/rules/visual-style.md`, `brain/INDEX.md`.

---

### Task 1: Three.js Setup, Cached PBR Texture Library (`pbr_textures.js`) & Volumetric FX (`materials_and_fx.js`)

**Files:**
- Modify: `package.json`
- Modify: `rights/LICENSES.md`
- Modify: `engine/index.html`
- Modify: `engine/core/ctx.js`
- Create: `engine/3d/pbr_textures.js`
- Create: `engine/3d/materials_and_fx.js`
- Create: `tests/test_engine_3d.mjs`

**Interfaces:**
- Consumes: `hash, rng, clamp, lerp` from `engine/core/ctx.js`; `three` via importmap.
- Produces:
  - `SET_3D`, `PROP_3D` exported from `engine/core/ctx.js`.
  - From `engine/3d/pbr_textures.js`:
    - `createConcreteMaps(baseHex, repeatX, repeatY, seed) -> { map, bumpMap, roughnessMap }` (memoized)
    - `createWetTileMaps(repeatX, repeatY, seed) -> { map, bumpMap, roughnessMap }` (memoized FBM organic puddles)
    - `createBrushedMetalMaps(baseHex, repeatX, repeatY, seed) -> { map, roughnessMap }`
    - `createFabricBumpMap(repeatX, repeatY) -> CanvasTexture`
    - `createCorrugatedMetalMaps(baseHex, repeatX, repeatY, seed) -> { map, bumpMap, roughnessMap }`
    - `createHazardStripeMap(repeatX, repeatY) -> CanvasTexture`
    - `createCityFacadeMaps(seed, litChance, repeatX, repeatY) -> { map, emissiveMap }`
    - `createRainGlassMaps(seed) -> CanvasTexture`
    - `createExitSignTexture() -> CanvasTexture`
    - `createStencilTexture(mainText, subText, seed) -> CanvasTexture`
    - `createBulletinBoardTexture(seed) -> CanvasTexture`
    - `createWoodBarkMaps(seed) -> { map, bumpMap }`
    - `clearPbrCache() -> void`
  - From `engine/3d/materials_and_fx.js`:
    - `createVolumetricConeMesh(length, radius, colorHex, opacity) -> THREE.Mesh`
    - `createFirewatchSkyDome(sunDir) -> THREE.Mesh`
    - `createNightStormSkyDome() -> THREE.Mesh`
    - `CinemaGradeShader` (uniforms: `tDiffuse, uVignette, uGrain, uCA, uTintShadow, uTintHigh, uLetterbox, uTime`)
    - `create3DRainSystem(bounds, count, seed, colorHex, opacity) -> { object, update(tl) }`
    - `create3DDustMotes(origin, target, spreadAngle, count, seed, colorHex) -> { object, update(tl) }`
    - `create3DEmbers(origin, radius, height, count, seed) -> { object, update(tl) }`
    - `deterministicLightning(tl, period, phase) -> number` (`0..1`)

- [ ] **Step 1: Install `three` in `/home/thanh2323/duanmoi` and record MIT license in `rights/LICENSES.md`**

Run: `npm install three --no-audit --no-fund`
Update `rights/LICENSES.md` to add `Three.js` (MIT) alongside Playwright/FFmpeg/faster-whisper.

- [ ] **Step 2: Write failing test §1 in `tests/test_engine_3d.mjs`**

Create `tests/test_engine_3d.mjs` with `testPbrAndFx` asserting:
- Zero `Math.random(` in `engine/3d/pbr_textures.js` and `engine/3d/materials_and_fx.js`.
- In Playwright Chromium (launched with Vulkan GPU args): `import('three')` succeeds via `engine/index.html` importmap; `SET_3D` and `PROP_3D` exist on `window.ENGINE`.
- All 12 `pbr_textures.js` generators return valid `THREE.CanvasTexture` objects with non-zero pixel variance, cache hits return the identical texture object, and `clearPbrCache()` resets the cache cleanly.
- `createVolumetricConeMesh`, `createFirewatchSkyDome`, `createNightStormSkyDome`, `CinemaGradeShader`, `create3DRainSystem`, `create3DDustMotes`, `create3DEmbers`, and `deterministicLightning` instantiate cleanly and `update(0.0)` vs `update(1.0)` visibly moves particle buffer attributes deterministically.

- [ ] **Step 3: Run test to verify it fails**

Run: `node tests/test_engine_3d.mjs`
Expected: FAIL (missing `engine/3d/pbr_textures.js` / importmap).

- [ ] **Step 4: Implement importmap (`engine/index.html`), registries (`engine/core/ctx.js`), `engine/3d/pbr_textures.js`, and `engine/3d/materials_and_fx.js`**

- Add `<script type="importmap">` in `engine/index.html` mapping `"three": "/node_modules/three/build/three.module.js"` and `"three/addons/": "/node_modules/three/examples/jsm/"`.
- Add `export const SET_3D = {}; export const PROP_3D = {};` in `engine/core/ctx.js`.
- Implement all 12 deterministic FBM PBR texture generators in `engine/3d/pbr_textures.js` using `rng(hash(...))` and a module-level `Map` cache (zero `Math.random()`).
- Implement all volumetric shaders, sky domes, `CinemaGradeShader` (clamping `uGrain <= 0.045`, `uVignette <= 0.52`), animated 3D rain/dust/ember systems, and `deterministicLightning` in `engine/3d/materials_and_fx.js`.

- [ ] **Step 5: Run tests to verify pass**

Run: `node tests/test_engine_3d.mjs && node tests/test_engine_core.mjs && python3 tests/test_infra.py`
Expected: PASS on all three.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json rights/LICENSES.md engine/index.html engine/core/ctx.js engine/3d/pbr_textures.js engine/3d/materials_and_fx.js tests/test_engine_3d.mjs
git commit -m "feat(3d): add Three.js importmap, deterministic PBR texture library, and volumetric FX shaders"
```

---

### Task 2: High-Detail Vietnamese 3D Props (`props_3d.js`) & Expressive 3D Hero Anh Áo Vàng (`hero_aovang_3d.js`)

**Files:**
- Create: `engine/3d/props_3d.js`
- Create: `engine/3d/hero_aovang_3d.js`
- Modify: `tests/test_engine_3d.mjs`

**Interfaces:**
- Consumes: `PROP_3D, hash, rng, clamp, lerp, seg, eo` from `engine/core/ctx.js`; texture & FX builders from Task 1 (`pbr_textures.js`, `materials_and_fx.js`).
- Produces:
  - From `engine/3d/props_3d.js` (also registers top-level `PROP_3D.<name>` for all 12 builders):
    - `createInoxTank3D(opts)`, `createRainTarp3D(opts)` (vertex-displaced wrinkled cloth + glossy puddle + 4 bricks + ropes), `createWaterJugs3D(opts)`, `createACUnit3D(opts)` (fan grille + copper pipes), `createFireCabinet3D(opts)` (glass door + red coiled hose + nozzle), `createApartmentDoorVN(opts)` (plaque number + steel accordion gate *cửa sắt xếp* + welcome mat + slippers), `createCar3D(opts)`, `createStreetPoleVN(opts)`, `createCampfire3D(opts)` (returns `{ group, update(tl) }`), `createTent3D(opts)`, `createDangerShadow3D(opts)`, `createSurvivalCrate3D(opts)`.
    - Every `PROP_3D.<name>(cfg)` returns `{ group: THREE.Group, update?: (tl) => void }`.
  - From `engine/3d/hero_aovang_3d.js`:
    - `createHero3D(opts = {}) -> { group: THREE.Group, update(tl), flashlightOrigin: THREE.Object3D | null, spotLight: THREE.SpotLight | null, dispose() }`
    - Supports `pose`: `'stand_alert' | 'walk_move' | 'crouch_hide' | 'act_use' | 'lookout_radio' | 'closeup_face'`.
    - Supports `expr`: `'focused' | 'tense' | 'sweat' | 'shock' | 'relieved' | 'determined'` + `blinkAt` + periodic blink via cached 512×512 dynamic stylized face `CanvasTexture` + 3D tilted eyebrows + translucent 3D sweat drop (only redraws face texture when `(expr, blink)` changes!).
    - Supports `hold`: `'flashlight' | 'radio' | 'water' | 'tool' | 'map' | 'none'`, `beam` (default `true` when `flashlight`), `actionAt`.

- [ ] **Step 1: Add failing test §2 (`testHero3DAndProps3D`) to `tests/test_engine_3d.mjs`**

Test assertions:
- Zero `Math.random(` in `engine/3d/props_3d.js` and `engine/3d/hero_aovang_3d.js`.
- All 12 `PROP_3D.*` keys exist and return valid `THREE.Group` instances with `>= 4` meshes each.
- `createHero3D` builds cleanly across all 6 poses, all 6 expressions, and all 6 held items; `walk_move` and `stand_alert` change limb transforms between `update(0.0)` and `update(0.9)` deterministically.
- Review Focus #2: calling `hero.update(0.2)` repeatedly with same `(expr, blink)` does NOT increment face redraw count, while transitioning into a blink window updates the face texture cleanly and deterministically; `hero.dispose()` frees the dynamic face texture cleanly.
- Render `hero_aovang_3d` in a neutral 3D test stage (front 3/4 + back 3/4) and assert unmistakably present yellow parka (`#E5A319`), olive backpack (`#2D4034`), and terracotta bedroll (`#C8502C`) pixel counts, plus distinct rendered output between `expr: 'focused'` and `expr: 'shock'`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/test_engine_3d.mjs`
Expected: FAIL (missing `props_3d.js` / `hero_aovang_3d.js`).

- [ ] **Step 3: Implement `engine/3d/props_3d.js` (12 high-detail VN survival 3D props)**

Build all 12 detailed procedural 3D props with real bevels/ribs/pipes/hardware/PBR materials, shadow casting/receiving enabled, and explicit top-level `PROP_3D.<name> = ...` registrations.

- [ ] **Step 4: Implement `engine/3d/hero_aovang_3d.js` (High-Detail Expressive Stylized 3D Hero)**

- Sculpted `LatheGeometry` parka (`#E5A319`) with storm flap, zipper, drawstring cords + metal eyelets, pocket flaps, folded layered hood.
- **Continuous smooth curved arms** using `TubeGeometry` along 3D `CatmullRomCurve3` paths (zero segmented capsule seams at elbows/shoulders!), ribbed cuffs, and articulated hands tailored to each held item.
- High-detail tactical backpack (`#2D4034`): MOLLE horizontal webbing strips, metallic carabiner + buckles, side canteen pouch, padded shoulder harness, and ribbed coiled terracotta bedroll (`#C8502C`) with spiral ends & twin straps.
- Expressive stylized 3D head (Kiểu 2): sculpted jawline + nose bridge + ears + layered overlapping 3D hair locks + **512×512 stylized graphic-novel face `CanvasTexture`** mapped onto the front face plane (clean stylized eyes with iris/upper-lid/catchlights + animated blink + expressive mouth per `expr`) + **sculpted 3D eyebrows** rotating/shifting per `expr` + **translucent 3D sweat drop** bobbing on `sweat`/`shock`.
- Complete `update(tl)` animation loop driving breathing, head micro-turn, walk gait cycle (`walk_move`), crouch stance (`crouch_hide`), tool/radio/water `actionAt` gestures, blinking, and flashlight cone/dust animation.

- [ ] **Step 5: Run tests to verify pass**

Run: `node tests/test_engine_3d.mjs`
Expected: PASS on §1 and §2.

- [ ] **Step 6: Commit**

```bash
git add engine/3d/props_3d.js engine/3d/hero_aovang_3d.js tests/test_engine_3d.mjs
git commit -m "feat(3d): add high-detail VN 3D props library and expressive stylized 3D Anh Ao Vang"
```

---

### Task 3: 3D Camera Rig, Build-Once-Per-Shot Renderer, `pin3d` Callouts & `render.mjs`/`scene.mjs` GPU Integration

**Files:**
- Create: `engine/3d/camera_rig.js`
- Create: `engine/3d/renderer3d.js`
- Modify: `engine/core/render.js`
- Modify: `engine/main.js`
- Modify: `engine/overlays/text.js:150-220` (`O.callout` `pin3d` / `pinName` support)
- Modify: `scripts/lib/scene.mjs`
- Modify: `scripts/render.mjs`
- Modify: `tests/test_engine_3d.mjs`

**Interfaces:**
- Consumes: `S, W, H, K, c, cv, T, O, SET_3D, PROP_3D, setWorldTime, clamp, lerp, seg, eo, eio` from `engine/core/ctx.js`; `CinemaGradeShader` from `engine/3d/materials_and_fx.js`; `createHero3D` from `engine/3d/hero_aovang_3d.js`.
- Produces:
  - From `engine/3d/camera_rig.js`:
    - `applyCameraRig(camera, camCfg, defaultCam, tl, dur) -> void` supporting `'still' | 'over_shoulder_push' | 'dolly' | 'orbit' | 'handheld_tense' | 'low_angle_hero' | 'keys'`.
  - From `engine/3d/renderer3d.js`:
    - `render3DShot(sh, t, shotKey) -> void` (Build-Once-Per-Shot cache, disposes previous shot geometries/materials on shot change while keeping cached PBR textures & PMREM `RoomEnvironment`, composites `#c3d` onto `#c`, exposes `projectWorldToScreen(vec3)` for `O.callout` `pin3d`/`pinName`).
    - `get3DStats() -> { activeShotKey, buildCount, disposedCount, rendererInfo }` (for VRAM & cache testing).
    - `disposeAll3D() -> void`.
  - `O.callout` supports optional `e.pin3d: [x, y, z]` or `e.pinName: string` (resolved via active shot's `pins` map + `projectWorldToScreen`), gracefully hiding if behind camera (`ndcZ > 1`) and clamping anchor inside `[24*K, W-24*K] × [50*K, H-50*K]`.
  - `scripts/lib/scene.mjs`: `checkScene` accepts `scene.mode === '3d'`, validates `bg.set` against `SET_3D` and `sh.props3d[].kind` against `PROP_3D`, and `render.mjs --stills` auto-enables GPU Vulkan for `mode === '3d'` (falling back to SwiftShader cleanly when `--gpu off`).

- [ ] **Step 1: Add failing test §3 (`testRenderer3DAndIntegration`) to `tests/test_engine_3d.mjs`**

Test assertions:
- Register a temporary synthetic `SET_3D.__test_stage` with a named pin `pins: { center_mark: [0, 1.2, 0] }`.
- Render a 2-shot `mode: '3d'` scene (`1920×1080`) with:
  - Shot 1 (`0–5.0s`): `cam: { mode: 'orbit', radius: 6, speed: 0.4 }`, `hero3d`, `props3d: [{ kind: 'water_jugs_3d', pos: [1.5, 0, 0] }]`, `hud_panel` (`time` + `stats`), `choice_ab`, and `callout` with `pinName: 'center_mark'`.
  - Shot 2 (`5.0–7.0s`, `trans: 'fade'`): different `bg.set` / camera.
- Assert:
  - Review Focus #1: rendering `t = 0.2, 0.5, 1.0` inside Shot 1 keeps `get3DStats().buildCount === 1` (zero rebuild per frame!), while advancing to Shot 2 increments `disposedCount >= 1` cleanly.
  - Camera `orbit` moves frame pixels cleanly between `t = 0.2` and `t = 1.2`, and repeated `window.render(0.5)` is deterministic.
  - Review Focus #3 & #4: `lintScene` returns `0` issues with `postfx.letterbox = 0.039`, `hud_panel`, `choice_ab`, and `pinName` callout; a callout with `pin3d` placed behind the camera (`[0, 1, 50]`) does not throw or produce lint errors.
  - Review Focus #5: same 3D scene renders cleanly with `launchBrowser(false)` (SwiftShader software fallback) too.
  - `scripts/qa.py` static-hold check (or `checkScene`) accepts the 5.0s `cam: { mode: 'orbit' }` shot with `0` errors!

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/test_engine_3d.mjs`
Expected: FAIL (missing `camera_rig.js` / `renderer3d.js`).

- [ ] **Step 3: Implement `camera_rig.js`, `renderer3d.js`, wire `render.js`, `main.js`, `text.js`, `scene.mjs`, and `render.mjs`**

- Implement `engine/3d/camera_rig.js` (all 7 modes, deterministic `shakeOffset` reuse for `handheld_tense`).
- Implement `engine/3d/renderer3d.js`:
  - Single offscreen WebGL2 `<canvas>` (`preserveDrawingBuffer: true`, `PCFSoftShadowMap`, `ACESFilmicToneMapping`), `RoomEnvironment` PMREM, `EffectComposer` (`RenderPass` → `GTAOPass` → `UnrealBloomPass` → `CinemaGradeShader` → `OutputPass`).
  - Auto-set `uLetterbox`: `0` when shot has an active `cinema_bars` overlay, else `sh.postfx?.letterbox ?? 0.039`.
  - Build-Once-Per-Shot cache keyed by shot index + signature; clean traversal `.dispose()` on non-shared geometries/materials when switching shots (never disposing cached PBR `CanvasTexture`s marked `userData.shared = true`).
  - Composite WebGL2 frame onto `#c` (`c.drawImage(glCanvas, 0, 0, W, H)`), store active projection closure on `window.ENGINE._project3D` for `O.callout`.
- In `engine/core/render.js`: inside `renderShot(sh, t)`, if `S.mode === '3d'` (or `sh.mode === '3d'`), call `render3DShot(sh, t, idx)` for layers 1–4, then run existing Layer 5 `O.*` overlays on `#c` (automatically inheriting `fade`, `whip`, `dip`, `flash_light` transitions!).
- In `engine/overlays/text.js`: in `O.callout`, if `e.pin3d` or `e.pinName` is set and `window.ENGINE._project3D` exists, project to screen `(ax, ay)` (skip drawing cleanly if behind camera `ndcZ > 1`, clamp anchor within safe canvas bounds).
- In `engine/main.js`: import `./3d/props_3d.js`, `./3d/sets/index.js`, and expose `SET_3D`, `PROP_3D`, `pbr`, `fx3d`, `renderer3d` on `window.ENGINE`.
- In `scripts/lib/scene.mjs` & `scripts/render.mjs`: validate `SET_3D` & `PROP_3D` for `mode === '3d'` scenes; enable GPU auto-detection on `--stills` when `scene.mode === '3d'` and `--gpu` is not `'off'`.

- [ ] **Step 4: Run tests to verify pass**

Run: `node tests/test_engine_3d.mjs && node tests/test_engine_core.mjs && node tests/test_hud_and_captions.mjs`
Expected: PASS on all three.

- [ ] **Step 5: Commit**

```bash
git add engine/3d/camera_rig.js engine/3d/renderer3d.js engine/core/render.js engine/main.js engine/overlays/text.js scripts/lib/scene.mjs scripts/render.mjs tests/test_engine_3d.mjs
git commit -m "feat(3d): add 3D camera rig, Build-Once-Per-Shot WebGL2 renderer, pin3d callouts, and GPU pipeline"
```

---

### Task 4: High-Detail Flagship 3D Sets — `corridor_blackout`, `rooftop_storm`, `cutaway_3d`

**Files:**
- Create: `engine/3d/sets/corridor_blackout.js`
- Create: `engine/3d/sets/rooftop_storm.js`
- Create: `engine/3d/sets/cutaway_3d.js`
- Create: `engine/3d/sets/index.js`
- Modify: `tests/test_engine_3d.mjs`

**Interfaces:**
- Consumes: `SET_3D, hash, rng` from `engine/core/ctx.js`; `pbr_textures.js`, `materials_and_fx.js`, `props_3d.js`, `hero_aovang_3d.js`.
- Produces:
  - Each `SET_3D.<name>(scene, bg, sh) -> { defaultCam: { pos, lookAt, fov }, defaultHero?: { ... }, postfx: { exposure, bloomStrength, bloomThreshold, vig, envIntensity }, pins: Record<string, [number, number, number]>, update(t, tl) }`.
  - Registered top-level `SET_3D.corridor_blackout`, `SET_3D.rooftop_storm`, `SET_3D.cutaway_3d` exported via `engine/3d/sets/index.js`.

- [ ] **Step 1: Add failing test §4 (`testFlagshipSets3D`) to `tests/test_engine_3d.mjs`**

Assert:
- `SET_3D.corridor_blackout`, `SET_3D.rooftop_storm`, `SET_3D.cutaway_3d` exist, have zero `Math.random(`.
- All 3 render at `1920×1080` with `0` console/WebGL errors, non-flat pixel variance (`>= 45`), `corridor_blackout(night)` mean luminance `>= 14`, `rooftop_storm(day) - corridor_blackout(night) >= 35`, `cutaway_3d` exposes `pins.rooftop_a`, `pins.floor_14`, `pins.basement_b2`, and `update(0.0)` vs `update(1.5)` animates particles/lights cleanly.

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/test_engine_3d.mjs`
Expected: FAIL (`SET_3D.corridor_blackout` undefined).

- [ ] **Step 3: Build all 3 high-detail flagship sets**

- `corridor_blackout.js`: Rich lived-in VN apartment Floor 14 corridor — FBM damp concrete walls + organic wet puddle slate floor, left storm window with wet glass + 3D city skyline + storm rain + cyan moonlight shaft, **apartment doors `1401–1403` with steel accordion gates (*cửa sắt xếp*), welcome mats & hastily left slippers**, wall **bulletin board** with warning flyers, electrical meter box + tangled ceiling conduits + dead fluorescent tubes + broken hanging ceiling cable, red **fire-hose cabinet** with coiled hose behind glass, overturned bucket with spilled water, stencil `14 · KHU B · THOÁT HIỂM`, heavy fire door cracked ajar revealing **descending concrete stairwell steps + metal handrail + crimson emergency glow + lurking shadow** + crisp glowing `EXIT` box.
- `rooftop_storm.js`: *Firewatch* 3D golden-hour sky + diagonal God rays, textured cracked rooftop concrete with puddles, parapet & iron safety rail, **concrete stairwell bulkhead with corrugated iron *mái tôn***, **AC outdoor condenser units** with spinning fan grilles & copper pipes, fluttering laundry line, high-detail **brushed-inox water tank** with PVC valves & stains, wrinkled 3D **rain tarp** + shimmering puddle + 4 bricks + ropes + water jugs + survival crate, and **dense multi-tier 3D HCMC skyline** (stepped towers with protruding balconies, penthouses, antennas, glowing distant windows & glittering flooded street far below).
- `cutaway_3d.js`: *Fern*-grade clean matte 4-floor cutaway Vietnamese apartment diorama — exterior recessed windows, balconies, AC units & drainpipes; furnished apartment rooms (beds, desks, sofas, fridges); **stalled mid-shaft elevator cabin** with steel cables & red indicator; **zig-zag stairwell flights** with handrails & green EXIT plaques; **flooded B2 basement** with translucent teal water, hazard-striped columns, overhead red pipes & multiple submerged 3D cars; miniature glowing Hero on Floor 14; rooftop bulkhead + inox tank + tarp; **animated glowing Option A (amber) & Option B (crimson) 3D route tubes**; falling 3D rain; named `pins: { rooftop_a, floor_14, basement_b2, elevator_stuck }`.

- [ ] **Step 4: Run tests & visually inspect rendered 1080p stills of all 3 sets**

Run: `node tests/test_engine_3d.mjs` and render 3 quick inspection stills to `/tmp/aav-3d-t4/` via `scripts/render.mjs --stills`, open them via `read_file` to verify lived-in detail density, zero blown-out highlights, and crisp lighting! Fix any visual flaw before committing.

- [ ] **Step 5: Commit**

```bash
git add engine/3d/sets/corridor_blackout.js engine/3d/sets/rooftop_storm.js engine/3d/sets/cutaway_3d.js engine/3d/sets/index.js tests/test_engine_3d.mjs
git commit -m "feat(3d): add high-detail corridor_blackout, rooftop_storm, and cutaway_3d flagship sets"
```

---

### Task 5: Remaining 4 High-Detail VN 3D Sets — `basement_b2`, `supermarket_dark`, `flooded_street`, `forest_camp`

**Files:**
- Create: `engine/3d/sets/basement_b2.js`
- Create: `engine/3d/sets/supermarket_dark.js`
- Create: `engine/3d/sets/flooded_street.js`
- Create: `engine/3d/sets/forest_camp.js`
- Modify: `engine/3d/sets/index.js`
- Modify: `tests/test_engine_3d.mjs`

**Interfaces:**
- Consumes: Same `SET_3D` contract as Task 4 + `props_3d.js`, `pbr_textures.js`, `materials_and_fx.js`.
- Produces: Registered top-level `SET_3D.basement_b2`, `SET_3D.supermarket_dark`, `SET_3D.flooded_street`, `SET_3D.forest_camp` (completing all 7 3D survival sets).

- [ ] **Step 1: Add failing test §5 (`testAll7Sets3D`) to `tests/test_engine_3d.mjs`**

Assert:
- All 7 `SET_3D` sets exist, contain zero `Math.random(`.
- All 4 new sets render at `1920×1080` with `0` console/WebGL errors, non-flat pixel variance (`>= 40`), readable luminance (`>= 12`), live animation delta between `t = 0.0` and `t = 1.2`, and byte-identical determinism on repeated `window.render(0.8)`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node tests/test_engine_3d.mjs`
Expected: FAIL (`SET_3D.basement_b2` undefined).

- [ ] **Step 3: Build all 4 remaining high-detail VN 3D sets and register in `engine/3d/sets/index.js`**

- `basement_b2.js`: Flooded concrete parking garage with hazard-striped pillars, `B2` wall stencil, red sprinkler pipes & cable trays, security booth + striped barrier arm, 4 detailed parked 3D cars half-submerged in glossy reflective water, rotating red/amber emergency beacon casting sweeping light + mist.
- `supermarket_dark.js`: Deep perspective grocery aisles with multi-tier metal shelving densely stocked with varied boxed/bottled products + scattered toppled cartons on wet floor, foggy cold-chiller doors emitting cool cyan light, overturned 3D shopping cart, hanging aisle banners, high clerestory storm shafts.
- `flooded_street.js`: Iconic VN street flanked by 3–4 story narrow *nhà ống* tube-houses with corrugated iron *mái tôn* awnings, iron balcony cages (*chuồng cọp*), outdoor AC units, vertical signboxes, concrete utility poles with tangled sagging 3D power cables, shimmering rippled floodwater reflecting the street & warm/cool lights, half-submerged motorbike & road sign, rain & mist.
- `forest_camp.js`: Displaced FBM highland clearing surrounded by multi-tier 3D pine forest & mossy boulders, creased A-frame survival tent with guy-lines & stakes, animated 3D campfire (`createCampfire3D`) with flickering warm PointLight illuminating tree trunks + rising 3D embers (`create3DEmbers`), open survival crate/backpack, moonlit sky with volumetric moonbeams.

- [ ] **Step 4: Run tests & visually inspect rendered 1080p stills of all 4 sets**

Run: `node tests/test_engine_3d.mjs` and render 4 inspection stills to `/tmp/aav-3d-t5/` via `scripts/render.mjs --stills`, open them via `read_file` to verify lived-in detail density & lighting! Fix any visual flaw before committing.

- [ ] **Step 5: Commit**

```bash
git add engine/3d/sets/basement_b2.js engine/3d/sets/supermarket_dark.js engine/3d/sets/flooded_street.js engine/3d/sets/forest_camp.js engine/3d/sets/index.js tests/test_engine_3d.mjs
git commit -m "feat(3d): add high-detail basement_b2, supermarket_dark, flooded_street, and forest_camp 3D sets"
```

---

### Task 6: 16:9 3D Brand Kit, Cinema Visual Catalog, 5s 30fps Motion Demo & Long-Form-Only Docs Sync

**Files:**
- Modify: `scripts/brand_kit.py` (upgrade `avatar` and `thumb` 16:9 to render via `mode: '3d'` expressive 3D hero & high-detail 3D corridor!)
- Create: `scripts/cinema_3d_catalog.py` (renders 16:9 `brand/visual-lab/cinema-3d-catalog.jpg`: 7 high-detail 3D sets + expressive 3D Hero 6-expression closeup strip + 16:9 HUD/Choice A-B/`pin3d` Callout showcase!)
- Regenerate: `brand/avatar-chinh.png`, `brand/visual-lab/thumb-16x9-mau.jpg`, `brand/visual-lab/cinema-3d-catalog.jpg`, `brand/visual-lab/demo-3d-motion.mp4`
- Remove: `brand/visual-lab/spike-3d/` (throwaway spike cleanup)
- Modify: `brand/kenh.md`, `brain/decisions.md`, `brain/roadmap.md`, `brain/rules/visual-style.md`
- Regenerate: `brain/INDEX.md` (via `python3 scripts/brain_index.py`)

**Interfaces:**
- Consumes: Complete `engine/3d/` pipeline via `scripts/render.mjs` (GPU Vulkan + NVENC/x264).
- Produces: Final 3D 16:9 Brand Kit, Visual Catalog, 5s 30fps motion video proof, updated Long-form-only channel docs, and 100% green test suite.

- [ ] **Step 1: Upgrade `scripts/brand_kit.py` (3D Avatar & 3D 16:9 Thumbnail) and create `scripts/cinema_3d_catalog.py`**

- Update `scripts/brand_kit.py`:
  - `avatar`: renders `mode: '3d'` 1600×1600→800×800 PNG featuring high-detail expressive 3D Anh Áo Vàng (`pose: 'closeup_face'`, `expr: 'determined'`, `hold: 'flashlight'`) with cyan/amber cinema rim lighting inside the yellow-ring channel badge.
  - `thumb`: renders `mode: '3d'` 1920×1080 JPG in `corridor_blackout` with expressive 3D Anh Áo Vàng (`expr: 'sweat'`), volumetric flashlight beam pointing at lurking silhouette in ajar stairwell door, AntonVN 2-line display title, and red warning pill.
- Create `scripts/cinema_3d_catalog.py`: renders `brand/visual-lab/cinema-3d-catalog.jpg` (16:9 Long-form showcase — zero Shorts panels!) with:
  - Section 01: Expressive 3D Hero Strip (6 poses & 6 expressions showing continuous sleeves, MOLLE pack, bedroll, and crisp facial expressions).
  - Section 02: All 7 High-Detail VN 3D Sets (`corridor_blackout`, `rooftop_storm`, `cutaway_3d`, `basement_b2`, `supermarket_dark`, `flooded_street`, `forest_camp`).
  - Section 03: 16:9 Cinema HUD, Choice A/B & *Fern*-style 3D-pinned Callout (`pin3d`) compositions — strictly verified with `0` browser lint issues.

- [ ] **Step 2: Generate all 3D Brand Kit images + 5s 30fps 1080p motion demo clip**

Run:
```bash
python3 scripts/brand_kit.py avatar --out brand/avatar-chinh.png
python3 scripts/brand_kit.py thumb brand/visual-lab --ep 01 --line1 "NGÀY 03" --line2 "TẦNG 14 MẤT ĐIỆN" --sub "CHỈ CÒN 18% PIN" --out brand/visual-lab/thumb-16x9-mau.jpg
python3 scripts/cinema_3d_catalog.py --out brand/visual-lab/cinema-3d-catalog.jpg
```
Also render a 5-second (`150` frames @ `30fps`, `1920×1080`) 3D motion demo `brand/visual-lab/demo-3d-motion.mp4` via `scripts/render.mjs` (Shot 1 `0–2.5s`: `corridor_blackout` `over_shoulder_push` with flashlight & rain → `fade` → Shot 2 `2.5–5.0s`: `cutaway_3d` `orbit` with glowing Option A/B routes & live `pin3d` callouts) to prove real 30fps GPU render throughput & clean frame motion!

- [ ] **Step 3: Visually inspect ALL 3D outputs via `read_file`**

Open `brand/visual-lab/cinema-3d-catalog.jpg`, `brand/avatar-chinh.png`, `brand/visual-lab/thumb-16x9-mau.jpg`, and 2 extracted frames (`t=1.0s`, `t=3.8s`) from `brand/visual-lab/demo-3d-motion.mp4`. Fix any visual composition/lighting/framing polish issue and re-render before proceeding. Delete throwaway `brand/visual-lab/spike-3d/`.

- [ ] **Step 4: Sync channel docs for 3D Cinema 16:9 Long-form Only (skip Shorts) & rebuild `brain/INDEX.md`**

- Update `brand/kenh.md`, `brain/decisions.md`, `brain/roadmap.md`, and `brain/rules/visual-style.md` cleanly (reflecting Three.js 3D Stylized Cinema, 16:9 Long-form only 6–12 min, skipping Shorts, first pilot is now a 16:9 Long-form episode). Never touch `brain/rules/invariants.md`.
- Run: `python3 scripts/brain_index.py`

- [ ] **Step 5: Run complete project verification suite**

Run:
```bash
node tests/test_engine_3d.mjs
node tests/test_engine_core.mjs
node tests/test_hud_and_captions.mjs
python3 tests/test_brain.py
python3 tests/test_infra.py
python3 tests/test_sound_and_qa.py
```
Expected: ALL 6 test suites PASS with 0 failures and 0 lint issues.

- [ ] **Step 6: Commit**

```bash
git add brand/ scripts/ brain/ rights/LICENSES.md
git commit -m "feat(3d): regenerate 16:9 3D Brand Kit, cinema visual catalog, 30fps motion demo, and Long-form docs"
```
