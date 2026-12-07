# Anh Áo Vàng Sinh Tồn (Phase 1A: Foundation, Survival Engine & Brand Kit) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the complete, isolated code-drawn 2D survival video production system, self-learning brain, audio/QA pipeline, Brand Kit, and visual asset catalog for **Anh Áo Vàng Sinh Tồn** in `/home/thanh2323/duanmoi` (Phase 1A, stopping cleanly for human visual approval before Phase 1B Pilot #01 production).

**Architecture:** Clean Core + Purpose-Built Survival Engine (Approach 2). Infrastructure scripts (`render.mjs`, `scene.mjs`, `vieneu_voice.py`, `subtitles.py`, `evidence.py`, `brain_index.py`) and OFL/CC0 assets are cleanly ported from `/home/thanh2323/gocnhinkhac` with all Noir branding/rules stripped; all Survival rendering (`engine/`), state-driven HUD/Radar/A-B/Captions, 3-state procedural survival audio (`sound.py`), survival QA (`qa.py`), Brand Kit (`brand_kit.py`), and 4-tier `brain/` are built fresh for **Atmospheric Graphic Survival (Hybrid 1+3)** and default voice **`Adam`**.

**Tech Stack:** Node.js v22 (ESM), Playwright (Chromium headless), HTML5 Canvas 2D (30 fps deterministic), FFmpeg (auto NVENC/x264, EBU R128 `-14 LUFS`), Python 3.10+, VieNeu-TTS v3 Turbo (Apache-2.0 offline, voice `Adam`), `faster-whisper` (`small`, CPU `int8`), `numpy`, `scipy`, `soundfile`, `opencv-python`, Python `unittest`.

**Spec:** `docs/superpowers/specs/2026-12-07-anh-ao-vang-sinh-ton-design.md` (with approved reference renders in `docs/superpowers/specs/ref/hybrid-1-3-dem.png` and `docs/superpowers/specs/ref/hybrid-1-3-ngay.png`).

## Global Constraints

- Complete isolation inside `/home/thanh2323/duanmoi`: zero runtime imports, paths, or branding references to `/home/thanh2323/gocnhinkhac`, `Sổ Tay Kẻ Khờ`, `Thanh Bình`, or `Noir`.
- 0-credit deterministic rendering at 30 fps (`1920×1080` for 16:9 Long-form, `1080×1920` for 9:16 Shorts); local `git init` only (never push to a remote).
- Brand visual anchors invariant across Night and Day: signature mustard-amber parka (`#E5A319` / `#FFD562`), olive tactical backpack (`#2D4034`), terracotta rolled pad (`#C8502C`), comic outline (`#091017`, `4–5px` outer / `2.5–3.5px` inner scaled by `K`), dynamic rim-light (`#7DD3FC` night / `#FFE099` day), subtle 35mm grain (`alpha <= 0.045`), vignette (`<= 0.52`).
- Default TTS voice: VieNeu-TTS v3 Turbo **`Adam`** (Nam · Miền Nam), `speed=1.00`, `temp=0.62`, `takes=2`, preserving 100% punctuation and raw vocal timbre (`highpass=f=55` only; no harsh EQ/compression); final mix mastered at `-14 LUFS` (`±1.5 LU` tolerance).
- Strict YPP green-monetization guardrails: zero gore/blood/graphic horror; ban trigger words (`chết`, `giết`, `máu me`, `tự tử`, `xác chết`) in titles, thumbnails, and first 30 seconds.
- Every `brain/**/*.md` file (except `brain/INDEX.md` and `brain/reference/**`) must start with `> Dùng khi:` and remain `<= 150` lines and `<= 8500` bytes.

## Review Focus

1. **Shorts 9:16 UI Collision (`captions_short` vs `choice_ab` vs YouTube Shorts right/bottom chrome):** If `captions_short` and `choice_ab` appear simultaneously on 9:16, or text sits inside YouTube Shorts' bottom (`y > 0.815*H`) or right action column (`x > 0.86*W` when `y > 0.45*H`), captions become unreadable — pinned in Task 3 (`lint.js`) and Task 5 (`test_hud_and_captions.mjs`).
2. **HUD Stat Interpolation Out-of-Range & Clamping (`water: [34, -10]` or missing keys):** Negative, `>100`, or single-scalar vs `[from, to]` tuple values in `hud_panel` must clamp safely to `[0, 100]` and trigger `< 25%` red pulse cleanly without `NaN` widths — pinned in Task 5 (`test_hud_and_captions.mjs`).
3. **Zero-Length / Silent / Short-Scene Audio Mixing (`sound.py`):** A short 3–6s clip or a shot missing `mood` / unknown `bg.set` must fall back gracefully to `tension` / subtle blackout room tone and still hit `-14 LUFS` without clipping or division-by-zero — pinned in Task 6 (`test_sound_and_qa.py`).
4. **Static-Frame Regression & Long Hold Detection (`qa.py`):** A shot > 4.0s with no `cam` motion, `actionAt`, HUD stat transition, or overlay event must be flagged by `qa.py` so slide-like videos cannot slip through — pinned in Task 6 (`test_sound_and_qa.py`).
5. **Cross-Project Leakage from `gocnhinkhac`:** Ported scripts (`render.mjs`, `scene.mjs`, `voice.py`, `brain_index.py`) could silently retain `.gnk-render-`, `Sổ Tay Kẻ Khờ`, `Thanh Bình`, or Noir-specific checks — pinned in Task 1 (`test_infra.py`) and Task 2 (`test_brain.py`).

