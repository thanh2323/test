import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { ROOT, launchBrowser, openEngine } from '../scripts/lib/scene.mjs';

async function testTexturesAndRegistry(browser) {
  const texturesPath = path.join(ROOT, 'engine/look/textures.js');
  assert.ok(fs.existsSync(texturesPath), 'engine/look/textures.js must exist');
  const texSrc = fs.readFileSync(texturesPath, 'utf8');
  assert.ok(!texSrc.includes('Math.random('), 'engine/look/textures.js must contain zero Math.random(');

  const scene = {
    width: 1080,
    height: 1920,
    fps: 30,
    theme: 'night',
    shots: [
      {
        start: 0,
        end: 1.0,
        bg: { time: 'night' },
        els: [],
      },
    ],
  };

  const page = await openEngine(browser, scene);
  try {
    const res = await page.evaluate(() => {
      const eng = window.ENGINE;
      if (!eng) return { error: 'window.ENGINE is missing' };

      const hasBgLayers =
        typeof eng.BG_LAYERS === 'object' &&
        eng.BG_LAYERS !== null &&
        !Array.isArray(eng.BG_LAYERS);

      const tex = eng.textures;
      const expectedFns = [
        'getConcreteTile',
        'getConcretePattern',
        'getWetFloorTile',
        'getWetFloorPattern',
        'getRainGlassOverlay',
        'getOrganicFogTile',
        'fillTexturedRect',
        'clearTextureCache',
      ];
      const missingFns = expectedFns.filter(fn => !tex || typeof tex[fn] !== 'function');
      if (!hasBgLayers || missingFns.length > 0) {
        return { hasBgLayers, missingFns };
      }

      const measureTile = canvas => {
        const g = canvas.getContext('2d');
        const { width, height } = canvas;
        const data = g.getImageData(0, 0, width, height).data;
        const n = width * height;
        let sumL = 0;
        let sumA = 0;
        for (let i = 0; i < data.length; i += 4) {
          const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          sumL += l;
          sumA += data[i + 3];
        }
        const meanL = sumL / n;
        const meanA = sumA / n;
        let varL = 0;
        let varA = 0;
        for (let i = 0; i < data.length; i += 4) {
          const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          varL += (l - meanL) * (l - meanL);
          varA += (data[i + 3] - meanA) * (data[i + 3] - meanA);
        }
        return {
          width,
          height,
          lumVariance: varL / n,
          alphaVariance: varA / n,
          totalVariance: (varL + varA) / n,
          url: canvas.toDataURL('image/png'),
        };
      };

      const cNight1 = tex.getConcreteTile('night');
      const cNight2 = tex.getConcreteTile('night');
      const cDay = tex.getConcreteTile('day');
      const cDusk = tex.getConcreteTile('dusk');
      const cB2 = tex.getConcreteTile('b2');

      const concreteStats = measureTile(cNight1);
      const dayStats = measureTile(cDay);

      const wetNight = tex.getWetFloorTile('night');
      const wetStats1 = measureTile(wetNight);

      const rainStorm = tex.getRainGlassOverlay('storm');
      const rainStats1 = measureTile(rainStorm);

      const fogTile = tex.getOrganicFogTile('fog');
      const fogStats1 = measureTile(fogTile);

      const patConcrete1 = tex.getConcretePattern('night');
      const patConcrete2 = tex.getConcretePattern('night');
      const patWet1 = tex.getWetFloorPattern('night');
      const patWet2 = tex.getWetFloorPattern('night');

      // Verify fillTexturedRect draws cleanly and restores context state
      const { c } = eng;
      c.save();
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = '#182430';
      c.fillRect(0, 0, 256, 256);
      const beforeImg = c.getImageData(0, 0, 256, 256).data.slice();
      c.globalAlpha = 0.77;
      c.globalCompositeOperation = 'multiply';
      tex.fillTexturedRect(0, 0, 256, 256, patConcrete1, 0.25, 'overlay');
      const restoredAlpha = c.globalAlpha;
      const restoredComp = c.globalCompositeOperation;
      const afterImg = c.getImageData(0, 0, 256, 256).data;
      let fillDiffSum = 0;
      for (let i = 0; i < afterImg.length; i += 4) {
        fillDiffSum += Math.abs(afterImg[i] - beforeImg[i]);
      }
      c.restore();

      // Clear cache and verify 100% deterministic regeneration
      tex.clearTextureCache();
      const cNightAfter = tex.getConcreteTile('night');
      const wetAfter = tex.getWetFloorTile('night');
      const rainAfter = tex.getRainGlassOverlay('storm');
      const fogAfter = tex.getOrganicFogTile('fog');

      return {
        hasBgLayers,
        missingFns,
        concreteCacheHit: cNight1 === cNight2,
        concreteDayDistinct: cNight1 !== cDay && concreteStats.url !== dayStats.url,
        concreteDuskDistinct: cNight1 !== cDusk,
        concreteB2Distinct: cNight1 !== cB2,
        concreteStats: {
          width: concreteStats.width,
          height: concreteStats.height,
          lumVariance: concreteStats.lumVariance,
        },
        wetStats: {
          width: wetStats1.width,
          height: wetStats1.height,
          totalVariance: wetStats1.totalVariance,
        },
        rainStats: {
          width: rainStats1.width,
          height: rainStats1.height,
          totalVariance: rainStats1.totalVariance,
        },
        fogStats: {
          width: fogStats1.width,
          height: fogStats1.height,
          totalVariance: fogStats1.totalVariance,
        },
        concretePatternValid: patConcrete1 instanceof CanvasPattern && patConcrete1 === patConcrete2,
        wetPatternValid: patWet1 instanceof CanvasPattern && patWet1 === patWet2,
        restoredAlpha,
        restoredComp,
        fillDiffSum,
        concreteClearedNewObj: cNightAfter !== cNight1,
        concreteDeterministic: cNightAfter.toDataURL('image/png') === concreteStats.url,
        wetDeterministic: wetAfter.toDataURL('image/png') === wetStats1.url,
        rainDeterministic: rainAfter.toDataURL('image/png') === rainStats1.url,
        fogDeterministic: fogAfter.toDataURL('image/png') === fogStats1.url,
      };
    });

    assert.strictEqual(res.error, undefined, res.error || '');
    assert.strictEqual(res.hasBgLayers, true, 'window.ENGINE.BG_LAYERS must be a plain object');
    assert.deepStrictEqual(res.missingFns, [], `Missing texture exports: ${JSON.stringify(res.missingFns)}`);
    assert.strictEqual(res.concreteCacheHit, true, 'getConcreteTile("night") must be memoized');
    assert.strictEqual(res.concreteDayDistinct, true, 'getConcreteTile("night") must differ from "day"');
    assert.strictEqual(res.concreteDuskDistinct, true, 'getConcreteTile("night") must differ from "dusk"');
    assert.strictEqual(res.concreteB2Distinct, true, 'getConcreteTile("night") must differ from "b2"');

    assert.strictEqual(res.concreteStats.width, 256);
    assert.strictEqual(res.concreteStats.height, 256);
    assert.ok(
      res.concreteStats.lumVariance >= 10,
      `Concrete tile luminance variance must be >= 10, got ${res.concreteStats.lumVariance}`
    );

    assert.strictEqual(res.wetStats.width, 256);
    assert.strictEqual(res.wetStats.height, 256);
    assert.ok(res.wetStats.totalVariance > 0, `Wet floor tile must have non-zero pixel variance, got ${res.wetStats.totalVariance}`);

    assert.strictEqual(res.rainStats.width, 256);
    assert.strictEqual(res.rainStats.height, 256);
    assert.ok(res.rainStats.totalVariance > 0, `Rain glass overlay must have non-zero pixel variance, got ${res.rainStats.totalVariance}`);

    assert.strictEqual(res.fogStats.width, 256);
    assert.strictEqual(res.fogStats.height, 256);
    assert.ok(res.fogStats.totalVariance > 0, `Organic fog tile must have non-zero pixel variance, got ${res.fogStats.totalVariance}`);

    assert.strictEqual(res.concretePatternValid, true, 'getConcretePattern must return cached CanvasPattern');
    assert.strictEqual(res.wetPatternValid, true, 'getWetFloorPattern must return cached CanvasPattern');
    assert.ok(Math.abs(res.restoredAlpha - 0.77) < 1e-6, 'fillTexturedRect must restore globalAlpha');
    assert.strictEqual(res.restoredComp, 'multiply', 'fillTexturedRect must restore globalCompositeOperation');
    assert.ok(res.fillDiffSum > 0, 'fillTexturedRect must visibly modify canvas pixels');

    assert.strictEqual(res.concreteClearedNewObj, true, 'clearTextureCache() must clear memoized canvases');
    assert.strictEqual(res.concreteDeterministic, true, 'getConcreteTile must regenerate byte-identical PNG after clearTextureCache()');
    assert.strictEqual(res.wetDeterministic, true, 'getWetFloorTile must regenerate byte-identical PNG after clearTextureCache()');
    assert.strictEqual(res.rainDeterministic, true, 'getRainGlassOverlay must regenerate byte-identical PNG after clearTextureCache()');
    assert.strictEqual(res.fogDeterministic, true, 'getOrganicFogTile must regenerate byte-identical PNG after clearTextureCache()');

    page.checkError();
    console.log('PASS 1/4: Procedural Texture Cache & BG_LAYERS Registry');
  } finally {
    await page.close();
  }
}

