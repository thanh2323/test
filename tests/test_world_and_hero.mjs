import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { launchBrowser, openEngine, checkScene, ROOT } from '../scripts/lib/scene.mjs';

const POSES = ['stand_alert', 'walk_move', 'crouch_hide', 'act_use', 'closeup_face', 'wide_silhouette'];
const EXPRS = ['focused', 'tense', 'sweat', 'shock', 'relieved', 'determined'];
const HOLDS = ['flashlight', 'radio', 'water', 'tool', 'map', 'none'];
const BG_SETS = [
  'corridor_blackout',
  'basement_b2',
  'supermarket_dark',
  'rooftop_storm',
  'flooded_street',
  'forest_camp',
  'cutaway_plan',
];
const PROPS = [
  'water_jugs',
  'rain_tarp',
  'backpack_open',
  'radio_wave',
  'danger_shadow',
  'door_lock',
  'battery_pack',
  'inox_tank',
];

async function runTests() {
  // 0. Static checkScene introspection & zero Math.random check
  {
    const sampleScene = {
      width: 1920,
      height: 1080,
      fps: 30,
      theme: 'night',
      shots: [
        {
          start: 0,
          end: 2.0,
          trans: 'cut',
          bg: { set: 'corridor_blackout', time: 'night', rain: true },
          els: [
            { type: 'hero_aovang', x: 640, y: 860, s: 1, facing: 1, pose: 'stand_alert', expr: 'sweat', hold: 'flashlight' },
            ...PROPS.map((kind, i) => ({ type: 'prop', kind, x: 200 + i * 180, y: 820, s: 1 })),
          ],
        },
      ],
    };
    const report = checkScene(sampleScene, path.join(ROOT, 'tests/dummy-world-scene.json'));
    assert.deepStrictEqual(
      report.errors,
      [],
      `checkScene must accept hero_aovang and all 8 prop kinds with 0 errors, got: ${JSON.stringify(report.errors)}`
    );

    // Ensure engineInfo block('PROP') does not leak F's font keys (e.g. 'ui', 'DISPLAY')
    const invalidPropScene = {
      width: 1920,
      height: 1080,
      fps: 30,
      shots: [
        {
          start: 0,
          end: 2.0,
          bg: { set: 'corridor_blackout', time: 'night' },
          els: [{ type: 'prop', kind: 'ui', x: 600, y: 800, s: 1 }],
        },
      ],
    };
    const invalidPropReport = checkScene(invalidPropScene, path.join(ROOT, 'tests/dummy-invalid-prop.json'));
    assert.ok(
      invalidPropReport.errors.some(err => err.includes('kind "ui"')),
      `checkScene must reject invalid prop.kind "ui", got errors: ${JSON.stringify(invalidPropReport.errors)}`
    );

    const engineFiles = [
      'engine/elements/hero_aovang.js',
      'engine/look/world/survival_sets.js',
      'engine/elements/survival_props.js',
    ];
    for (const rel of engineFiles) {
      const full = path.join(ROOT, rel);
      assert.ok(fs.existsSync(full), `Missing expected engine file: ${rel}`);
      const content = fs.readFileSync(full, 'utf8');
      assert.ok(!/\bMath\.random\s*\(/.test(content), `${rel} must not use Math.random()`);
      assert.ok(!/gocnhinkhac|Sổ Tay Kẻ Khờ|Thanh Bình|\bNoir\b/i.test(content), `${rel} contains forbidden reference`);
    }
    console.log('PASS 1/5: static checkScene introspection, determinism & hygiene');
  }

  const browser = await launchBrowser();
  try {
    // 2. Hero matrix: all 6 poses x 6 expressions x 6 held props + facing, actionAt, blinkAt, beam toggle & determinism
    {
      const scene = {
        width: 1920,
        height: 1080,
        fps: 30,
        theme: 'night',
        shots: [
          {
            start: 0,
            end: 6.0,
            bg: { time: 'night' },
            cam: 'still',
            els: [
              { type: 'hero_aovang', x: 960, y: 820, s: 1.0, facing: 1, pose: 'stand_alert', expr: 'focused', hold: 'flashlight', beam: true },
            ],
          },
        ],
      };

      const page = await openEngine(browser, scene);
      const consoleErrors = [];
      page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

      const result = await page.evaluate(({ poses, exprs, holds }) => {
        const eng = window.ENGINE;
        if (!eng || typeof eng.E.hero_aovang !== 'function') {
          return { missing: true };
        }
        const cv = document.getElementById('c');
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        const sh = window.SCENE.shots[0];

        const measureRegionStats = (rx, ry, rw, rh) => {
          const data = ctx.getImageData(rx, ry, rw, rh).data;
          let sum = 0;
          let sumSq = 0;
          let n = 0;
          for (let i = 0; i < data.length; i += 16) {
            const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
            sum += lum;
            sumSq += lum * lum;
            n++;
          }
          const mean = sum / Math.max(1, n);
          const variance = Math.max(0, sumSq / Math.max(1, n) - mean * mean);
          return { mean, variance };
        };

        const failures = [];
        let tested = 0;
        const poseSignatures = {};

        for (const pose of poses) {
          for (const expr of exprs) {
            for (const hold of holds) {
              sh.els = [
                {
                  type: 'hero_aovang',
                  x: 960,
                  y: pose === 'closeup_face' ? 620 : 840,
                  s: pose === 'wide_silhouette' ? 0.9 : 1.0,
                  facing: 1,
                  pose,
                  expr,
                  hold,
                  beam: hold === 'flashlight',
                  actionAt: 0.4,
                  blinkAt: [0.5],
                },
              ];
              window.render(0.8);
              const stats = measureRegionStats(560, 140, 800, 780);
              if (stats.variance < 18) {
                failures.push({ pose, expr, hold, variance: stats.variance });
              }
              if (expr === 'focused' && hold === 'flashlight') {
                poseSignatures[pose] = `${Math.round(stats.mean * 10)}:${Math.round(stats.variance)}`;
              }
              tested++;
            }
          }
        }

        // Verify beam: true vs beam: false makes a clear brightness difference in front of hero
        sh.els = [{ type: 'hero_aovang', x: 640, y: 840, s: 1, facing: 1, pose: 'stand_alert', expr: 'tense', hold: 'flashlight', beam: true }];
        window.render(0.5);
        const beamOn = measureRegionStats(820, 420, 620, 320).mean;

        sh.els = [{ type: 'hero_aovang', x: 640, y: 840, s: 1, facing: 1, pose: 'stand_alert', expr: 'tense', hold: 'flashlight', beam: false }];
        window.render(0.5);
        const beamOff = measureRegionStats(820, 420, 620, 320).mean;

        // Verify facing: -1 and actionAt + determinism
        sh.els = [{ type: 'hero_aovang', x: 960, y: 840, s: 1, facing: -1, pose: 'act_use', expr: 'determined', hold: 'radio', actionAt: 0.5 }];
        window.render(1.1);
        const detA = cv.toDataURL('image/png');
        window.render(1.1);
        const detB = cv.toDataURL('image/png');

        return {
          missing: false,
          tested,
          failures,
          uniquePoseSigs: new Set(Object.values(poseSignatures)).size,
          beamOn,
          beamOff,
          deterministic: detA === detB,
        };
      }, { poses: POSES, exprs: EXPRS, holds: HOLDS });

      page.checkError();
      await page.close();

      assert.strictEqual(result.missing, false, 'E.hero_aovang must be registered on window.ENGINE.E');
      assert.strictEqual(consoleErrors.length, 0, `Hero matrix console errors: ${consoleErrors.join('; ')}`);
      assert.strictEqual(result.tested, 216, `Expected 216 combinations, tested ${result.tested}`);
      assert.deepStrictEqual(result.failures, [], `Low pixel variance combinations: ${JSON.stringify(result.failures.slice(0, 5))}`);
      assert.ok(result.uniquePoseSigs >= 4, `Expected distinct visual output across poses, got ${result.uniquePoseSigs} unique signatures`);
      assert.ok(result.beamOn > result.beamOff + 3, `Flashlight beam must visibly illuminate ahead (on=${result.beamOn.toFixed(2)}, off=${result.beamOff.toFixed(2)})`);
      assert.strictEqual(result.deterministic, true, 'Hero render must be 100% deterministic');
      console.log(`PASS 2/5: hero_aovang 6x6x6 matrix (${result.tested} combos), beam toggle & determinism`);
    }

    // 3 & 4. All 7 BG_SET backgrounds at 16:9 (1920x1080) and 9:16 (1080x1920) + Day vs Night luminance gap
    for (const [label, width, height] of [['16:9', 1920, 1080], ['9:16', 1080, 1920]]) {
      const scene = {
        width,
        height,
        fps: 30,
        theme: 'night',
        shots: [{ start: 0, end: 4.0, bg: { set: 'corridor_blackout', time: 'night', rain: true }, cam: 'still', els: [] }],
      };

      const page = await openEngine(browser, scene);
      const consoleErrors = [];
      page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

      const res = await page.evaluate(sets => {
        const eng = window.ENGINE;
        const cv = document.getElementById('c');
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        const sh = window.SCENE.shots[0];

        const missing = sets.filter(s => typeof eng.BG_SET[s] !== 'function');
        if (missing.length) return { missing };

        const measureFull = () => {
          const data = ctx.getImageData(0, 0, cv.width, cv.height).data;
          let sum = 0;
          let sumSq = 0;
          let n = 0;
          for (let i = 0; i < data.length; i += 64) {
            const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
            sum += lum;
            sumSq += lum * lum;
            n++;
          }
          const mean = sum / Math.max(1, n);
          const variance = Math.max(0, sumSq / Math.max(1, n) - mean * mean);
          return { mean, variance };
        };

        const defaultTime = {
          corridor_blackout: 'night',
          basement_b2: 'night',
          supermarket_dark: 'night',
          rooftop_storm: 'day',
          flooded_street: 'day',
          forest_camp: 'dusk',
          cutaway_plan: 'night',
        };

        const metrics = {};
        for (const setName of sets) {
          sh.bg = { set: setName, time: defaultTime[setName] || 'night', rain: setName === 'corridor_blackout' || setName === 'flooded_street' };
          window.render(1.2);
          metrics[setName] = measureFull();
        }

        // Explicitly compare rooftop_storm (day) vs corridor_blackout (night)
        sh.bg = { set: 'rooftop_storm', time: 'day', rain: false };
        window.render(1.0);
        const dayRooftop = measureFull();

        sh.bg = { set: 'corridor_blackout', time: 'night', rain: true };
        window.render(1.0);
        const nightCorridor = measureFull();

        // Also test dusk + rain toggle on rooftop_storm
        sh.bg = { set: 'rooftop_storm', time: 'dusk', rain: true };
        window.render(1.5);
        const duskRooftop = measureFull();

        return { missing: [], metrics, dayRooftop, nightCorridor, duskRooftop };
      }, BG_SETS);

      page.checkError();
      await page.close();

      assert.deepStrictEqual(res.missing, [], `[${label}] Missing BG_SET entries: ${JSON.stringify(res.missing)}`);
      assert.strictEqual(consoleErrors.length, 0, `[${label}] BG_SET console errors: ${consoleErrors.join('; ')}`);
      for (const setName of BG_SETS) {
        const m = res.metrics[setName];
        assert.ok(m.variance >= 35, `[${label}] BG_SET.${setName} appears blank/flat (variance=${m.variance.toFixed(2)})`);
      }
      const gap = res.dayRooftop.mean - res.nightCorridor.mean;
      assert.ok(
        gap >= 35,
        `[${label}] rooftop_storm(day) luminance (${res.dayRooftop.mean.toFixed(1)}) must exceed corridor_blackout(night) (${res.nightCorridor.mean.toFixed(1)}) by >= 35 (got +${gap.toFixed(1)})`
      );
      assert.ok(res.duskRooftop.variance >= 30, `[${label}] rooftop_storm(dusk, rain) should render cleanly`);
      console.log(`PASS ${label === '16:9' ? '3/5' : '4/5'}: all 7 BG_SETs at ${label} (${width}x${height}), Day-Night lum gap = +${gap.toFixed(1)}`);
    }

    // 5. All 8 PROP kinds render cleanly via E.prop
    {
      const scene = {
        width: 1920,
        height: 1080,
        fps: 30,
        theme: 'night',
        shots: [{ start: 0, end: 3.0, bg: { time: 'night' }, cam: 'still', els: [] }],
      };

      const page = await openEngine(browser, scene);
      const consoleErrors = [];
      page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

      const propRes = await page.evaluate(kinds => {
        const eng = window.ENGINE;
        if (typeof eng.E.prop !== 'function') return { missingEProp: true };
        const missing = kinds.filter(k => typeof eng.PROP[k] !== 'function');
        if (missing.length) return { missingEProp: false, missing };

        const cv = document.getElementById('c');
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        const sh = window.SCENE.shots[0];

        const low = [];
        for (const kind of kinds) {
          sh.els = [{ type: 'prop', kind, x: 960, y: 600, s: 1.15 }];
          window.render(0.9);
          const data = ctx.getImageData(660, 300, 600, 600).data;
          let sum = 0;
          let sumSq = 0;
          let n = 0;
          for (let i = 0; i < data.length; i += 16) {
            const lum = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
            sum += lum;
            sumSq += lum * lum;
            n++;
          }
          const mean = sum / Math.max(1, n);
          const variance = Math.max(0, sumSq / Math.max(1, n) - mean * mean);
          if (variance < 12) low.push({ kind, variance });
        }

        return { missingEProp: false, missing: [], low };
      }, PROPS);

      page.checkError();
      await page.close();

      assert.strictEqual(propRes.missingEProp, false, 'E.prop must be registered on window.ENGINE.E');
      assert.deepStrictEqual(propRes.missing, [], `Missing PROP kinds: ${JSON.stringify(propRes.missing)}`);
      assert.strictEqual(consoleErrors.length, 0, `PROP console errors: ${consoleErrors.join('; ')}`);
      assert.deepStrictEqual(propRes.low, [], `PROP kinds rendered blank/flat: ${JSON.stringify(propRes.low)}`);
      console.log(`PASS 5/5: all ${PROPS.length} survival PROP kinds render cleanly via E.prop`);
    }

    console.log('ALL WORLD & HERO TESTS PASSED');
  } finally {
    await browser.close();
  }
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