---

## File Structure Overview

- **Root & Governance:** `AGENTS.md`, `.gitignore`, `package.json`, `rights/LICENSES.md`, `brand/kenh.md`, `brand/avatar-chinh.png`, `brand/visual-lab/survival-catalog.jpg`.
- **Self-Learning Brain (`brain/`):** `INDEX.md`, `decisions.md`, `roadmap.md`, `lessons/inbox.md`, `rules/{invariants,visual-style,audio,shorts-storytelling,long-storytelling,edit-and-motion,defaults}.md`, `workflow/{1-ideas-script,2-voice-storyboard,3-produce-qa-learn}.md`, `knowledge/{content-pillars,voice-and-tone,youtube-monetization,youtube-seo-titles}.md`.
- **Static Assets (`assets/`):** `fonts/` (Inter Vietnamese + Anton OFL), `sfx/kenney/` (CC0 SFX bank), `music/README.md`.
- **2D Survival Engine (`engine/`):**
  - `index.html`, `main.js`
  - `core/{ctx,anim,render,lint}.js`
  - `look/atmosphere.js`, `look/world/survival_sets.js`
  - `elements/{hero_aovang,survival_props}.js`
  - `overlays/{survival_hud,text}.js`
- **Production Scripts (`scripts/`):**
  - `lib/scene.mjs`, `render.mjs`, `validate.mjs`
  - `vieneu_voice.py`, `voice.py`, `wordlib.py`, `subtitles.py`
  - `sound.py`, `qa.py`, `brand_kit.py`, `survival_catalog.py`, `evidence.py`, `brain_index.py`
- **Automated Verification (`tests/`):** `test_infra.py`, `test_brain.py`, `test_engine_core.mjs`, `test_world_and_hero.mjs`, `test_hud_and_captions.mjs`, `test_sound_and_qa.py`.

---

### Task 1: Project Isolation, Assets & Clean Infrastructure Scripts

**Files:**
- Create: `.gitignore`, `package.json`, `rights/LICENSES.md`, `assets/music/README.md`
- Copy & Clean Assets: `assets/fonts/*` (from `/home/thanh2323/gocnhinkhac/assets/fonts/`), `assets/sfx/kenney/**` (from `/home/thanh2323/gocnhinkhac/assets/sfx/kenney/`)
- Create (ported & scrubbed): `scripts/lib/scene.mjs`, `scripts/render.mjs`, `scripts/validate.mjs`, `scripts/vieneu_voice.py`, `scripts/voice.py`, `scripts/wordlib.py`, `scripts/subtitles.py`, `scripts/evidence.py`, `scripts/brain_index.py`
- Test: `tests/test_infra.py`

**Interfaces:**
- Consumes: Local Node v22, FFmpeg, Python 3.10+, VieNeu-TTS v3 Turbo, OFL/CC0 source assets from `/home/thanh2323/gocnhinkhac/assets/`.
- Produces:
  - `scripts/lib/scene.mjs`: exports `ROOT`, `serverURL()`, `run()`, `mediaDuration()`, `loadScene()`, `prepareMedia()`, `checkScene()`, `launchBrowser()`, `openEngine()`, `lintScene()`, `printReport()`, `gpuRenderer()`, `isSoftware()`, `nvencOK()`.
  - `scripts/render.mjs`: CLI `node scripts/render.mjs <scene.json> <out.mp4> [--audio mix.wav] [--srt subs.srt] [--draft] [--stills t1,t2 --dir stills] [--no-lint]`.
  - `scripts/validate.mjs`: CLI `node scripts/validate.mjs <scene.json> [--words words.json] [--no-lint]` exiting 0 on 0 errors.
  - `scripts/voice.py`: CLI `python3 scripts/voice.py <script.txt> <out.wav> [--voice "Adam"] [--speed 1.00] [--shorts] [--takes 2] [--list]`, default voice **`Adam`**.
  - `scripts/subtitles.py`: CLI `python3 scripts/subtitles.py <words.json> <subs.srt> [--max-chars 32] [--max-dur 6]`.
  - `scripts/evidence.py`: CLI `python3 scripts/evidence.py [slug]` generating `videos/<slug>/van-tay.sha256`.
  - `scripts/brain_index.py`: CLI `python3 scripts/brain_index.py` generating `brain/INDEX.md` with header `# Mục lục bộ não Anh Áo Vàng Sinh Tồn`.

- [ ] **Step 1: Initialize local git repo, `.gitignore`, `package.json`, and install Playwright**

Run:
```bash
cd /home/thanh2323/duanmoi && git init
```
Create `.gitignore` (ignoring `node_modules/`, `__pycache__/`, `*.pyc`, `.render-cache/`, `.voice-cache/`, `.aav-*`, `.pytest_cache/`) and `package.json` (`"name": "anh-ao-vang-sinh-ton"`, `"type": "module"`, `"dependencies": { "playwright": "1.48.2" }`). Install local `node_modules/playwright` cleanly via `npm install --offline` or `npm install` (reusing existing Chromium cache so no re-download is needed).

- [ ] **Step 2: Write failing infrastructure test `tests/test_infra.py` (Python `unittest`)**