async function testCinematicAtmosphere(browser) {
  const atmoPath = path.join(ROOT, 'engine/look/atmosphere.js');
  assert.ok(fs.existsSync(atmoPath), 'engine/look/atmosphere.js must exist');
  const atmoSrc = fs.readFileSync(atmoPath, 'utf8');
  assert.ok(!atmoSrc.includes('Math.random('), 'engine/look/atmosphere.js must contain zero Math.random(');

  const scene = {
    width: 1080,
    height: 1920,
    fps: 30,
    theme: 'night',
    shots: [
      {
        start: 0,
        end: 1.0,
        bg: { time: 'night' },
        els: [],
      },
    ],
  };

  const page = await openEngine(browser, scene);
  try {
    const res = await page.evaluate(() => {
      const eng = window.ENGINE;
      if (!eng || !eng.atmo) return { error: 'window.ENGINE.atmo is missing' };
      const atmo = eng.atmo;
      const { c, W, H, setWorldTime } = eng;

      const newExports = [
        'drawGodRays',
        'drawLightningFlash',
        'drawHalation',
        'drawAmbientOcclusion',
        'drawEmbers',
      ];
      const missingExports = newExports.filter(k => typeof atmo[k] !== 'function');
      if (missingExports.length > 0) {
        return { missingExports };
      }

      const meanLum = (rx, ry, rw, rh) => {
        const d = c.getImageData(rx, ry, rw, rh).data;
        let sum = 0;
        const n = rw * rh;
        for (let i = 0; i < d.length; i += 4) {
          sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
        }
        return sum / n;
      };

      const resetFill = hex => {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
        c.filter = 'none';
        c.fillStyle = hex;
        c.fillRect(0, 0, W, H);
      };

      setWorldTime('night');

      // 1. drawGodRays delta on dark canvas
      resetFill('#060C12');
      const baseDark = meanLum(0, 0, W, H);
      atmo.drawGodRays({ x0: 220, y0: -60, angle: 0.65, spread: 0.6, len: 1800, count: 6, alpha: 0.22, t: 0.4 });
      const godRaysDelta = meanLum(0, 0, W, H) - baseDark;

      // 2. drawHalation delta on dark canvas
      resetFill('#060C12');
      const halBase = meanLum(340, 760, 400, 400);
      atmo.drawHalation(540, 960, 95, '#2DD4BF', 0.42);
      const halationDelta = meanLum(340, 760, 400, 400) - halBase;

      // 3. drawAmbientOcclusion drop on mid-gray canvas
      resetFill('#808080');
      const aoBase = meanLum(0, 0, W, 240);
      atmo.drawAmbientOcclusion(0, 0, W, 240, 'top', 0.48, '#04090F');
      const aoDrop = aoBase - meanLum(0, 0, W, 240);

      // 4. drawEmbers delta on dark canvas
      resetFill('#060C12');
      const embBase = meanLum(280, 700, 520, 520);
      atmo.drawEmbers(280, 700, 520, 520, 0.75, { count: 48, alpha: 0.9 });
      const embersDelta = meanLum(280, 700, 520, 520) - embBase;

      // 5. drawFlashlightBeam splash: true vs false at x0 + len * 0.95
      resetFill('#060C12');
      atmo.drawFlashlightBeam(120, 960, 0, 700, 0.34, 0, 0.36, '#FFE88A', { splash: false, lensStreak: true });
      const beamNoSplashLum = meanLum(120 + Math.round(700 * 0.95) - 12, 960 - 12, 24, 24);

      resetFill('#060C12');
      atmo.drawFlashlightBeam(120, 960, 0, 700, 0.34, 0, 0.36, '#FFE88A', { splash: true, lensStreak: true });
      const beamSplashLum = meanLum(120 + Math.round(700 * 0.95) - 12, 960 - 12, 24, 24);

      // 6. drawRain splashes near y = 920
      resetFill('#060C12');
      atmo.drawRain(0, 0, W, H, 0.35, 60, -0.22, { seed: 'rain-splash-test' });
      const rainNoSplashBand = meanLum(0, 900, W, 40);

      resetFill('#060C12');
      atmo.drawRain(0, 0, W, H, 0.35, 60, -0.22, {
        seed: 'rain-splash-test',
        splashes: { y: 920, count: 24, color: '#BAE6FD', alpha: 0.75 },
      });
      const rainSplashBand = meanLum(0, 900, W, 40);

      // 7. drawLightningFlash determinism & flash window
      resetFill('#060C12');
      const darkBeforeFlash = meanLum(0, 0, W, H);
      const flashOn1 = atmo.drawLightningFlash(0.52, { period: 4, phase: 0.5 });
      const flashLitLum = meanLum(0, 0, W, H);
      resetFill('#060C12');
      const flashOn2 = atmo.drawLightningFlash(0.52, { period: 4, phase: 0.5 });
      const flashOff = atmo.drawLightningFlash(2.5, { period: 4, phase: 0.5 });

      // 8. applyAtmospherePostFX ceilings, state cleanup, and center luminance retention
      resetFill('#808080');
      const centerBefore = meanLum(W / 2 - 60, H / 2 - 60, 120, 120);
      atmo.applyAtmospherePostFX({ t: 0.5, grain: 0.5, vig: 0.99 });
      const centerAfter = meanLum(W / 2 - 60, H / 2 - 60, 120, 120);
      const postComposite = c.globalCompositeOperation;
      const postFilter = c.filter;

      return {
        missingExports,
        godRaysDelta,
        halationDelta,
        aoDrop,
        embersDelta,
        beamNoSplashLum,
        beamSplashLum,
        rainNoSplashBand,
        rainSplashBand,
        flashOn1,
        flashOn2,
        flashOff,
        flashDelta: flashLitLum - darkBeforeFlash,
        centerRetention: centerAfter / centerBefore,
        postComposite,
        postFilter,
      };
    });

    assert.strictEqual(res.error, undefined, res.error || '');
    assert.deepStrictEqual(res.missingExports, [], `Missing atmosphere exports: ${JSON.stringify(res.missingExports)}`);

    assert.ok(res.godRaysDelta > 1.5, `drawGodRays mean delta must be > 1.5, got ${res.godRaysDelta}`);
    assert.ok(res.halationDelta > 1.5, `drawHalation mean delta must be > 1.5, got ${res.halationDelta}`);
    assert.ok(res.aoDrop > 1.5, `drawAmbientOcclusion mean drop must be > 1.5, got ${res.aoDrop}`);
    assert.ok(res.embersDelta > 1.5, `drawEmbers mean delta must be > 1.5, got ${res.embersDelta}`);

    assert.ok(
      res.beamSplashLum > res.beamNoSplashLum + 2.0,
      `drawFlashlightBeam({ splash: true }) must illuminate endpoint brighter (${res.beamSplashLum} vs ${res.beamNoSplashLum})`
    );
    assert.ok(
      res.rainSplashBand > res.rainNoSplashBand + 0.1,
      `drawRain({ splashes: { y: 920 } }) must draw visible splashes near y=920 (${res.rainSplashBand} vs ${res.rainNoSplashBand})`
    );

    assert.ok(res.flashOn1 > 0.2, `drawLightningFlash(0.52) must return > 0.2, got ${res.flashOn1}`);
    assert.strictEqual(res.flashOn1, res.flashOn2, 'drawLightningFlash must be deterministic');
    assert.strictEqual(res.flashOff, 0, `drawLightningFlash(2.5) must return 0 outside flash window, got ${res.flashOff}`);
    assert.ok(res.flashDelta > 1.5, `drawLightningFlash must visibly brighten canvas during flash, got ${res.flashDelta}`);

    assert.strictEqual(res.postComposite, 'source-over', 'applyAtmospherePostFX must leave globalCompositeOperation === source-over');
    assert.strictEqual(res.postFilter, 'none', 'applyAtmospherePostFX must leave filter === none');
    assert.ok(
      res.centerRetention >= 0.75,
      `applyAtmospherePostFX must retain >= 75% center luminance even when passed vig=0.99/grain=0.5, got ${(res.centerRetention * 100).toFixed(1)}%`
    );

    page.checkError();
    console.log('PASS 2/4: Cinematic Atmosphere, Lighting, Weather & Film Split-Toning');
  } finally {
    await page.close();
  }
}

