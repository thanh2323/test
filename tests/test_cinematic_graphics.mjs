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
    console.log('PASS 1/2: Procedural Texture Cache & BG_LAYERS Registry');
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
    console.log('PASS 2/2: Cinematic Atmosphere, Lighting, Weather & Film Split-Toning');
  } finally {
    await page.close();
  }
}

async function runTests() {
  const browser = await launchBrowser();
  try {
    await testTexturesAndRegistry(browser);
    await testCinematicAtmosphere(browser);
    console.log('ALL CINEMATIC GRAPHICS TESTS PASSED');
  } finally {
    await browser.close();
  }
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