`unittest.TestCase` class `TestInfra` with 4 methods asserting:
1. `test_assets_and_licenses_present`: `rights/LICENSES.md`, `assets/fonts/inter-vietnamese-800-normal.woff2`, `assets/fonts/Anton-Regular.ttf`, and `assets/sfx/kenney/` all exist.
2. `test_no_gocnhinkhac_leakage_in_scripts`: none of `['gocnhinkhac', 'Sổ Tay Kẻ Khờ', 'Góc Nhìn Khác', 'Thanh Bình', '.gnk-']` appear in any `.py`/`.js`/`.mjs` file under `scripts/`.
3. `test_voice_cli_defaults_to_adam`: `python3 scripts/voice.py --list` prints `Adam` and `scripts/voice.py` contains `default='Adam'`.
4. `test_subtitles_and_evidence_cli`: `scripts/subtitles.py` turns a 2-word temp `words.json` (`Ngày ba.`) into a valid `.srt` containing `Ngày ba.`.

- [ ] **Step 3: Run test to verify it fails**

Run: `cd /home/thanh2323/duanmoi && python3 -m unittest tests/test_infra.py -v`  
Expected: FAIL (missing `rights/LICENSES.md`, `assets/`, and `scripts/`).

- [ ] **Step 4: Copy OFL/CC0 assets, write `rights/LICENSES.md`, and port scrubbed infrastructure scripts**

1. Copy `assets/fonts/` and `assets/sfx/kenney/` from `/home/thanh2323/gocnhinkhac/assets/` into `/home/thanh2323/duanmoi/assets/`; add `assets/music/README.md` and `rights/LICENSES.md` documenting Inter/Anton (OFL), Kenney SFX (CC0), VieNeu-TTS v3 Turbo (Apache-2.0), and procedural code audio/graphics (100% original).
2. Port `scripts/lib/scene.mjs`, `scripts/render.mjs`, `scripts/validate.mjs`, `scripts/vieneu_voice.py`, `scripts/voice.py`, `scripts/wordlib.py`, `scripts/subtitles.py`, `scripts/evidence.py`, `scripts/brain_index.py`:
   - Replace all `.gnk-` temp/cache prefixes with `.aav-`.
   - Remove all Noir-specific `REQUIRED`/`TONES` assumptions in `scene.mjs` (`TONES`: `['amber', 'cyan', 'red', 'green', 'slate', 'light', 'dark']`; `REQUIRED` updated for Survival overlays: `hud_panel: []`, `choice_ab: ['a', 'b']`, `callout: ['text']`, `sfx_text: ['text']`, `subtitle_cinema: ['text']`, `day_card: ['day']`, `inventory_popup: ['items']`, `prop: ['kind']`).
   - Update `voice.py` and `vieneu_voice.py` default voice to `'Adam'` (`--list` highlights `Adam` default + `Hải Đăng`, `Adam bựa`, `Thiện Minh`, `Thái Sơn`).
   - Update `brain_index.py` heading to `# Mục lục bộ não Anh Áo Vàng Sinh Tồn`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `cd /home/thanh2323/duanmoi && python3 -m unittest tests/test_infra.py -v`  
Expected: All 4 tests PASS.

- [ ] **Step 6: Commit**

```bash
cd /home/thanh2323/duanmoi && git add .gitignore package.json package-lock.json rights assets scripts tests/test_infra.py docs/superpowers/specs
git commit -m "chore: bootstrap isolated project, CC0/OFL assets, and clean infrastructure"
```

---

### Task 2: Self-Learning Brain (`AGENTS.md`, `brand/kenh.md`, `brain/**`)

**Files:**
- Create: `AGENTS.md`, `brand/kenh.md`
- Create: `brain/decisions.md`, `brain/roadmap.md`, `brain/lessons/inbox.md`
- Create: `brain/rules/{invariants,visual-style,audio,shorts-storytelling,long-storytelling,edit-and-motion,defaults}.md`
- Create: `brain/workflow/{1-ideas-script,2-voice-storyboard,3-produce-qa-learn}.md`
- Create: `brain/knowledge/{content-pillars,voice-and-tone,youtube-monetization,youtube-seo-titles}.md`
- Generate: `brain/INDEX.md` (via `python3 scripts/brain_index.py`)
- Test: `tests/test_brain.py`

**Interfaces:**
- Consumes: `scripts/brain_index.py` from Task 1; approved spec `docs/superpowers/specs/2026-12-07-anh-ao-vang-sinh-ton-design.md`.
- Produces: Complete 4-tier knowledge base (`AGENTS.md` + `brain/INDEX.md` + all rule/workflow/knowledge files) ready for any agent session.

- [ ] **Step 1: Write failing brain governance test `tests/test_brain.py` (Python `unittest`)**

