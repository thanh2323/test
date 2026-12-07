import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { ROOT, launchBrowser, openEngine, lintScene } from '../scripts/lib/scene.mjs';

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
    console.log('PASS 1/5: Procedural Texture Cache & BG_LAYERS Registry');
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

      // 6b. drawRain with count === 0 skips rain streaks cleanly while running splashes
      resetFill('#060C12');
      const splashOnlyBase = meanLum(0, 200, W, 120);
      atmo.drawRain(0, 0, W, H, 0.35, 0, -0.24, {
        seed: 'rain-splash-only',
        splashes: { y: 920, count: 24, color: '#BAE6FD', alpha: 0.75 },
      });
      const splashOnlySkyDelta = meanLum(0, 200, W, 120) - splashOnlyBase;
      const splashOnlyBand = meanLum(0, 900, W, 40);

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
        splashOnlySkyDelta,
        splashOnlyBand,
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
    assert.ok(
      Math.abs(res.splashOnlySkyDelta) < 1e-6,
      `drawRain(..., count=0) must draw zero rain streaks in sky band, got delta=${res.splashOnlySkyDelta}`
    );
    assert.ok(
      res.splashOnlyBand > res.rainNoSplashBand + 0.05,
      `drawRain(..., count=0, splashes) must still draw splashes near y=920 (${res.splashOnlyBand} vs ${res.rainNoSplashBand})`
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
    console.log('PASS 2/5: Cinematic Atmosphere, Lighting, Weather & Film Split-Toning');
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
          {
            start: 5.0,
            end: 6.0,
            bg: { set: '__test_dof_stripes', time: 'night' },
            dof: true,
            postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
            els: [],
          },
          {
            start: 6.0,
            end: 7.0,
            bg: { set: '__test_dof_stripes', time: 'night' },
            postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
            els: [
              { type: 'hero_aovang', x: 540, y: 1200, pose: 'closeup_face', expr: 'focused', opacity: 0 },
            ],
          },
          {
            start: 7.0,
            end: 8.0,
            bg: { set: 'rooftop_storm', time: 'day', fg: false },
            dof: { blur: 10 },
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

          // sh.dof === true -> 3.5 * K blur without closeup hero
          window.render(5.5);
          const dofTrueBgEdge = edgeContrast(60, 120, 160, 160);

          // Hidden closeup_face (opacity: 0) must NOT trigger auto-DOF
          window.render(6.5);
          const hiddenHeroBgEdge = edgeContrast(60, 120, 160, 160);

          // DOF border/corner alpha bleed regression on bright rooftop_storm(day) with blur:10, bg.fg:false
          window.render(7.5);
          const fullAlphaData = c.getImageData(0, 0, W, H).data;
          let minBorderAlpha = 255;
          for (let x = 0; x < W; x++) {
            minBorderAlpha = Math.min(minBorderAlpha, fullAlphaData[x * 4 + 3]);
            minBorderAlpha = Math.min(minBorderAlpha, fullAlphaData[((H - 1) * W + x) * 4 + 3]);
          }
          for (let y = 0; y < H; y++) {
            minBorderAlpha = Math.min(minBorderAlpha, fullAlphaData[(y * W) * 4 + 3]);
            minBorderAlpha = Math.min(minBorderAlpha, fullAlphaData[(y * W + W - 1) * 4 + 3]);
          }
          const cornerAlphas = [
            fullAlphaData[3],
            fullAlphaData[(W - 1) * 4 + 3],
            fullAlphaData[((H - 1) * W) * 4 + 3],
            fullAlphaData[((H - 1) * W + W - 1) * 4 + 3],
          ];

          return {
            autoBgEdge,
            noDofBgEdge,
            autoHeroEdge,
            noDofHeroEdge,
            dofTrueBgEdge,
            hiddenHeroBgEdge,
            minBorderAlpha,
            cornerAlphas,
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
      assert.ok(
        res.dofTrueBgEdge < res.noDofBgEdge * 0.5,
        `sh.dof: true must blur background (${res.dofTrueBgEdge} vs ${res.noDofBgEdge})`
      );
      assert.ok(
        res.hiddenHeroBgEdge > 30 && Math.abs(res.hiddenHeroBgEdge - res.noDofBgEdge) < 1e-6,
        `Hidden closeup_face hero (opacity: 0) must not trigger auto-DOF (${res.hiddenHeroBgEdge} vs ${res.noDofBgEdge})`
      );
      assert.strictEqual(
        res.minBorderAlpha,
        255,
        `DOF blur on bright rooftop_storm(day) without fg must keep border alpha === 255, got min=${res.minBorderAlpha} corners=${JSON.stringify(res.cornerAlphas)}`
      );

      page.checkError();
    } finally {
      await page.close();
    }
  }

  // 3C. drawShotAtmosphere scaling of rain.splashes.y by K and beam { splash, lensStreak } forwarding
  {
    const scene = {
      width: 540,
      height: 960,
      fps: 30,
      theme: 'night',
      shots: [
        {
          start: 0,
          end: 1.0,
          bg: { time: 'night' },
          atmo: {},
          postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
          els: [],
        },
        {
          start: 1.0,
          end: 2.0,
          bg: { time: 'night' },
          atmo: {
            rain: { count: 0, splashes: { y: 920, count: 26, color: '#BAE6FD', alpha: 0.85 } },
          },
          postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
          els: [],
        },
        {
          start: 2.0,
          end: 3.0,
          bg: { time: 'night' },
          atmo: {
            beam: { x0: 120, y0: 960, angle: 0, len: 700, spread: 0.34, alpha: 0.36, color: '#FFE88A', splash: false, lensStreak: true },
          },
          postfx: { grain: 0, vig: 0, bloom: 0, grade: false },
          els: [],
        },
        {
          start: 3.0,
          end: 4.0,
          bg: { time: 'night' },
          atmo: {
            beam: { x0: 120, y0: 960, angle: 0, len: 700, spread: 0.34, alpha: 0.36, color: '#FFE88A', splash: true, lensStreak: true },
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
        const { c, W, K } = eng;
        const meanLum = (rx, ry, rw, rh) => {
          const d = c.getImageData(rx, ry, rw, rh).data;
          let sum = 0;
          const n = rw * rh;
          for (let i = 0; i < d.length; i += 4) {
            sum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          }
          return sum / Math.max(1, n);
        };

        window.render(0.35);
        const baseAt460 = meanLum(0, Math.round(460 - 15), W, 30);
        const baseAt920 = meanLum(0, Math.round(920 - 15), W, 30);

        window.render(1.35);
        // K = 0.5 -> splashes.y = 920 * 0.5 = 460
        const scaledSplashDelta = meanLum(0, Math.round(460 - 15), W, 30) - baseAt460;
        const unscaledDelta = meanLum(0, Math.round(920 - 15), W, 30) - baseAt920;

        window.render(2.2);
        const endX = Math.round((120 + 700 * 0.95) * K);
        const endY = Math.round(960 * K);
        const beamNoSplashLum = meanLum(endX - 8, endY - 8, 16, 16);

        window.render(3.2);
        const beamSplashLum = meanLum(endX - 8, endY - 8, 16, 16);

        return { K, scaledSplashDelta, unscaledDelta, beamNoSplashLum, beamSplashLum };
      });

      assert.strictEqual(res.K, 0.5, 'Half-resolution 540x960 must have K === 0.5');
      assert.ok(
        res.scaledSplashDelta > 0.08 && Math.abs(res.unscaledDelta) < 1e-6,
        `atmo.rain.splashes.y must scale by K (y=460 delta=${res.scaledSplashDelta}, y=920 delta=${res.unscaledDelta})`
      );
      assert.ok(
        res.beamSplashLum > res.beamNoSplashLum + 1.5,
        `atmo.beam must forward { splash, lensStreak } to drawFlashlightBeam (${res.beamSplashLum} vs ${res.beamNoSplashLum})`
      );

      page.checkError();
    } finally {
      await page.close();
    }
  }

  console.log('PASS 3/5: 3-Plane Parallax, Auto/Explicit DOF, Fallback Fade & Atmosphere Wiring');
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

      // 4. PROP.radio_wave negative tl guard (must not throw IndexSizeError in arc())
      let radioNegTlOk = false;
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.translate(540, 960);
      window.ENGINE.PROP.radio_wave({}, 0, -0.5);
      radioNegTlOk = true;
      ctx.restore();

      return {
        warmDelta: warmBeamOn - warmBeamOff,
        warmBeamOn,
        warmBeamOff,
        cyanDelta: cyanTeal - cyanDefault,
        cyanTeal,
        cyanDefault,
        nightAnchors,
        dayAnchors,
        radioNegTlOk,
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
    assert.strictEqual(res.radioNegTlOk, true, 'PROP.radio_wave({}, 0, -0.5) must render cleanly without throwing');

    page.checkError();
    console.log(
      `PASS 4/5: Hero Dynamic Bounce Lighting (warm +${res.warmDelta.toFixed(1)}, teal +${res.cyanDelta.toFixed(1)}) & IP Anchors (night parka=${res.nightAnchors.parka}, day parka=${res.dayAnchors.parka})`
    );
  } finally {
    await page.close();
  }
}

const SURVIVAL_SET_NAMES = [
  'corridor_blackout',
  'basement_b2',
  'supermarket_dark',
  'rooftop_storm',
  'flooded_street',
  'forest_camp',
  'cutaway_plan',
];

async function testCinematicSets(browser) {
  const setsPath = path.join(ROOT, 'engine/look/world/survival_sets.js');
  assert.ok(fs.existsSync(setsPath), 'engine/look/world/survival_sets.js must exist');
  const setsSrc = fs.readFileSync(setsPath, 'utf8');
  assert.ok(!/\bMath\.random\s*\(/.test(setsSrc), 'engine/look/world/survival_sets.js must contain zero Math.random(');
  assert.ok(!/\.fillText\s*\(/.test(setsSrc), 'engine/look/world/survival_sets.js must contain zero .fillText(');
  assert.ok(!/\.strokeText\s*\(/.test(setsSrc), 'engine/look/world/survival_sets.js must contain zero .strokeText(');
  for (const name of SURVIVAL_SET_NAMES) {
    assert.ok(
      new RegExp(`^BG_SET\\.${name}\\s*=`, 'm').test(setsSrc),
      `survival_sets.js must expose top-level BG_SET.${name} assignment for static introspection`
    );
  }

  // Verify 7-set BG_LAYERS, BG_SET compatibility, fg edge-only behavior, luminance floor >= 14, and day-night gap >= 35 on BOTH 16:9 and 9:16
  for (const [label, width, height] of [['16:9', 1920, 1080], ['9:16', 1080, 1920]]) {
    const scene = {
      width,
      height,
      fps: 30,
      theme: 'night',
      shots: [
        {
          start: 0,
          end: 4.0,
          bg: { set: 'corridor_blackout', time: 'night', rain: true, fg: true },
          cam: 'still',
          els: [],
        },
      ],
    };

    const page = await openEngine(browser, scene);
    const consoleErrors = [];
    page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });

    try {
      const res = await page.evaluate(setNames => {
        const eng = window.ENGINE;
        const cv = document.getElementById('c');
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        const sh = window.SCENE.shots[0];
        const W = cv.width;
        const H = cv.height;

        const registry = {};
        for (const name of setNames) {
          const layer = eng.BG_LAYERS ? eng.BG_LAYERS[name] : null;
          registry[name] = {
            hasBgSet: typeof eng.BG_SET[name] === 'function',
            hasLayer: Boolean(layer && typeof layer === 'object'),
            hasFar: Boolean(layer && typeof layer.far === 'function'),
            hasMid: Boolean(layer && typeof layer.mid === 'function'),
            hasFg: Boolean(layer && typeof layer.fg === 'function'),
            defaultFg: layer ? layer.defaultFg : undefined,
          };
        }

        const readyAll = setNames.every(n => registry[n].hasBgSet && registry[n].hasFar && registry[n].hasMid);
        if (!readyAll) {
          return { readyAll: false, registry };
        }

        const regionStats = (rx, ry, rw, rh) => {
          const x = Math.max(0, Math.round(rx));
          const y = Math.max(0, Math.round(ry));
          const w = Math.min(W - x, Math.round(rw));
          const h = Math.min(H - y, Math.round(rh));
          const d = ctx.getImageData(x, y, w, h).data;
          let sum = 0;
          let sumSq = 0;
          let n = 0;
          for (let i = 0; i < d.length; i += 16) {
            const lum = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
            sum += lum;
            sumSq += lum * lum;
            n++;
          }
          const mean = sum / Math.max(1, n);
          const variance = Math.max(0, sumSq / Math.max(1, n) - mean * mean);
          return { mean, variance };
        };

        const diffPixels = (imgA, imgB) => {
          let diff = 0;
          let maxDelta = 0;
          for (let i = 0; i < imgA.length; i += 4) {
            const d = Math.abs(imgA[i] - imgB[i]) + Math.abs(imgA[i + 1] - imgB[i + 1]) + Math.abs(imgA[i + 2] - imgB[i + 2]);
            if (d > 2) diff++;
            if (d > maxDelta) maxDelta = d;
          }
          return { diff, maxDelta, total: imgA.length / 4 };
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
        const fgEnabledSets = setNames.filter(n => n !== 'cutaway_plan');

        // Measure fg: true vs fg: false via window.render (BG_LAYERS) across ALL 6 fg-enabled sets
        const measureFgEffect = (setName, time, rain, viaDirect = false) => {
          const sampleBands = () => ({
            full: regionStats(0, 0, W, H),
            left: ctx.getImageData(0, Math.round(H * 0.25), Math.round(W * 0.08), Math.round(H * 0.5)).data.slice(),
            right: ctx.getImageData(Math.round(W * 0.92), Math.round(H * 0.25), Math.round(W * 0.08), Math.round(H * 0.5)).data.slice(),
            center: ctx.getImageData(Math.round(W * 0.22), Math.round(H * 0.22), Math.round(W * 0.56), Math.round(H * 0.56)).data.slice(),
          });
          const drawMode = fgFlag => {
            if (viaDirect) {
              ctx.setTransform(1, 0, 0, 1, 0, 0);
              ctx.clearRect(0, 0, W, H);
              eng.setWorldTime(time);
              eng.BG_SET[setName]({ time, rain, fg: fgFlag }, 1.0, 1.0);
            } else {
              sh.cam = 'still';
              sh.bg = { set: setName, time, rain, fg: fgFlag };
              window.render(1.0);
            }
          };

          drawMode(true);
          const on = sampleBands();
          drawMode(false);
          const off = sampleBands();

          const leftDiff = diffPixels(on.left, off.left);
          const rightDiff = diffPixels(on.right, off.right);
          const centerDiff = diffPixels(on.center, off.center);
          return {
            meanLum: on.full.mean,
            variance: on.full.variance,
            edgeDiff: leftDiff.diff + rightDiff.diff,
            centerDiff: centerDiff.diff,
          };
        };

        const fgMetrics = {};
        const directFgMetrics = {};
        for (const name of fgEnabledSets) {
          const tMode = defaultTime[name] || 'night';
          const useRain = name === 'corridor_blackout' || name === 'flooded_street';
          fgMetrics[name] = measureFgEffect(name, tMode, useRain, false);
          directFgMetrics[name] = measureFgEffect(name, tMode, useRain, true);
        }
        const corridor = fgMetrics.corridor_blackout;
        const rooftop = fgMetrics.rooftop_storm;

        // Verify direct BG_SET invocation renders all 7 sets cleanly
        const directStats = {};
        for (const name of setNames) {
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, W, H);
          eng.setWorldTime(defaultTime[name] || 'night');
          eng.BG_SET[name]({ time: defaultTime[name] || 'night', rain: name === 'corridor_blackout' }, 0.8, 0.8);
          directStats[name] = regionStats(0, 0, W, H);
        }

        // Verify camera pan overscan (cam.x = +70 / -70, zoom = 1) exposes zero bare edges on upgraded sets
        const checkPanOverscan = (setName, time, rain, fgFlag = false) => {
          const results = {};
          for (const camX of [-70, 70]) {
            sh.cam = { mode: 'still', x: camX, y: 0 };
            sh.bg = { set: setName, time, rain, fg: fgFlag };
            window.render(1.0);
            const stripW = Math.round(64 * (W / (H > W ? 1080 : 1920)));
            const leftEdge = regionStats(0, Math.round(H * 0.36), stripW, Math.round(H * 0.24));
            const rightEdge = regionStats(W - stripW, Math.round(H * 0.36), stripW, Math.round(H * 0.24));
            const fullD = ctx.getImageData(0, 0, W, H).data;
            let transparentPx = 0;
            for (let i = 3; i < fullD.length; i += 64) {
              if (fullD[i] < 250) transparentPx++;
            }
            results[camX] = { leftEdge, rightEdge, transparentPx };
          }
          sh.cam = 'still';
          return results;
        };

        const panFlooded = checkPanOverscan('flooded_street', 'day', true, false);
        const panCorridor = checkPanOverscan('corridor_blackout', 'night', true, true);
        const panRooftop = checkPanOverscan('rooftop_storm', 'day', false, true);
        const panCutaway = checkPanOverscan('cutaway_plan', 'night', false, false);

        // Verify outer-edge continuity on flooded_street (house facade variance vs pure sky gradient)
        // when panning cam.x = +70 and -70 with fg: false (directly testing mid house coverage)
        const floodedLeftRightHasDetail =
          panFlooded[-70].leftEdge.variance > 8 &&
          panFlooded[70].rightEdge.variance > 8;

        // Verify deterministic byte-identical render with BG_LAYERS + PostFX
        sh.cam = 'still';
        sh.bg = { set: 'flooded_street', time: 'dusk', rain: true, fg: true };
        window.render(1.1);
        const detA = cv.toDataURL('image/png');
        window.render(1.1);
        const detB = cv.toDataURL('image/png');

        // Verify rooftop_storm(night, rain: true) renders splashes strictly inside concrete deck floor (zero off-roof splashes right of deckRightX)
        const checkRooftopSplashClipping = () => {
          const isPortrait = H > W;
          const K = eng.K;
          const deckRightX = isPortrait ? W * 0.92 : W * 0.77;
          const parapetLeftY = isPortrait ? H * 0.67 : H * 0.665;
          const parapetRightY = isPortrait ? H * 0.72 : H * 0.73;

          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.clearRect(0, 0, W, H);
          eng.setWorldTime('night');
          eng.BG_LAYERS.rooftop_storm.mid({ time: 'night', rain: true }, 0, 0.35);

          // Region right of deckRightX across parapet-to-deck band: only thin slanted streaks allowed, no horizontal splash ellipses
          const rx = Math.ceil(deckRightX + 8);
          const rw = W - rx;
          const ry = Math.floor(parapetLeftY);
          const rh = Math.ceil(parapetRightY + 80 * K) - ry;
          const offData = ctx.getImageData(rx, ry, rw, rh).data;
          let maxHorizontalRun = 0;
          for (let y = 0; y < rh; y++) {
            let run = 0;
            for (let x = 0; x < rw; x++) {
              const a = offData[(y * rw + x) * 4 + 3];
              if (a > 20) {
                run++;
                if (run > maxHorizontalRun) maxHorizontalRun = run;
              } else {
                run = 0;
              }
            }
          }

          // Compare rain: true vs rain: false on the rooftop deck splash strip (below parapetRightY, x < deckRightX - 20)
          const fy = Math.floor(parapetRightY + 38 * K);
          const fh = Math.ceil(28 * K);
          const fw = Math.floor(deckRightX * 0.85);
          const withRainFloor = ctx.getImageData(0, fy, fw, fh).data.slice();
          ctx.clearRect(0, 0, W, H);
          eng.BG_LAYERS.rooftop_storm.mid({ time: 'night', rain: false }, 0, 0.35);
          const noRainFloor = ctx.getImageData(0, fy, fw, fh).data;
          let floorSplashDiff = 0;
          for (let i = 0; i < withRainFloor.length; i += 4) {
            const d =
              Math.abs(withRainFloor[i] - noRainFloor[i]) +
              Math.abs(withRainFloor[i + 1] - noRainFloor[i + 1]) +
              Math.abs(withRainFloor[i + 2] - noRainFloor[i + 2]);
            if (d > 24) floorSplashDiff++;
          }

          return { maxHorizontalRun, floorSplashDiff };
        };
        const rooftopSplashCheck = checkRooftopSplashClipping();

        return {
          readyAll: true,
          registry,
          fgEnabledSets,
          fgMetrics,
          directFgMetrics,
          corridor,
          rooftop,
          directStats,
          panFlooded,
          panCorridor,
          panRooftop,
          panCutaway,
          floodedLeftRightHasDetail,
          deterministic: detA === detB,
          rooftopSplashCheck,
        };
      }, SURVIVAL_SET_NAMES);

      assert.strictEqual(res.readyAll, true, `[${label}] Missing BG_LAYERS/BG_SET entries: ${JSON.stringify(res.registry)}`);
      for (const name of SURVIVAL_SET_NAMES) {
        const entry = res.registry[name];
        assert.strictEqual(entry.hasBgSet, true, `[${label}] BG_SET.${name} missing`);
        assert.strictEqual(entry.hasLayer, true, `[${label}] BG_LAYERS.${name} missing`);
        assert.strictEqual(entry.hasFar, true, `[${label}] BG_LAYERS.${name}.far must be a function`);
        assert.strictEqual(entry.hasMid, true, `[${label}] BG_LAYERS.${name}.mid must be a function`);
        if (name === 'cutaway_plan') {
          assert.strictEqual(entry.defaultFg, false, `[${label}] BG_LAYERS.cutaway_plan.defaultFg must be false`);
        } else {
          assert.strictEqual(entry.hasFg, true, `[${label}] BG_LAYERS.${name}.fg must be a function`);
          assert.notStrictEqual(entry.defaultFg, false, `[${label}] BG_LAYERS.${name}.defaultFg must not be false`);
        }
        assert.ok(res.directStats[name].variance >= 20, `[${label}] Direct BG_SET.${name} rendered flat/blank`);
      }

      // Foreground edge framing vs unobstructed center hero area across ALL 6 fg-enabled sets (both BG_LAYERS and direct BG_SET)
      for (const name of res.fgEnabledSets) {
        const m = res.fgMetrics[name];
        assert.ok(
          m.edgeDiff > 100,
          `[${label}] ${name} (BG_LAYERS) bg.fg: true vs false must differ on outer 8% edges (got ${m.edgeDiff}px)`
        );
        assert.strictEqual(
          m.centerDiff,
          0,
          `[${label}] ${name} (BG_LAYERS) fg must not intrude into center hero region (got ${m.centerDiff}px)`
        );
        const dm = res.directFgMetrics[name];
        assert.ok(
          dm.edgeDiff > 100,
          `[${label}] BG_SET.${name} direct call with fg: true vs false must differ on outer 8% edges (got ${dm.edgeDiff}px)`
        );
        assert.strictEqual(
          dm.centerDiff,
          0,
          `[${label}] BG_SET.${name} direct call fg must not intrude into center hero region (got ${dm.centerDiff}px)`
        );
      }

      // Camera pan overscan coverage (cam.x = -70 / +70)
      assert.strictEqual(res.floodedLeftRightHasDetail, true, `[${label}] flooded_street outer edges must show houses (not bare far sky) at cam.x = ±70: ${JSON.stringify(res.panFlooded)}`);
      for (const [setName, pan] of [['flooded_street', res.panFlooded], ['corridor_blackout', res.panCorridor], ['rooftop_storm', res.panRooftop], ['cutaway_plan', res.panCutaway]]) {
        for (const cx of [-70, 70]) {
          assert.strictEqual(pan[cx].transparentPx, 0, `[${label}] ${setName} at cam.x=${cx} exposed transparent pixels (${pan[cx].transparentPx})`);
        }
      }

      // Review Focus #5: no crushed black on night corridor & >= 35 day-night luminance separation
      assert.ok(
        res.corridor.meanLum >= 14,
        `[${label}] corridor_blackout(night) mean luminance must be >= 14 (not crushed black), got ${res.corridor.meanLum.toFixed(2)}`
      );
      const lumGap = res.rooftop.meanLum - res.corridor.meanLum;
      assert.ok(
        lumGap >= 35,
        `[${label}] rooftop_storm(day) - corridor_blackout(night) luminance gap must be >= 35, got +${lumGap.toFixed(2)} (${res.rooftop.meanLum.toFixed(1)} vs ${res.corridor.meanLum.toFixed(1)})`
      );
      assert.strictEqual(res.deterministic, true, `[${label}] Upgraded 3-layer set render must be byte-identical`);
      assert.ok(
        res.rooftopSplashCheck.maxHorizontalRun <= 6,
        `[${label}] rooftop_storm(night, rain:true) must have zero horizontal splashes right of deckRightX (maxHorizontalRun=${res.rooftopSplashCheck.maxHorizontalRun})`
      );
      assert.ok(
        res.rooftopSplashCheck.floorSplashDiff > 40,
        `[${label}] rooftop_storm(night, rain:true) must render visible splashes on concrete deck floor below parapetRightY (diff=${res.rooftopSplashCheck.floorSplashDiff}px)`
      );
      assert.strictEqual(consoleErrors.length, 0, `[${label}] Set render console errors: ${consoleErrors.join('; ')}`);

      page.checkError();
    } finally {
      await page.close();
    }
  }

  // Review Focus #2: 9:16 lintScene with corridor_blackout(night) + rooftop_storm(day) + hero_aovang + hud_panel + captions_short
  {
    const words = [
      [0.10, 0.40, 'Tầng'],
      [0.40, 0.70, '14'],
      [0.70, 1.00, 'mất'],
      [1.00, 1.35, 'điện'],
      [1.65, 2.00, 'Lên'],
      [2.00, 2.35, 'sân'],
      [2.35, 2.75, 'thượng'],
      [2.75, 3.10, 'ngay!'],
    ];
    const scene9x16 = {
      width: 1080,
      height: 1920,
      fps: 30,
      theme: 'night',
      words,
      shots: [
        {
          start: 0,
          end: 1.5,
          bg: { set: 'corridor_blackout', time: 'night', rain: true, fg: true },
          cam: { mode: 'breathe' },
          els: [
            { type: 'hero_aovang', x: 360, y: 1200, s: 1.45, facing: 1, pose: 'stand_alert', expr: 'sweat', hold: 'flashlight', beam: true },
            {
              type: 'hud_panel',
              day: 3,
              time: '22:15',
              location: 'TẦNG 14 · MẤT ĐIỆN',
              stats: [
                { label: 'NƯỚC', val: [38, 34], color: '#38BDF8' },
                { label: 'PIN', val: [22, 18], color: '#EF4444' },
                { label: 'LỰC', val: 72, color: '#22C55E' },
              ],
            },
            { type: 'captions_short', bandY: [1260, 1440], maxWords: 5 },
          ],
        },
        {
          start: 1.5,
          end: 3.3,
          bg: { set: 'rooftop_storm', time: 'day', fg: true },
          cam: { mode: 'push_stop', from: 1.0, to: 1.05, tx: 12, ty: 0 },
          els: [
            { type: 'hero_aovang', x: 380, y: 1185, s: 1.45, facing: 1, pose: 'stand_alert', expr: 'determined', hold: 'radio', rimColor: '#FFE099' },
            {
              type: 'hud_panel',
              day: 5,
              time: '11:30',
              location: 'SÂN THƯỢNG TẦNG 20',
              stats: [
                { label: 'NƯỚC', val: [64, 82], color: '#38BDF8' },
                { label: 'PIN', val: 65, color: '#F4B41A' },
                { label: 'LỰC', val: 58, color: '#22C55E' },
              ],
            },
            { type: 'captions_short', bandY: [1260, 1440], maxWords: 5 },
          ],
        },
      ],
    };

    const page = await openEngine(browser, scene9x16);
    try {
      const lintIssues = await lintScene(page, scene9x16);
      assert.deepStrictEqual(
        lintIssues,
        [],
        `9:16 scene with upgraded corridor_blackout(night) + rooftop_storm(day) + hero_aovang + hud_panel + captions_short must have 0 lint issues, got: ${JSON.stringify(lintIssues)}`
      );
      page.checkError();
    } finally {
      await page.close();
    }
  }

  console.log('PASS 5/5: All 7 VN Sets 3-Layer BG_LAYERS, Parallax/FG Margins, Luminance Floor & 9:16 Lint Safety');
}

async function runTests() {
  const browser = await launchBrowser();
  try {
    await testTexturesAndRegistry(browser);
    await testCinematicAtmosphere(browser);
    await testParallaxAndDOF(browser);
    await testHeroCinematicLightingAndAnchors(browser);
    await testCinematicSets(browser);
    console.log('ALL CINEMATIC GRAPHICS TESTS PASSED');
  } finally {
    await browser.close();
  }
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