async function testParallaxAndDOF(browser) {
  const renderPath = path.join(ROOT, 'engine/core/render.js');
  assert.ok(fs.existsSync(renderPath), 'engine/core/render.js must exist');
  const renderSrc = fs.readFileSync(renderPath, 'utf8');
  assert.ok(!renderSrc.includes('Math.random('), 'engine/core/render.js must contain zero Math.random(');

  // 3A. 3-plane parallax shifts (far=0.48, mid=1.0, fg=1.32) + fg:false override
  {
    const scene = {
      width: 1080,
      height: 1920,
      fps: 30,
      theme: 'night',
      shots: [
        {
          start: 0,
          end: 2.0,
          bg: { set: '__test_parallax', time: 'night' },
          cam: { mode: 'still', x: 0, y: 0 },
          postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
          els: [],
        },
        {
          start: 2.0,
          end: 4.0,
          bg: { set: '__test_parallax', time: 'night' },
          cam: { mode: 'still', x: 100, y: 0 },
          postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
          els: [],
        },
        {
          start: 4.0,
          end: 6.0,
          bg: { set: '__test_parallax', time: 'night', fg: false },
          cam: { mode: 'still', x: 0, y: 0 },
          postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
          els: [],
        },
      ],
    };

    const page = await openEngine(browser, scene);
    try {
      const res = await page.evaluate(() => {
        const eng = window.ENGINE;
        const { c, W, H, BG_LAYERS } = eng;
        BG_LAYERS.__test_parallax = {
          far: () => {
            c.fillStyle = '#000000';
            c.fillRect(-400, -400, W + 800, H + 800);
            c.fillStyle = '#FF0000';
            c.fillRect(400, 700, 30, 400);
          },
          mid: () => {
            c.fillStyle = '#00FF00';
            c.fillRect(600, 700, 30, 400);
          },
          fg: () => {
            c.fillStyle = '#0000FF';
            c.fillRect(800, 700, 30, 400);
          },
        };

        const measureCentroids = () => {
          const data = c.getImageData(0, 880, W, 1).data;
          let rSum = 0, rCount = 0;
          let gSum = 0, gCount = 0;
          let bSum = 0, bCount = 0;
          for (let x = 0; x < W; x++) {
            const idx = x * 4;
            const r = data[idx], g = data[idx + 1], b = data[idx + 2];
            if (r > 200 && g < 50 && b < 50) { rSum += x; rCount++; }
            if (g > 200 && r < 50 && b < 50) { gSum += x; gCount++; }
            if (b > 200 && r < 50 && g < 50) { bSum += x; bCount++; }
          }
          return {
            farX: rCount ? rSum / rCount : null,
            midX: gCount ? gSum / gCount : null,
            fgX: bCount ? bSum / bCount : null,
            rCount,
            gCount,
            bCount,
          };
        };

        try {
          window.render(0.5);
          const at0 = measureCentroids();
          window.render(2.5);
          const at100 = measureCentroids();
          window.render(4.5);
          const noFg = measureCentroids();
          return {
            at0,
            at100,
            noFg,
            filterAfter: c.filter,
            compAfter: c.globalCompositeOperation,
          };
        } finally {
          delete BG_LAYERS.__test_parallax;
        }
      });

      assert.notStrictEqual(res.at0.farX, null, 'far red bar must render at cam.x=0');
      assert.notStrictEqual(res.at0.midX, null, 'mid green bar must render at cam.x=0');
      assert.notStrictEqual(res.at0.fgX, null, 'fg blue bar must render at cam.x=0');
      assert.notStrictEqual(res.at100.farX, null, 'far red bar must render at cam.x=100');
      assert.notStrictEqual(res.at100.midX, null, 'mid green bar must render at cam.x=100');
      assert.notStrictEqual(res.at100.fgX, null, 'fg blue bar must render at cam.x=100');

      const farShift = res.at0.farX - res.at100.farX;
      const midShift = res.at0.midX - res.at100.midX;
      const fgShift = res.at0.fgX - res.at100.fgX;

      assert.ok(Math.abs(farShift - 48) <= 8, `far parallax shift must be ~48px (±8), got ${farShift}`);
      assert.ok(Math.abs(midShift - 100) <= 8, `mid parallax shift must be ~100px (±8), got ${midShift}`);
      assert.ok(Math.abs(fgShift - 132) <= 8, `fg parallax shift must be ~132px (±8), got ${fgShift}`);
      assert.strictEqual(res.noFg.bCount, 0, `bg.fg: false must disable fg layer, found ${res.noFg.bCount} blue pixels`);
      assert.ok(res.noFg.rCount > 0 && res.noFg.gCount > 0, 'far and mid must still render when bg.fg is false');
      assert.strictEqual(res.filterAfter, 'none', 'c.filter must be none after render');
      assert.strictEqual(res.compAfter, 'source-over', 'c.globalCompositeOperation must be source-over after render');

      page.checkError();
    } finally {
      await page.close();
    }
  }

  // 3B. Auto-DOF vs dof:false, fallback closeup_face across fade transition, and new atmo wiring
  {
    const scene = {
      width: 1080,
      height: 1920,
      fps: 30,
      theme: 'night',
      shots: [
        {
          start: 0,
          end: 1.0,
          bg: { time: 'night' },
          postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
          els: [],
        },
        {
          start: 1.0,
          end: 2.0,
          trans: 'fade',
          transDur: 0.4,
          bg: { time: 'storm' }, // NO bg.set -> fallback backdrop with closeup_face across fade
          els: [
            { type: 'hero_aovang', x: 540, y: 1200, pose: 'closeup_face', expr: 'tense' },
          ],
        },
        {
          start: 2.0,
          end: 3.0,
          bg: { set: '__test_dof_stripes', time: 'night' },
          postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
          els: [
            { type: 'hero_aovang', x: 540, y: 1200, pose: 'closeup_face', expr: 'focused' },
          ],
        },
        {
          start: 3.0,
          end: 4.0,
          bg: { set: '__test_dof_stripes', time: 'night' },
          dof: false,
          postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
          els: [
            { type: 'hero_aovang', x: 540, y: 1200, pose: 'closeup_face', expr: 'focused' },
          ],
        },
        {
          start: 4.0,
          end: 5.0,
          bg: { time: 'night' },
          atmo: {
            godRays: { x0: 220, y0: -40, angle: 0.55, len: 1600, alpha: 0.25 },
            lightning: { period: 4, phase: 0.5, intensity: 0.45 },
            embers: { x: 200, y: 600, w: 680, h: 900, count: 36, alpha: 0.85 },
          },
          postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
          els: [],
        },
      ],
    };

    const page = await openEngine(browser, scene);
    try {
      const res = await page.evaluate(() => {
        const eng = window.ENGINE;
        const { c, cv, W, H, BG_LAYERS } = eng;

        BG_LAYERS.__test_dof_stripes = {
          mid: () => {
            for (let x = 0; x < W; x += 4) {
              c.fillStyle = ((x / 4) % 2 === 0) ? '#FFFFFF' : '#000000';
              c.fillRect(x, 0, 4, H);
            }
          },
        };

        const edgeContrast = (rx, ry, rw, rh) => {
          const d = c.getImageData(rx, ry, rw, rh).data;
          let sum = 0;
          let count = 0;
          for (let y = 0; y < rh; y++) {
            for (let x = 0; x < rw - 1; x++) {
              const i0 = (y * rw + x) * 4;
              const i1 = i0 + 4;
              const l0 = 0.2126 * d[i0] + 0.7152 * d[i0 + 1] + 0.0722 * d[i0 + 2];
              const l1 = 0.2126 * d[i1] + 0.7152 * d[i1 + 1] + 0.0722 * d[i1 + 2];
              sum += Math.abs(l1 - l0);
              count++;
            }
          }
          return sum / count;
        };

        try {
          // Auto-DOF vs dof:false
          window.render(2.5);
          const autoFilter = c.filter;
          const autoComp = c.globalCompositeOperation;
          const autoBgEdge = edgeContrast(60, 120, 160, 160);
          const autoHeroEdge = edgeContrast(470, 1340, 140, 140);

          window.render(3.5);
          const noDofBgEdge = edgeContrast(60, 120, 160, 160);
          const noDofHeroEdge = edgeContrast(470, 1340, 140, 140);

          // Fallback closeup across fade transition determinism
          window.render(1.15);
          const fadeFilter = c.filter;
          const fadeComp = c.globalCompositeOperation;
          const fadePngA = cv.toDataURL('image/png');
          window.render(1.15);
          const fadePngB = cv.toDataURL('image/png');

          // New atmo wiring in drawShotAtmosphere (at lightning flash window t = 4.52 -> tl = 0.52)
          window.render(4.52);
          const atmoFilter = c.filter;
          const atmoComp = c.globalCompositeOperation;
          const atmoPng = cv.toDataURL('image/png');

          return {
            autoBgEdge,
            noDofBgEdge,
            autoHeroEdge,
            noDofHeroEdge,
            autoFilter,
            autoComp,
            fadeFilter,
            fadeComp,
            fadePngLen: fadePngA.length,
            fadeDeterministic: fadePngA === fadePngB,
            atmoFilter,
            atmoComp,
            atmoPngLen: atmoPng.length,
          };
        } finally {
          delete BG_LAYERS.__test_dof_stripes;
        }
      });

      assert.ok(
        res.noDofBgEdge > 30,
        `Unblurred background stripes must have high edge contrast (>30), got ${res.noDofBgEdge}`
      );
      assert.ok(
        res.autoBgEdge < res.noDofBgEdge * 0.5,
        `Auto-DOF must soften background edge contrast by >50% (${res.autoBgEdge} vs ${res.noDofBgEdge})`
      );
      assert.ok(
        res.autoHeroEdge > 2.0 && Math.abs(res.autoHeroEdge - res.noDofHeroEdge) < 1e-6,
        `Hero torso/ink region must remain sharp during auto-DOF (${res.autoHeroEdge} vs ${res.noDofHeroEdge})`
      );
      assert.strictEqual(res.autoFilter, 'none', 'c.filter must be none after DOF shot');
      assert.strictEqual(res.autoComp, 'source-over', 'c.globalCompositeOperation must be source-over after DOF shot');
      assert.strictEqual(res.fadeFilter, 'none', 'c.filter must be none after fade+DOF shot');
      assert.strictEqual(res.fadeComp, 'source-over', 'c.globalCompositeOperation must be source-over after fade+DOF shot');
      assert.ok(res.fadePngLen > 2000, 'Fallback closeup across fade must produce non-empty frame');
      assert.strictEqual(res.fadeDeterministic, true, 'Fallback closeup across fade must be byte-identical on repeat render');
      assert.strictEqual(res.atmoFilter, 'none', 'c.filter must be none after godRays/lightning/embers shot');
      assert.strictEqual(res.atmoComp, 'source-over', 'c.globalCompositeOperation must be source-over after atmo shot');
      assert.ok(res.atmoPngLen > 2000, 'Shot with godRays/lightning/embers must render cleanly');

      page.checkError();
    } finally {
      await page.close();
    }
  }

  console.log('PASS 3/4: 3-Plane Parallax, Auto/Explicit DOF, Fallback Fade & Atmosphere Wiring');
}