`unittest.TestCase` class `TestBrain` asserting:
1. `test_required_brain_files_exist`: all 20 required files (`AGENTS.md`, `brand/kenh.md`, `brain/INDEX.md`, `brain/decisions.md`, `brain/roadmap.md`, `brain/lessons/inbox.md`, 7 `brain/rules/*.md`, 3 `brain/workflow/*.md`, 4 `brain/knowledge/*.md`) exist.
2. `test_brain_files_size_header_and_index_clean`: `python3 scripts/brain_index.py` exits 0 with zero `CẢNH BÁO`; every `brain/**/*.md` (excluding `brain/INDEX.md` and `brain/reference/`) begins with `> Dùng khi:`, has `<= 150` lines, and `<= 8500` bytes.
3. `test_no_noir_leakage_in_brain`: none of `['Sổ Tay Kẻ Khờ', 'Thanh Bình', 'gocnhinkhac']` appear in any required brain/brand file.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/thanh2323/duanmoi && python3 -m unittest tests/test_brain.py -v`  
Expected: FAIL (missing `AGENTS.md`, `brand/kenh.md`, `brain/**`).

- [ ] **Step 3: Author `AGENTS.md`, `brand/kenh.md`, and all `brain/` markdown files**

Write every required file concisely (`<= 120` lines each, first line `> Dùng khi: ...` for all `brain/**/*.md`) encoding the exact locked decisions from the spec:
- `AGENTS.md`: Project identity (**Anh Áo Vàng Sinh Tồn**), strict isolation inside `/home/thanh2323/duanmoi`, 4-tier context loading, self-learning feedback/lesson promotion, and 4 human approval gates.
- `brand/kenh.md`: Channel name (`@AnhAoVangSinhTon`), Hero IP anchors (`#E5A319`/`#FFD562` parka, `#2D4034` pack, `#C8502C` roll), Hybrid 1+3 visual style, voice **`Adam`**, 60/40 real-world + sci-fi/apocalypse ratio.
- `brain/rules/*.md`: Exact visual tokens/rules (`visual-style.md`), `Adam` voice + 3-state survival score + SFX (`audio.md`), 45–70s Shorts & 6–12m Long-form story rules, camera/motion/HUD interpolation rules (`edit-and-motion.md`), QA numeric targets (`defaults.md`), and immutable YPP/isolation laws (`invariants.md`).
- `brain/workflow/*.md`: Exact 3-stage CLI commands (`voice.py`, `subtitles.py`, `validate.mjs`, `sound.py`, `render.mjs`, `brand_kit.py`, `qa.py`, `evidence.py`).
- `brain/knowledge/*.md`: 2 pillars + 10 starter survival ideas (6 real-world VN + 4 clean-YPP apocalypse/fantasy), natural Southern Vietnamese dialogue guide for `Adam`, YPP survival safety guardrails (banned trigger words & clean replacements), and CTR Title + Thumbnail rules.
- `brain/decisions.md` (dated `2026-12-07`), `brain/roadmap.md`, `brain/lessons/inbox.md`.
- Run `python3 scripts/brain_index.py` to generate `brain/INDEX.md`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd /home/thanh2323/duanmoi && python3 -m unittest tests/test_brain.py -v`  
Expected: All 3 tests PASS with 0 `brain_index.py` warnings.

- [ ] **Step 5: Commit**

```bash
cd /home/thanh2323/duanmoi && git add AGENTS.md brand/kenh.md brain tests/test_brain.py
git commit -m "docs(brain): add 4-tier self-learning brain and brand bible for Anh Ao Vang Sinh Ton"
```

---

### Task 3: Survival Engine Core & Atmospheric Lighting (`engine/core/*`, `engine/look/atmosphere.js`)

**Files:**
- Create: `engine/index.html`, `engine/main.js`
- Create: `engine/core/ctx.js`, `engine/core/anim.js`, `engine/core/render.js`, `engine/core/lint.js`
- Create: `engine/look/atmosphere.js`
- Test: `tests/test_engine_core.mjs`

**Interfaces:**
- Consumes: `assets/fonts/*` (loaded in `engine/index.html`), `scripts/lib/scene.mjs` from Task 1.
- Produces:
  - `engine/core/ctx.js`: exports `S, W, H, BW, BH, K, PORTRAIT, cv, c, TAU, clamp, lerp, seg, eo, eio, esin, back, hash, rng, SURVIVAL_THEMES, T, E, O, PROP, BG_SET, F, A, rrect, rgba, getWorldTime, setWorldTime`.
  - `engine/core/anim.js`: exports `EASE` (`linear, eo, eio, esin, snap, back, punch`), `stepTime(t, stepFps)`, `interpVal(spec, u)` (handles scalar or `[from, to]`), `shakeOffset(t, amp, freq)`.
  - `engine/look/atmosphere.js`: exports `drawFlashlightBeam(x0, y0, angle, len, spread, t, alpha)`, `drawDustCone(x0, y0, angle, len, spread, t, count)`, `drawRain(x, y, w, h, t, count, slant)`, `drawFloorSpill(poly, col, alpha)`, `drawMist(y0, y1, col, alpha)`, `applyAtmospherePostFX(opts)` (grain `<= 0.045`, vignette `<= 0.52`, optional soft rim bloom).
  - `engine/core/render.js`: sets `window.render(t)` and exports `draw(t)` running the 5-layer survival pipeline (*World Set → Atmosphere/Light → World Elements `E` → PostFX → HUD/Overlay `O`*) with camera modes (`still`, `breathe`, `push_stop`, `handheld_tense`, `shake`, `cuts`, `keys`) and transitions (`cut`, `fade`, `dip`, `whip`, `flash_light`).
  - `engine/core/lint.js`: sets `window.lint(t)` & `window.READY`; detects `overflow`, `contrast` (`< 2.0`), `overlap`, and `safezone` on 9:16 Shorts (top `y0 < 0.095*H`, bottom `y1 > 0.815*H`, and right YouTube Shorts icon column `x1 > 0.86*W && y1 > 0.45*H`).

- [ ] **Step 1: Write failing engine core test `tests/test_engine_core.mjs`**

Test using Playwright + `scripts/lib/scene.mjs`:
1. Renders a 16:9 (`1920×1080`) and 9:16 (`1080×1920`) minimal scene exercising `window.READY`, `window.render(0.5)` determinism (two identical calls produce byte-identical PNG buffers), and `handheld_tense` / `push_stop` camera modes without runtime errors.
2. Runs `window.lint(0.5)` on a 9:16 scene with an intentional right-column text at `(x: 980, y: 1200)` and an intentional bottom-zone text at `(x: 540, y: 1750)` and asserts both emit `kind === 'safezone'` findings.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/thanh2323/duanmoi && node tests/test_engine_core.mjs`  
Expected: FAIL (`engine/index.html` does not exist).

- [ ] **Step 3: Implement `engine/index.html`, `engine/main.js`, `engine/core/{ctx,anim,render,lint}.js`, and `engine/look/atmosphere.js`**

- Load `InterVN` (`500/700/800/900`) and `AntonVN` from `/assets/fonts/` in `engine/index.html`.
- Implement `SURVIVAL_THEMES` (`night`, `day`, `storm`, `freeze`) in `ctx.js` with the exact hex tokens from Spec Section 6.1.
- Implement deterministic seeded dust/rain/grain in `atmosphere.js` (using `rng(seed)` so frame `t` is 100% deterministic across chunk-cache workers!).
- Implement `lint.js` with the 9:16 right-column (`x1 > W * 0.86 && y1 > H * 0.45`), top (`y0 < H * 0.095`), and bottom (`y1 > H * 0.815`) safe-zone checks.
- Wire `engine/main.js` to load core + atmosphere + (placeholders/imports extended in Tasks 4–5) + `S.props`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /home/thanh2323/duanmoi && node tests/test_engine_core.mjs`  
Expected: PASS (determinism verified + both 9:16 safe-zone violations caught).

- [ ] **Step 5: Commit**

```bash
cd /home/thanh2323/duanmoi && git add engine tests/test_engine_core.mjs
git commit -m "feat(engine): add deterministic 2D survival core, camera, atmosphere, and 9:16 safe-zone linter"
```

---

### Task 4: Hero IP (`hero_aovang.js`), 6+1 Survival World Sets (`survival_sets.js`) & Props (`survival_props.js`)

**Files:**
- Create: `engine/elements/hero_aovang.js`
- Create: `engine/look/world/survival_sets.js`
- Create: `engine/elements/survival_props.js`
- Modify: `engine/main.js` (import new element & world modules)
- Test: `tests/test_world_and_hero.mjs`

**Interfaces:**
- Consumes: `ctx.js` (`E, PROP, BG_SET, K, c, rrect, lerp, seg, clamp`), `anim.js`, `atmosphere.js` from Task 3; visual standard in `docs/superpowers/specs/ref/hybrid-1-3-dem.png` and `hybrid-1-3-ngay.png`.
- Produces:
  - `E.hero_aovang(e, t, tl)`: params `{ x, y, s, facing: 1|-1, pose: 'stand_alert'|'walk_move'|'crouch_hide'|'act_use'|'closeup_face'|'wide_silhouette', expr: 'focused'|'tense'|'sweat'|'shock'|'relieved'|'determined', hold: 'flashlight'|'radio'|'water'|'tool'|'map'|'none', rimColor?, beam?: boolean, actionAt?: number, blinkAt?: number[] }`.
  - `BG_SET`: registers 7 sets (`corridor_blackout`, `basement_b2`, `supermarket_dark`, `rooftop_storm`, `flooded_street`, `forest_camp`, `cutaway_plan`) callable via `sh.bg = { set, time: 'night'|'day'|'dusk', rain?: boolean, ... }`, adapting framing cleanly to both 16:9 (`1920×1080`) and 9:16 (`1080×1920`).
  - `E.prop(e, t, tl)` + `PROP` registry: `water_jugs`, `rain_tarp`, `backpack_open`, `radio_wave`, `danger_shadow`, `door_lock`, `battery_pack`, `inox_tank`.

- [ ] **Step 1: Write failing visual matrix test `tests/test_world_and_hero.mjs`**

Test via Playwright:
1. Loops through all 6 poses × 6 expressions × 6 held props of `hero_aovang`, asserting 0 console/page errors and non-empty center pixel variance.
2. Loops through all 7 `BG_SET` backgrounds (`corridor_blackout`, `basement_b2`, `supermarket_dark`, `rooftop_storm`, `flooded_street`, `forest_camp`, `cutaway_plan`) at BOTH `1920×1080` and `1080×1920`, asserting 0 errors, non-blank canvas, and that `rooftop_storm` (`time: 'day'`) has mean luminance strictly greater than `corridor_blackout` (`time: 'night'`) by at least `+35` (confirming real Day vs Night separation).
3. Verifies all 8 `PROP` kinds render cleanly without throwing.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/thanh2323/duanmoi && node tests/test_world_and_hero.mjs`  
Expected: FAIL (missing `hero_aovang`, `BG_SET` entries, `PROP` entries).

- [ ] **Step 3: Implement `hero_aovang.js`, `survival_sets.js`, `survival_props.js` and wire into `engine/main.js`**

- Build `hero_aovang.js` matching the Hybrid 1+3 proportions, `#E5A319`/`#FFD562` cel-shaded parka, `#2D4034` pack + `#C8502C` roll, `#091017` comic ink outline, dynamic `rimColor`, natural walk/breathe/blink cycles, flashlight volumetric cone + dust motes when `hold === 'flashlight' && beam !== false`, and `actionAt` triggers (raise flashlight, lift walkie-talkie with blinking green LED, drink water, head turn).
- Build all 7 `BG_SET` scenes in `survival_sets.js` (including Vietnamese rooftop stainless steel water tank in `rooftop_storm`, ajar EXIT stairwell with emerald volumetric halo + cracked storm window in `corridor_blackout`, concrete pillars + parked car silhouettes in `basement_b2`, dark shelving aisles in `supermarket_dark`, flooded VN city street in `flooded_street`, misty pine/jungle camp in `forest_camp`, and 3-floor tactical building cross-section in `cutaway_plan`).
- Build the 8 survival props in `survival_props.js`.

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /home/thanh2323/duanmoi && node tests/test_world_and_hero.mjs`  
Expected: PASS (all poses, sets at 16:9 & 9:16, day/night luminance gap, and props verified).

- [ ] **Step 5: Commit**

```bash
cd /home/thanh2323/duanmoi && git add engine tests/test_world_and_hero.mjs
git commit -m "feat(engine): add Anh Ao Vang hero IP, 7 VN survival world sets, and props"
```

---

### Task 5: State-Driven Survival HUD, Radar, Choice A/B & Captions (`engine/overlays/*`)

**Files:**
- Create: `engine/overlays/survival_hud.js`
- Create: `engine/overlays/text.js`
- Modify: `engine/main.js` (import overlay modules)
- Test: `tests/test_hud_and_captions.mjs`

**Interfaces:**
- Consumes: `ctx.js` (`O, W, H, K, PORTRAIT, c, rrect, clamp, lerp, seg`), `anim.js` (`interpVal, EASE`), `lint.js` from Task 3.
- Produces:
  - `O.hud_panel(e, t, tl, sh)`: `{ day, time, location, stats: [{ label, val: number|[from,to], color, unit? }] }` — clamps interpolated values to `[0, 100]`, flashes red alert when `< 25`, shows `▲`/`▼` when changing, auto-adapts to compact top safe-zone banner on 9:16 (`y >= 0.10*H`).
  - `O.radar_map(e, t, tl)`: `{ title, rooms?, player: [nx, ny], coneAngle?, threats?: [{ x, y, label? }] }`.
  - `O.choice_ab(e, t, tl)`: `{ a: { title, sub?, pct? }, b: { title, sub?, pct? }, countdown?: number, pick?: 'a'|'b', pickAt?: number }` — 2-column bottom bar on 16:9; stacked cards inside 9:16 safe zone (`y <= 0.80*H`, `x <= 0.84*W`).
  - `O.inventory_popup(e, t, tl)`: `{ items: [{ name, delta, tone? }], t0?: number, dur?: number }`.
  - `O.callout(e, t, tl)`: `{ ax, ay, bx, by, title, text, tone? }`.
  - `O.sfx_text(e, t, tl)`: `{ x, y, text, rot?, tone?, popAt? }`.
  - `O.cinema_bars(e, t, tl)`: `{ h?: 42 }` (auto-disabled on 9:16 unless `force: true`).
  - `O.captions_short(e, t, tl, sh)`: `{ words: [[s, e, w], ...], maxWords?: 5, bandY?: [1260, 1440] }` — renders active 3–5 word Vietnamese phrase synced to `t`, **automatically hides when `choice_ab` is active in the same shot** to guarantee zero overlap.
  - `O.subtitle_cinema(e, t, tl)` & `O.day_card(e, t, tl)`: selective 16:9 emphasis subtitle & full-screen Day/Chapter transition card.

- [ ] **Step 1: Write failing HUD & Captions test `tests/test_hud_and_captions.mjs`**

Test via Playwright:
1. Renders a 16:9 Night scene with `hud_panel` (interpolating `water: [34, -10]` and `battery: [22, 18]` to verify safe `[0, 100]` clamping & `< 25%` warning), `radar_map`, `choice_ab`, `sfx_text`, and `cinema_bars`, asserting `window.lint(0.5)` returns `0` issues.
2. Renders a 9:16 Shorts scene with `hud_panel`, `inventory_popup`, `captions_short` (given sample `words` covering `0..3s`), AND `choice_ab` active at `t = 2.0`:
   - At `t = 0.8` (no `choice_ab`): `captions_short` text renders inside `y = 1260..1440` and `window.lint(0.8)` returns `0` issues.
   - At `t = 2.2` (`choice_ab` active): `captions_short` auto-yields and `window.lint(2.2)` returns `0` overlap/safezone issues.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/thanh2323/duanmoi && node tests/test_hud_and_captions.mjs`  
Expected: FAIL (`hud_panel`, `choice_ab`, `captions_short` not registered in `O`).

- [ ] **Step 3: Implement `engine/overlays/survival_hud.js` and `engine/overlays/text.js`, wire into `engine/main.js`**

Follow the exact glass HUD styling (`rgba(7,14,22,0.76)`, `#F4B41A` left accent strip, glowing rounded progress bars) from `hybrid-1-3-dem.png` / `hybrid-1-3-ngay.png`, with clean 9:16 safe-zone responsive positioning (`x <= W * 0.84` in lower half so YouTube Shorts action icons never cover cards or captions).

- [ ] **Step 4: Run test to verify it passes**

Run: `cd /home/thanh2323/duanmoi && node tests/test_hud_and_captions.mjs`  
Expected: PASS (0 lint errors on both 16:9 and 9:16, clamping & caption-yield verified).

- [ ] **Step 5: Commit**

```bash
cd /home/thanh2323/duanmoi && git add engine tests/test_hud_and_captions.mjs
git commit -m "feat(engine): add state-driven survival HUD, radar, A/B cards, and safe-zone Shorts captions"
```

---

### Task 6: Survival Audio Mixer (`scripts/sound.py`) & Survival QA Suite (`scripts/qa.py`)

**Files:**
- Create: `scripts/sound.py`
- Create: `scripts/qa.py`
- Test: `tests/test_sound_and_qa.py`

**Interfaces:**
- Consumes: `assets/sfx/kenney/**`, `scripts/validate.mjs`, `scene.json` schema (`shots[i].mood`, `shots[i].bg.set`, `shots[i].sfx`, HUD/choice overlays), `words.json`, FFmpeg.
- Produces:
  - `scripts/sound.py`: CLI `python3 scripts/sound.py <scene.json> <vo.wav> <mix.wav> [--bed-db -20.0] [--amb-db -29.0] [--mix-json mix.json]`. Generates 3-state procedural survival score (`prep` / `tension` / `alert`), carves `230–1450 Hz` on music bed + sidechain ducks under raw `Adam` vocal (`highpass=f=55` only), layers set-matched ambience (`corridor_blackout`, `rooftop_storm`, `basement_b2`, `flooded_street`, `forest_camp`, `supermarket_dark`, fallback room tone), fires survival SFX (`flashlight`, `step`, `creak`, `radio`, `hud_warn`, `choice_pop`, `item_get`, `knock`, `boom`), masters to `-14 LUFS`, and writes `mix.json` telemetry (`integrated_lufs`, `true_peak_db`, `bed_db`, `sfx_count`).
  - `scripts/qa.py`: CLI `python3 scripts/qa.py <video_dir> [--mode auto|shorts|long]` writing `<video_dir>/qa.md` and exiting `0` when `0 LỖI` (non-zero if any `LỖI`). Checks: required files, `validate.mjs` 0 errors/lint, 16:9 (`1920×1080`) or 9:16 (`1080×1920`), 30 fps, max static gap `<= 4.0s` (counting camera moves, `actionAt`, HUD stat interpolation, overlay popups), `-14 LUFS ± 1.5 LU`, and YPP banned-word scan (`chết`, `giết`, `máu me`, `tự tử`, `xác chết`) on `kich-ban.md` metadata/first 30s and `dang-tai.md`.

- [ ] **Step 1: Write failing audio & QA test `tests/test_sound_and_qa.py` (Python `unittest`)**

`unittest.TestCase` class `TestSoundAndQA` with 2 methods:
1. `test_sound_mixer_hits_target_lufs_and_handles_unknown_set`: synthesizes a 6s 24kHz voice WAV and 2-shot `scene.json` (shot 1: `bg.set: 'unknown_cave'`, `sfx: flashlight`; shot 2: `mood: 'alert'`, `bg.set: 'rooftop_storm'`, `sfx: choice_pop`), runs `python3 scripts/sound.py <scene> <vo> <mix> --mix-json <mj>`, asserts `-15.5 <= integrated_lufs <= -12.5` and `sfx_count >= 2`.
2. `test_qa_catches_ypp_trigger_and_static_shot`: constructs a temp video dir with a 5.5s static shot (no `cam`/`actionAt`/HUD changes) and title `# Tiêu đề: Sống hay chết trong hầm tối`, runs `python3 scripts/qa.py <dir> --no-browser`, asserts non-zero exit code and `qa.md` reports `LỖI` for both YPP trigger and static hold `> 4.0s`.

- [ ] **Step 2: Run test to verify it fails**

Run: `cd /home/thanh2323/duanmoi && python3 -m unittest tests/test_sound_and_qa.py -v`  
Expected: FAIL (`scripts/sound.py` and `scripts/qa.py` do not exist).

- [ ] **Step 3: Implement `scripts/sound.py` and `scripts/qa.py`**

- In `scripts/sound.py`:
  - Synthesize 3-state survival bed (`prep`: warm plucked acoustic/synth pulse; `tension`: deep 72 BPM bass pulse + atmospheric pad; `alert`: urgent 108 BPM heartbeat + tension riser, smooth crossfades between shots).
  - Apply voice-carve EQ (`230–1450 Hz`, `-4.5 dB`) on bed + sidechain ducking; keep `Adam` raw (`highpass=f=55` only).
  - Synthesize/load ambience per `bg.set` (graceful fallback to subtle room tone for unknown sets) and map all 9 survival SFX kinds to Kenney CC0 files or clean procedural pulses (e.g. `hud_warn` short dual-beep, `radio` band-limited static click).
  - Normalize final mix to `-14 LUFS` using FFmpeg `loudnorm` two-pass measurement and save `mix.json`.
- In `scripts/qa.py`:
  - Implement all Survival QA checks, `--no-browser` flag for fast unit tests (full browser lint enabled by default), YPP trigger-word scanner on titles/metadata/first 30s, static-gap detector (`<= 4.0s`), and clean Markdown table output to `qa.md`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd /home/thanh2323/duanmoi && python3 -m unittest tests/test_sound_and_qa.py -v`  
Expected: Both tests PASS.

- [ ] **Step 5: Commit**

```bash
cd /home/thanh2323/duanmoi && git add scripts/sound.py scripts/qa.py tests/test_sound_and_qa.py
git commit -m "feat(audio-qa): add 3-state survival sound mixer (-14 LUFS) and YPP/retention QA suite"
```

---

### Task 7: Brand Kit (`brand_kit.py`), Visual Catalog (`survival-catalog.jpg`) & End-to-End Dry Run

**Files:**
- Create: `scripts/brand_kit.py`
- Create: `scripts/survival_catalog.py`
- Generate: `brand/avatar-chinh.png` (800×800), `brand/visual-lab/thumb-16x9-mau.jpg`, `brand/visual-lab/thumb-9x16-mau.jpg`, `brand/visual-lab/survival-catalog.jpg`

**Interfaces:**
- Consumes: `scripts/render.mjs`, `scripts/sound.py`, `scripts/qa.py`, `scripts/evidence.py`, and the complete `engine/` from Tasks 3–5.
- Produces:
  - `scripts/brand_kit.py`: CLI `python3 scripts/brand_kit.py avatar | thumb <dir> --ep 01 --line1 "..." --line2 "..." [--sub "..."] | thumb-short <dir> ...`.
  - `scripts/survival_catalog.py`: CLI `python3 scripts/survival_catalog.py` rendering `brand/visual-lab/survival-catalog.jpg` showing all 6 Hero poses, all 7 world sets (Night & Day), and both 16:9 + 9:16 HUD/Radar/Choice A-B/Captions compositions.

- [ ] **Step 1: Implement `scripts/brand_kit.py` and generate official Avatar + 16:9/9:16 sample thumbnails**

Run:
```bash
cd /home/thanh2323/duanmoi
python3 scripts/brand_kit.py avatar
python3 scripts/brand_kit.py thumb brand/visual-lab --ep 01 --line1 "NGÀY 03" --line2 "TẦNG 14 MẤT ĐIỆN" --sub "CHỈ CÒN 18% PIN" --out brand/visual-lab/thumb-16x9-mau.jpg
python3 scripts/brand_kit.py thumb-short brand/visual-lab --ep 01 --line1 "TẦNG 14" --line2 "MẤT ĐIỆN" --sub "CHỌN A HAY B?" --out brand/visual-lab/thumb-9x16-mau.jpg
```
Expected: `brand/avatar-chinh.png` (`800×800`), `thumb-16x9-mau.jpg` (`1920×1080`), `thumb-9x16-mau.jpg` (`1080×1920`) created cleanly with 0 errors.

- [ ] **Step 2: Implement `scripts/survival_catalog.py` and generate `brand/visual-lab/survival-catalog.jpg`**

Run:
```bash
cd /home/thanh2323/duanmoi && python3 scripts/survival_catalog.py
```
Expected: `brand/visual-lab/survival-catalog.jpg` created cleanly with all 6 Hero poses, 7 world sets, and 16:9 + 9:16 HUD/Captions previews.

- [ ] **Step 3: Visually inspect Avatar, sample Thumbnails, and `survival-catalog.jpg` via `read_file`**

Verify zero clipped Vietnamese diacritics, crisp Hybrid 1+3 lighting/rim-light, clean 9:16 safe zones, and unmistakable yellow-parka Anh Áo Vàng identity. Fix any visual flaw inline before proceeding.

- [ ] **Step 4: Run full automated test suite + 6-second end-to-end render/mix/QA smoke check**

Run:
```bash
cd /home/thanh2323/duanmoi
python3 -m unittest discover -s tests -v
node tests/test_engine_core.mjs
node tests/test_world_and_hero.mjs
node tests/test_hud_and_captions.mjs
```
Also render a 6-second 9:16 smoke MP4 (using `render.mjs` + `sound.py` + `validate.mjs` into `/tmp/aav-smoke/` so `videos/` stays clean for real Pilot #01) and verify FFmpeg produces a valid 30 fps H.264 + AAC `-14 LUFS` MP4 with 0 validate/lint errors.

- [ ] **Step 5: Commit Phase 1A completion**

```bash
cd /home/thanh2323/duanmoi && git add scripts/brand_kit.py scripts/survival_catalog.py brand/avatar-chinh.png brand/visual-lab
git commit -m "feat(brand): add Brand Kit, official Avatar, sample Thumbnails, and Survival Visual Catalog"
```

---

## Handoff to Phase 1B (After Human Review of Phase 1A Deliverables)

Once the user inspects `brand/avatar-chinh.png`, sample thumbnails, and `brand/visual-lab/survival-catalog.jpg`, Phase 1B immediately runs Pilot Shorts #01 (`videos/short-tang-14-mat-dien`, 50–65s, 9:16) using the freshly built `brain/workflow/1-ideas-script.md` → `2-voice-storyboard.md` → `3-produce-qa-learn.md` with all 4 human approval gates.
