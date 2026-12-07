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
    console.log('PASS 1/1: Procedural Texture Cache & BG_LAYERS Registry');
  } finally {
    await page.close();
  }
}

async function runTests() {
  const browser = await launchBrowser();
  try {
    await testTexturesAndRegistry(browser);
    console.log('ALL CINEMATIC GRAPHICS TESTS PASSED');
  } finally {
    await browser.close();
  }
}

runTests().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