async function testHeroCinematicLightingAndAnchors(browser) {
  const heroPath = path.join(ROOT, 'engine/elements/hero_aovang.js');
  const propsPath = path.join(ROOT, 'engine/elements/survival_props.js');
  assert.ok(fs.existsSync(heroPath), 'engine/elements/hero_aovang.js must exist');
  assert.ok(fs.existsSync(propsPath), 'engine/elements/survival_props.js must exist');
  const heroSrc = fs.readFileSync(heroPath, 'utf8');
  const propsSrc = fs.readFileSync(propsPath, 'utf8');
  assert.ok(!heroSrc.includes('Math.random('), 'engine/elements/hero_aovang.js must contain zero Math.random(');
  assert.ok(!propsSrc.includes('Math.random('), 'engine/elements/survival_props.js must contain zero Math.random(');

  const scene = {
    width: 1080,
    height: 1920,
    fps: 30,
    theme: 'night',
    shots: [
      {
        start: 0,
        end: 2.0,
        bg: { time: 'night' },
        cam: 'still',
        postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
        els: [],
      },
      {
        start: 2.0,
        end: 4.0,
        bg: { time: 'night' },
        cam: 'still',
        els: [],
      },
      {
        start: 4.0,
        end: 6.0,
        bg: { time: 'day' },
        cam: 'still',
        els: [],
      },
    ],
  };

  const page = await openEngine(browser, scene);
  try {
    const res = await page.evaluate(() => {
      const cv = document.getElementById('c');
      const ctx = cv.getContext('2d', { willReadFrequently: true });
      const shots = window.SCENE.shots;

      const measureWarmth = (rx, ry, rw, rh) => {
        const d = ctx.getImageData(rx, ry, rw, rh).data;
        let sum = 0;
        const n = rw * rh;
        for (let i = 0; i < d.length; i += 4) {
          sum += d[i] + d[i + 1] * 0.6 - d[i + 2];
        }
        return sum / Math.max(1, n);
      };

      const measureCyanShift = (rx, ry, rw, rh) => {
        const d = ctx.getImageData(rx, ry, rw, rh).data;
        let sum = 0;
        const n = rw * rh;
        for (let i = 0; i < d.length; i += 4) {
          sum += d[i + 1] * 0.65 + d[i + 2] * 0.65 - d[i] * 0.5;
        }
        return sum / Math.max(1, n);
      };

      const countAnchors = (rx, ry, rw, rh) => {
        const d = ctx.getImageData(rx, ry, rw, rh).data;
        let parka = 0;
        let pack = 0;
        let roll = 0;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          if (r > 160 && g > 110 && b < 105) parka++;
          if (g > r + 5 && g >= b + 3 && r < 120 && g > 42 && b < 110) pack++;
          if (r > 140 && g > 40 && g < 135 && b < 95 && r - g > 55 && g > b + 8) roll++;
        }
        return { parka, pack, roll };
      };

      // 1. Beam ON vs Beam OFF warm bounce light on hero's face & front chest (not ahead of flashlight)
      shots[0].els = [
        { type: 'hero_aovang', x: 520, y: 1280, s: 1.5, facing: 1, pose: 'stand_alert', expr: 'focused', hold: 'flashlight', beam: true },
      ];
      window.render(0.5);
      const warmBeamOn = measureWarmth(505, 778, 68, 150);

      shots[0].els = [
        { type: 'hero_aovang', x: 520, y: 1280, s: 1.5, facing: 1, pose: 'stand_alert', expr: 'focused', hold: 'flashlight', beam: false },
      ];
      window.render(0.5);
      const warmBeamOff = measureWarmth(505, 778, 68, 150);

      // 2. Explicit e.light bounceColor: '#2DD4BF' vs default on hero front edge
      shots[0].els = [
        { type: 'hero_aovang', x: 520, y: 1280, s: 1.5, facing: 1, pose: 'stand_alert', expr: 'focused', hold: 'none' },
      ];
      window.render(0.5);
      const cyanDefault = measureCyanShift(505, 778, 72, 240);

      shots[0].els = [
        {
          type: 'hero_aovang',
          x: 520,
          y: 1280,
          s: 1.5,
          facing: 1,
          pose: 'stand_alert',
          expr: 'focused',
          hold: 'none',
          light: { bounceColor: '#2DD4BF', bounceStrength: 0.7 },
        },
      ];
      window.render(0.5);
      const cyanTeal = measureCyanShift(505, 778, 72, 240);

      // 3. Review Focus #4: IP Anchors in both night & day renders (with full postfx)
      shots[1].els = [
        { type: 'hero_aovang', x: 520, y: 1280, s: 1.5, facing: 1, pose: 'stand_alert', expr: 'sweat', hold: 'flashlight', beam: true },
      ];
      window.render(2.5);
      const nightAnchors = countAnchors(390, 740, 260, 560);

      shots[2].els = [
        { type: 'hero_aovang', x: 520, y: 1280, s: 1.5, facing: 1, pose: 'stand_alert', expr: 'determined', hold: 'radio' },
      ];
      window.render(4.5);
      const dayAnchors = countAnchors(390, 740, 260, 560);

      return {
        warmDelta: warmBeamOn - warmBeamOff,
        warmBeamOn,
        warmBeamOff,
        cyanDelta: cyanTeal - cyanDefault,
        cyanTeal,
        cyanDefault,
        nightAnchors,
        dayAnchors,
      };
    });

    assert.ok(
      res.warmDelta >= 4.0,
      `Flashlight beam: true must bounce warm light onto hero face & front chest (delta=${res.warmDelta.toFixed(2)}, on=${res.warmBeamOn.toFixed(2)}, off=${res.warmBeamOff.toFixed(2)})`
    );
    assert.ok(
      res.cyanDelta >= 4.0,
      `Explicit light.bounceColor '#2DD4BF' must shift green/cyan on hero front edge (delta=${res.cyanDelta.toFixed(2)}, teal=${res.cyanTeal.toFixed(2)}, def=${res.cyanDefault.toFixed(2)})`
    );

    assert.ok(res.nightAnchors.parka >= 2500, `Night render must retain yellow parka pixels >= 2500, got ${res.nightAnchors.parka}`);
    assert.ok(res.nightAnchors.pack >= 800, `Night render must retain olive backpack pixels >= 800, got ${res.nightAnchors.pack}`);
    assert.ok(res.nightAnchors.roll >= 300, `Night render must retain terracotta bedroll pixels >= 300, got ${res.nightAnchors.roll}`);

    assert.ok(res.dayAnchors.parka >= 2500, `Day render must retain yellow parka pixels >= 2500, got ${res.dayAnchors.parka}`);
    assert.ok(res.dayAnchors.pack >= 800, `Day render must retain olive backpack pixels >= 800, got ${res.dayAnchors.pack}`);
    assert.ok(res.dayAnchors.roll >= 300, `Day render must retain terracotta bedroll pixels >= 300, got ${res.dayAnchors.roll}`);

    page.checkError();
    console.log(
      `PASS 4/4: Hero Dynamic Bounce Lighting (warm +${res.warmDelta.toFixed(1)}, teal +${res.cyanDelta.toFixed(1)}) & IP Anchors (night parka=${res.nightAnchors.parka}, day parka=${res.dayAnchors.parka})`
    );
  } finally {
    await page.close();
  }
}

async function runTests() {
  const browser = await launchBrowser();
  try {
    await testTexturesAndRegistry(browser);
    await testCinematicAtmosphere(browser);
    await testParallaxAndDOF(browser);
    await testHeroCinematicLightingAndAnchors(browser);
    console.log('ALL CINEMATIC GRAPHICS TESTS PASSED');
  } finally {
    await browser.close();
  }
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
