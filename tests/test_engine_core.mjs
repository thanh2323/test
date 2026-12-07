import assert from 'assert';
import { launchBrowser, openEngine, lintScene, checkScene } from '../scripts/lib/scene.mjs';

async function capturePng(page, t) {
  const b64 = await page.evaluate(async time => {
    await window.render(time);
    return document.getElementById('c').toDataURL('image/png').slice(22);
  }, t);
  return Buffer.from(b64, 'base64');
}

async function runTests() {
  const browser = await launchBrowser();
  try {
    // 1. 16:9 scene: READY, determinism, camera modes (handheld_tense, push_stop), transitions, themes & fonts
    {
      const scene16x9 = {
        width: 1920,
        height: 1080,
        fps: 30,
        theme: 'night',
        shots: [
          {
            start: 0,
            end: 1.5,
            trans: 'cut',
            bg: { set: 'fallback_night', time: 'night', rain: true },
            cam: { mode: 'handheld_tense', amp: 6, freq: 14 },
            atmo: {
              beam: { x0: 360, y0: 620, angle: -0.18, len: 980, spread: 0.34, alpha: 0.34 },
              dust: { x0: 360, y0: 620, angle: -0.18, len: 980, spread: 0.34, count: 40 },
              mist: { y0: 760, y1: 1080, alpha: 0.24 },
              spill: { poly: [[520, 860], [1160, 860], [1320, 1040], [420, 1040]], alpha: 0.22 },
            },
            postfx: { grain: 0.09, vig: 0.9, bloom: 0.14 }, // exceeds ceilings; must be clamped to <= 0.045 / <= 0.52
            els: [
              { type: 'label', x: 960, y: 180, text: 'NGÀY 03 · TẦNG 14', size: 48, weight: 800, color: '#F8FAFC', align: 'center' },
            ],
          },
          {
            start: 1.5,
            end: 3.0,
            trans: 'flash_light',
            transDur: 0.3,
            bg: { set: 'fallback_day', time: 'day' },
            cam: { mode: 'push_stop', from: 1.0, to: 1.08, tx: 20, ty: -10 },
            els: [
              { type: 'label', x: 960, y: 200, text: 'SÂN THƯỢNG SAU BÃO', size: 48, weight: 800, color: '#F8FAFC', align: 'center', bg: 'rgba(7,14,22,0.76)' },
            ],
          },
          {
            start: 3.0,
            end: 4.5,
            trans: 'fade',
            transDur: 0.3,
            bg: { set: 'fallback_storm', time: 'storm', rain: true },
            cam: { mode: 'shake', amp: 10, freq: 20, at: 0.1, dur: 0.6 },
            els: [],
          },
          {
            start: 4.5,
            end: 6.0,
            trans: 'dip',
            dip: 0.4,
            bg: { set: 'fallback_freeze', time: 'freeze' },
            cam: { mode: 'keys', keys: [{ t: 0, x: -20, y: 0, zoom: 1.02 }, { t: 1.5, x: 20, y: -10, zoom: 1.07 }] },
            els: [],
          },
          {
            start: 6.0,
            end: 7.5,
            trans: 'whip',
            transDur: 0.25,
            bg: { set: 'fallback_night', time: 'night' },
            cam: { mode: 'cuts', cuts: [{ t: 0, x: 0, y: 0, zoom: 1 }, { t: 0.7, x: 40, y: -20, zoom: 1.12 }] },
            els: [],
          },
        ],
      };

      const page = await openEngine(browser, scene16x9);
      const bufA = await capturePng(page, 0.5);
      const bufB = await capturePng(page, 0.5);
      assert.ok(bufA.length > 2000, '16:9 PNG buffer should not be empty');
      assert.ok(bufA.equals(bufB), '16:9 window.render(0.5) must be 100% byte-identical across repeated calls');

      // Exercise all transition & camera shots without runtime errors
      for (const t of [1.55, 2.2, 3.1, 4.4, 4.6, 6.1, 6.9]) {
        const b = await capturePng(page, t);
        assert.ok(b.length > 1000, `Frame at t=${t}s should render non-empty PNG`);
      }

      // Verify Day vs Night theme luminance difference & exact tokens + fonts loaded
      const meta = await page.evaluate(async () => {
        const ctxMod = await import('/engine/core/ctx.js');
        const animMod = await import('/engine/core/anim.js');
        const atmoMod = await import('/engine/look/atmosphere.js');
        const fonts = [...document.fonts].filter(f => f.status === 'loaded').map(f => `${f.family}:${f.weight}`);
        const r1 = ctxMod.rng(42);
        const r2 = ctxMod.rng(42);

        // Verify setWorldTime preserves canonical T.name and T.time for storm & freeze
        ctxMod.setWorldTime('storm');
        const stormState = { name: ctxMod.T.name, time: ctxMod.T.time };
        ctxMod.setWorldTime('freeze');
        const freezeState = { name: ctxMod.T.name, time: ctxMod.T.time };
        ctxMod.setWorldTime('dusk');
        const duskState = { name: ctxMod.T.name, time: ctxMod.T.time };
        ctxMod.setWorldTime('night');

        // Verify drawMist wisps visibly render in the mist band (horizontal variance + motion across t)
        const sampleMistRow = tVal => {
          ctxMod.c.save();
          ctxMod.c.setTransform(1, 0, 0, 1, 0, 0);
          ctxMod.c.fillStyle = '#000000';
          ctxMod.c.fillRect(0, 0, ctxMod.W, ctxMod.H);
          atmoMod.drawMist(700, 1080, '#FFFFFF', 0.4, tVal);
          const data = ctxMod.c.getImageData(0, 880, ctxMod.W, 1).data;
          ctxMod.c.restore();
          const row = [];
          for (let x = 0; x < ctxMod.W; x += 16) row.push(data[x * 4]);
          return row;
        };
        const mistRow0 = sampleMistRow(0.0);
        const mistRow5 = sampleMistRow(5.0);
        const mistHorizSpread = Math.max(...mistRow0) - Math.min(...mistRow0);
        const mistTimeDelta = mistRow0.reduce((acc, v, idx) => acc + Math.abs(v - mistRow5[idx]), 0);

        return {
          themes: Object.keys(ctxMod.SURVIVAL_THEMES),
          night: ctxMod.SURVIVAL_THEMES.night,
          day: ctxMod.SURVIVAL_THEMES.day,
          stormState,
          freezeState,
          duskState,
          mistHorizSpread,
          mistTimeDelta,
          rngMatch: r1() === r2() && r1() === r2(),
          stepVal: animMod.stepTime(0.54, 12),
          interpScalar: animMod.interpVal(42, 0.5),
          interpPair: animMod.interpVal([10, 50], 0.5, animMod.EASE.linear),
          shakeSame: JSON.stringify(animMod.shakeOffset(0.5, 8, 18)) === JSON.stringify(animMod.shakeOffset(0.5, 8, 18)),
          hasAtmoFns: [
            'drawFlashlightBeam',
            'drawDustCone',
            'drawRain',
            'drawFloorSpill',
            'drawMist',
            'applyAtmospherePostFX',
          ].every(k => typeof atmoMod[k] === 'function'),
          fonts,
        };
      });

      assert.deepStrictEqual(meta.themes.sort(), ['day', 'freeze', 'night', 'storm']);
      assert.strictEqual(meta.stormState.name, 'storm', 'setWorldTime(storm) must set T.name === storm');
      assert.strictEqual(meta.stormState.time, 'night', 'setWorldTime(storm) must preserve T.time === night');
      assert.strictEqual(meta.freezeState.name, 'freeze', 'setWorldTime(freeze) must set T.name === freeze');
      assert.strictEqual(meta.freezeState.time, 'dusk', 'setWorldTime(freeze) must preserve T.time === dusk');
      assert.strictEqual(meta.duskState.name, 'dusk', 'setWorldTime(dusk) must set T.name === dusk');
      assert.strictEqual(meta.duskState.time, 'dusk', 'setWorldTime(dusk) must preserve T.time === dusk');
      assert.ok(meta.mistHorizSpread >= 8, `drawMist wisps must produce visible horizontal luminance variation, got spread=${meta.mistHorizSpread}`);
      assert.ok(meta.mistTimeDelta >= 40, `drawMist wisps must visibly drift with t, got delta=${meta.mistTimeDelta}`);
      assert.strictEqual(meta.night.bg0, '#060C12');
      assert.strictEqual(meta.night.bg2, '#223B4D');
      assert.strictEqual(meta.night.rim, '#7DD3FC');
      assert.strictEqual(meta.night.beam, '#FFE88A');
      assert.strictEqual(meta.night.exit, '#2DD4BF');
      assert.strictEqual(meta.night.warn, '#EF4444');
      assert.strictEqual(meta.day.bg0, '#234B6E');
      assert.strictEqual(meta.day.bg1, '#4B869E');
      assert.strictEqual(meta.day.bg2, '#F7D294');
      assert.strictEqual(meta.day.rim, '#FFE099');
      assert.strictEqual(meta.night.parka, '#E5A319');
      assert.strictEqual(meta.night.parkaHi, '#FFD562');
      assert.strictEqual(meta.night.pack, '#2D4034');
      assert.strictEqual(meta.night.roll, '#C8502C');
      assert.strictEqual(meta.rngMatch, true, 'rng(seed) must be deterministic');
      assert.ok(Math.abs(meta.stepVal - 0.5) < 1e-6, `stepTime(0.54, 12) should quantize to 0.5, got ${meta.stepVal}`);
      assert.strictEqual(meta.interpScalar, 42);
      assert.strictEqual(meta.interpPair, 30);
      assert.strictEqual(meta.shakeSame, true, 'shakeOffset must be deterministic');
      assert.strictEqual(meta.hasAtmoFns, true, 'all atmosphere drawing exports must exist');
      assert.ok(meta.fonts.some(f => f.startsWith('InterVN')), `InterVN font must be loaded, got: ${meta.fonts.join(', ')}`);
      assert.ok(meta.fonts.some(f => f.startsWith('AntonVN')), `AntonVN font must be loaded, got: ${meta.fonts.join(', ')}`);

      page.checkError();
      await page.close();
      console.log('PASS 1/4: 16:9 render, determinism, camera modes, transitions, tokens & fonts');
    }

    // 2. 9:16 portrait scene: determinism + Shorts safe-zone linter
    {
      const scene9x16 = {
        width: 1080,
        height: 1920,
        fps: 30,
        theme: 'night',
        shots: [
          {
            start: 0,
            end: 2.0,
            bg: { set: 'fallback_night', time: 'night', rain: true },
            cam: { mode: 'handheld_tense', amp: 5, freq: 12 },
            atmo: {
              beam: { x0: 260, y0: 960, angle: -0.25, len: 760, spread: 0.36, alpha: 0.32 },
              dust: { x0: 260, y0: 960, angle: -0.25, len: 760, spread: 0.36, count: 32 },
            },
            els: [
              // Safe text inside Shorts safe zone
              { type: 'label', x: 360, y: 760, text: 'AN TOÀN', size: 44, weight: 800, color: '#F8FAFC', align: 'center', bg: 'rgba(7,14,22,0.78)' },
              // Intentional right-column violation (x: 980, y: 1200) -> x1 > 0.86*1080 (928.8) && y1 > 0.45*1920 (864)
              { type: 'label', x: 980, y: 1200, text: 'CHẠM PHẢI', size: 36, weight: 800, color: '#F8FAFC', align: 'center', bg: 'rgba(7,14,22,0.78)' },
              // Intentional bottom-zone violation (x: 540, y: 1750) -> y1 > 0.815*1920 (1564.8)
              { type: 'label', x: 540, y: 1750, text: 'CHẠM ĐÁY', size: 40, weight: 800, color: '#F8FAFC', align: 'center', bg: 'rgba(7,14,22,0.78)' },
              // Intentional top-zone violation -> y0 < 0.095*1920 (182.4)
              { type: 'label', x: 420, y: 90, text: 'CHẠM TRÊN', size: 36, weight: 800, color: '#F8FAFC', align: 'center', bg: 'rgba(7,14,22,0.78)' },
            ],
          },
        ],
      };

      const page = await openEngine(browser, scene9x16);
      const buf1 = await capturePng(page, 0.5);
      const buf2 = await capturePng(page, 0.5);
      assert.ok(buf1.length > 2000, '9:16 PNG buffer should not be empty');
      assert.ok(buf1.equals(buf2), '9:16 window.render(0.5) must be 100% byte-identical across repeated calls');

      const findings = await page.evaluate(() => window.lint(0.5));
      const rightHit = findings.find(f => f.kind === 'safezone' && f.text === 'CHẠM PHẢI' && f.zone === 'phải');
      const bottomHit = findings.find(f => f.kind === 'safezone' && f.text === 'CHẠM ĐÁY' && f.zone === 'dưới');
      const topHit = findings.find(f => f.kind === 'safezone' && f.text === 'CHẠM TRÊN' && f.zone === 'trên');
      const safeFalsePositive = findings.find(f => f.kind === 'safezone' && f.text === 'AN TOÀN');

      assert.ok(rightHit, `Expected safezone(phải) finding for (980,1200), got: ${JSON.stringify(findings)}`);
      assert.ok(bottomHit, `Expected safezone(dưới) finding for (540,1750), got: ${JSON.stringify(findings)}`);
      assert.ok(topHit, `Expected safezone(trên) finding for (420,90), got: ${JSON.stringify(findings)}`);
      assert.strictEqual(safeFalsePositive, undefined, `Safe center text must not trigger safezone: ${JSON.stringify(safeFalsePositive)}`);

      page.checkError();
      await page.close();
      console.log('PASS 2/4: 9:16 determinism & Shorts safe-zone linter (trên, dưới, phải)');
    }

    // 3. Linter detection for overflow, low contrast (< 2.0), and overlap
    {
      const sceneLint = {
        width: 1920,
        height: 1080,
        fps: 30,
        theme: 'night',
        shots: [
          {
            start: 0,
            end: 1.0,
            bg: { time: 'night' },
            cam: 'still',
            els: [
              // Overflow right edge
              { type: 'label', x: 1890, y: 200, text: 'TRÀN KHUNG HÌNH', size: 48, weight: 800, color: '#F8FAFC', align: 'left' },
              // Low contrast: dark navy text on dark night background
              { type: 'label', x: 400, y: 240, text: 'TƯƠNG PHẢN THẤP', size: 42, weight: 800, color: '#0E1722', align: 'center' },
              // Overlapping pair
              { type: 'label', x: 960, y: 600, text: 'CHỮ MỘT', size: 48, weight: 800, color: '#F8FAFC', align: 'center' },
              { type: 'label', x: 970, y: 605, text: 'CHỮ HAI', size: 48, weight: 800, color: '#F4B41A', align: 'center' },
            ],
          },
        ],
      };

      const page = await openEngine(browser, sceneLint);
      const findings = await page.evaluate(() => window.lint(0.5));
      assert.ok(findings.some(f => f.kind === 'overflow' && f.text === 'TRÀN KHUNG HÌNH'), `Expected overflow finding, got: ${JSON.stringify(findings)}`);
      assert.ok(findings.some(f => f.kind === 'contrast' && f.text === 'TƯƠNG PHẢN THẤP' && f.ratio < 2.0), `Expected contrast finding, got: ${JSON.stringify(findings)}`);
      assert.ok(findings.some(f => f.kind === 'overlap' && (f.text === 'CHỮ MỘT' || f.other === 'CHỮ MỘT')), `Expected overlap finding, got: ${JSON.stringify(findings)}`);

      page.checkError();
      await page.close();
      console.log('PASS 3/4: linter catches overflow, low contrast (<2.0), and text overlap');
    }

    // 4. S.props dynamic import before READY, BG_SET + E.* camera-space vs O.* screen-space, and lintScene/checkScene integration
    {
      const propsCode = `
        window.__PROPS_IMPORTED = true;
        const { E, BG_SET, c, W, H } = window.ENGINE;
        BG_SET.custom_test_set = () => {
          window.__BG_CALLED = true;
          c.fillStyle = '#122230';
          c.fillRect(0, 0, W, H);
        };
        E.world_box = (e) => {
          const m = c.getTransform();
          window.__E_TRANSFORM_A = m.a;
          window.__E_TRANSFORM_E = m.e;
          c.fillStyle = '#E5A319';
          c.fillRect(e.x, e.y, 120, 120);
        };
      `;
      const propsDataUrl = 'data:text/javascript;base64,' + Buffer.from(propsCode, 'utf8').toString('base64');
      const sceneProps = {
        width: 1080,
        height: 1920,
        fps: 30,
        props: propsDataUrl,
        shots: [
          {
            start: 0,
            end: 2.0,
            bg: { set: 'custom_test_set', time: 'night' },
            cam: { mode: 'push_stop', from: 1.0, to: 1.2, tx: 60, ty: 0, stopAt: 0.5 },
            els: [
              { type: 'world_box', x: 480, y: 800 },
              { type: 'label', x: 980, y: 1200, text: 'CỘT PHẢI', size: 36, weight: 800, color: '#F8FAFC', align: 'center', bg: 'rgba(7,14,22,0.78)' },
            ],
          },
        ],
      };

      const page = await openEngine(browser, sceneProps);
      await page.evaluate(() => window.render(1.0));
      const state = await page.evaluate(() => ({
        propsImported: window.__PROPS_IMPORTED,
        bgCalled: window.__BG_CALLED,
        eScale: window.__E_TRANSFORM_A,
      }));
      assert.strictEqual(state.propsImported, true, 'S.props module must be dynamically imported before window.READY resolves');
      assert.strictEqual(state.bgCalled, true, 'Registered BG_SET must be invoked by render.js');
      assert.ok(state.eScale > 1.15, `E.* element must receive camera zoom transform (~1.2), got ${state.eScale}`);

      const sceneMsgs = await lintScene(page, sceneProps);
      assert.ok(sceneMsgs.some(m => m.includes('chạm vùng che Shorts (phải)')), `lintScene should format safezone(phải), got: ${JSON.stringify(sceneMsgs)}`);

      // Verify checkScene accepts O.label cleanly
      const staticCheck = checkScene({
        width: 1080,
        height: 1920,
        shots: [{ start: 0, end: 2.0, trans: 'cut', els: [{ type: 'label', x: 540, y: 600, text: 'OK' }] }],
      }, '/home/thanh2323/duanmoi/tests/dummy-scene.json');
      assert.deepStrictEqual(staticCheck.errors, [], `checkScene should have 0 errors for O.label: ${JSON.stringify(staticCheck.errors)}`);

      page.checkError();
      await page.close();
      console.log('PASS 4/4: S.props dynamic import, BG_SET/E.* camera transform, lintScene & checkScene integration');
    }

    console.log('ALL ENGINE CORE TESTS PASSED');
  } finally {
    await browser.close();
  }
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
