import assert from 'assert';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { launchBrowser, openEngine } from '../scripts/lib/scene.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');

function assertNoMathRandom(relPath) {
  const fullPath = path.join(ROOT, relPath);
  assert.ok(fs.existsSync(fullPath), `Missing file: ${relPath}`);
  const src = fs.readFileSync(fullPath, 'utf8');
  assert.strictEqual(src.includes('Math.random('), false, `Forbidden Math.random( found in ${relPath}`);
}

export async function testPbrAndFx(browser) {
  assertNoMathRandom('engine/3d/pbr_textures.js');
  assertNoMathRandom('engine/3d/materials_and_fx.js');

  const scene = {
    width: 1920,
    height: 1080,
    fps: 30,
    theme: 'night',
    shots: [{ start: 0, end: 1.0, bg: { time: 'night' }, cam: 'still', els: [] }],
  };

  const page = await openEngine(browser, scene);
  try {
    const res = await page.evaluate(async () => {
      const THREE = await import('three');
      const pbr = await import('/engine/3d/pbr_textures.js');
      const fx = await import('/engine/3d/materials_and_fx.js');

      const hasRegistries =
        typeof window.ENGINE?.SET_3D === 'object' &&
        window.ENGINE.SET_3D !== null &&
        typeof window.ENGINE?.PROP_3D === 'object' &&
        window.ENGINE.PROP_3D !== null;

      function pixelVariance(tex) {
        const img = tex?.image;
        if (!img || !img.getContext) return { ok: false, reason: 'no canvas image' };
        const ctx2d = img.getContext('2d');
        const data = ctx2d.getImageData(0, 0, img.width, img.height).data;
        let min = 255;
        let max = 0;
        let nonZeroAlpha = 0;
        for (let i = 0; i < data.length; i += 16) {
          const lum = data[i] + data[i + 1] + data[i + 2];
          const avg = lum / 3;
          if (avg < min) min = avg;
          if (avg > max) max = avg;
          if (data[i + 3] > 0) nonZeroAlpha++;
        }
        return {
          ok: tex instanceof THREE.CanvasTexture && tex.userData?.shared === true && max - min > 1 && nonZeroAlpha > 0,
          spread: max - min,
          shared: tex.userData?.shared === true,
          isCanvasTex: tex instanceof THREE.CanvasTexture,
        };
      }

      pbr.clearPbrCache();

      // Call all 12 generators
      const concreteA = pbr.createConcreteMaps('#2c3b47', 2, 1, 101);
      const concreteB = pbr.createConcreteMaps('#2c3b47', 2, 1, 101);
      const wetTileA = pbr.createWetTileMaps(3, 9, 202);
      const wetTileB = pbr.createWetTileMaps(3, 9, 202);
      const brushedA = pbr.createBrushedMetalMaps('#9eb0be', 2, 1, 303);
      const brushedB = pbr.createBrushedMetalMaps('#9eb0be', 2, 1, 303);
      const fabricA = pbr.createFabricBumpMap(6, 6);
      const fabricB = pbr.createFabricBumpMap(6, 6);
      const corrugatedA = pbr.createCorrugatedMetalMaps('#4c5c6b', 2, 1, 404);
      const corrugatedB = pbr.createCorrugatedMetalMaps('#4c5c6b', 2, 1, 404);
      const hazardA = pbr.createHazardStripeMap(4, 1);
      const hazardB = pbr.createHazardStripeMap(4, 1);
      const facadeA = pbr.createCityFacadeMaps(505, 0.25, 2, 3);
      const facadeB = pbr.createCityFacadeMaps(505, 0.25, 2, 3);
      const rainGlassA = pbr.createRainGlassMaps(606);
      const rainGlassB = pbr.createRainGlassMaps(606);
      const exitA = pbr.createExitSignTexture();
      const exitB = pbr.createExitSignTexture();
      const stencilA = pbr.createStencilTexture('14', 'KHU B · THOÁT HIỂM', 707);
      const stencilB = pbr.createStencilTexture('14', 'KHU B · THOÁT HIỂM', 707);
      const boardA = pbr.createBulletinBoardTexture(808);
      const boardB = pbr.createBulletinBoardTexture(808);
      const barkA = pbr.createWoodBarkMaps(909);
      const barkB = pbr.createWoodBarkMaps(909);

      const cacheHits = {
        concrete: concreteA.map === concreteB.map && concreteA.bumpMap === concreteB.bumpMap && concreteA.roughnessMap === concreteB.roughnessMap,
        wetTile: wetTileA.map === wetTileB.map && wetTileA.bumpMap === wetTileB.bumpMap && wetTileA.roughnessMap === wetTileB.roughnessMap,
        brushed: brushedA.map === brushedB.map && brushedA.roughnessMap === brushedB.roughnessMap,
        fabric: fabricA === fabricB,
        corrugated: corrugatedA.map === corrugatedB.map && corrugatedA.bumpMap === corrugatedB.bumpMap && corrugatedA.roughnessMap === corrugatedB.roughnessMap,
        hazard: hazardA === hazardB,
        facade: facadeA.map === facadeB.map && facadeA.emissiveMap === facadeB.emissiveMap,
        rainGlass: rainGlassA === rainGlassB,
        exit: exitA === exitB,
        stencil: stencilA === stencilB,
        board: boardA === boardB,
        bark: barkA.map === barkB.map && barkA.bumpMap === barkB.bumpMap,
      };

      const allTextures = [
        ['concrete.map', concreteA.map],
        ['concrete.bumpMap', concreteA.bumpMap],
        ['concrete.roughnessMap', concreteA.roughnessMap],
        ['wetTile.map', wetTileA.map],
        ['wetTile.bumpMap', wetTileA.bumpMap],
        ['wetTile.roughnessMap', wetTileA.roughnessMap],
        ['brushed.map', brushedA.map],
        ['brushed.roughnessMap', brushedA.roughnessMap],
        ['fabric', fabricA],
        ['corrugated.map', corrugatedA.map],
        ['corrugated.bumpMap', corrugatedA.bumpMap],
        ['corrugated.roughnessMap', corrugatedA.roughnessMap],
        ['hazard', hazardA],
        ['facade.map', facadeA.map],
        ['facade.emissiveMap', facadeA.emissiveMap],
        ['rainGlass', rainGlassA],
        ['exit', exitA],
        ['stencil', stencilA],
        ['board', boardA],
        ['bark.map', barkA.map],
        ['bark.bumpMap', barkA.bumpMap],
      ];

      const texChecks = Object.fromEntries(allTextures.map(([k, t]) => [k, pixelVariance(t)]));

      // Clear cache and confirm new instances are returned
      pbr.clearPbrCache();
      const concreteAfterClear = pbr.createConcreteMaps('#2c3b47', 2, 1, 101);
      const cacheResetOk = concreteAfterClear.map !== concreteA.map;

      // Verify seed sensitivity on PBR texture generators
      function texPixelSignature(tex) {
        const img = tex.image;
        const ctx2d = img.getContext('2d');
        const data = ctx2d.getImageData(0, 0, img.width, img.height).data;
        const sample = [];
        for (let i = 0; i < data.length; i += 257) sample.push(data[i]);
        return sample;
      }
      const concreteSeedAlt = pbr.createConcreteMaps('#2c3b47', 2, 1, 102);
      const facadeSeedAlt = pbr.createCityFacadeMaps(506, 0.25, 2, 3);
      const wetTileSeedAlt = pbr.createWetTileMaps(3, 9, 203);
      const concreteSeedDiff = JSON.stringify(texPixelSignature(concreteAfterClear.map)) !== JSON.stringify(texPixelSignature(concreteSeedAlt.map));
      const facadeSeedDiff = JSON.stringify(texPixelSignature(facadeA.emissiveMap)) !== JSON.stringify(texPixelSignature(facadeSeedAlt.emissiveMap));
      const wetTileSeedDiff = JSON.stringify(texPixelSignature(wetTileA.roughnessMap)) !== JSON.stringify(texPixelSignature(wetTileSeedAlt.roughnessMap));

      // Test materials_and_fx.js
      const cone = fx.createVolumetricConeMesh(6, 1.5, '#ffe599', 0.24);
      const fireSky = fx.createFirewatchSkyDome(new THREE.Vector3(0.6, 0.2, -0.7));
      const stormSky = fx.createNightStormSkyDome();

      const uniformKeys = Object.keys(fx.CinemaGradeShader?.uniforms || {}).sort();
      const shaderFrag = fx.CinemaGradeShader?.fragmentShader || '';

      const rain = fx.create3DRainSystem({ xMin: -5, xMax: 5, yMin: 0, yMax: 6, zMin: -5, zMax: 5 }, 120, 111, '#9ed8f5', 0.4);
      const rainAlt = fx.create3DRainSystem({ xMin: -5, xMax: 5, yMin: 0, yMax: 6, zMin: -5, zMax: 5 }, 120, 112, '#9ed8f5', 0.4);
      const dust = fx.create3DDustMotes(new THREE.Vector3(0, 1.2, 1), new THREE.Vector3(0.5, 1.1, -4), 0.25, 100, 222, '#ffeeb8');
      const dustAlt = fx.create3DDustMotes(new THREE.Vector3(0, 1.2, 1), new THREE.Vector3(0.5, 1.1, -4), 0.25, 100, 223, '#ffeeb8');
      const embers = fx.create3DEmbers(new THREE.Vector3(0, 0.2, 0), 0.9, 3.0, 80, 333);
      const embersAlt = fx.create3DEmbers(new THREE.Vector3(0, 0.2, 0), 0.9, 3.0, 80, 334);

      const snapshotAttr = obj => Array.from(obj.geometry.getAttribute('position').array.slice(0, 24));

      rain.update(0.0);
      rainAlt.update(0.0);
      const rain0 = snapshotAttr(rain.object);
      const rain0Alt = snapshotAttr(rainAlt.object);
      rain.update(1.0);
      const rain1A = snapshotAttr(rain.object);
      rain.update(0.0);
      rain.update(1.0);
      const rain1B = snapshotAttr(rain.object);

      dust.update(0.0);
      dustAlt.update(0.0);
      const dust0 = snapshotAttr(dust.object);
      const dust0Alt = snapshotAttr(dustAlt.object);
      dust.update(1.0);
      const dust1A = snapshotAttr(dust.object);
      dust.update(0.0);
      dust.update(1.0);
      const dust1B = snapshotAttr(dust.object);

      embers.update(0.0);
      embersAlt.update(0.0);
      const embers0 = snapshotAttr(embers.object);
      const embers0Alt = snapshotAttr(embersAlt.object);
      embers.update(1.0);
      const embers1A = snapshotAttr(embers.object);
      embers.update(0.0);
      embers.update(1.0);
      const embers1B = snapshotAttr(embers.object);

      const lightningSamples = [];
      for (let t = 0; t <= 10; t += 0.25) {
        lightningSamples.push(fx.deterministicLightning(t, 4.0, 0.2));
      }

      return {
        threeRevision: THREE.REVISION,
        hasRegistries,
        cacheHits,
        texChecks,
        cacheResetOk,
        concreteSeedDiff,
        facadeSeedDiff,
        wetTileSeedDiff,
        isConeMesh: cone instanceof THREE.Mesh && cone.material instanceof THREE.ShaderMaterial,
        isFireSkyMesh: fireSky instanceof THREE.Mesh && fireSky.material instanceof THREE.ShaderMaterial,
        isStormSkyMesh: stormSky instanceof THREE.Mesh && stormSky.material instanceof THREE.ShaderMaterial,
        uniformKeys,
        shaderFrag,
        rainMoved: JSON.stringify(rain0) !== JSON.stringify(rain1A),
        rainDet: JSON.stringify(rain1A) === JSON.stringify(rain1B),
        rainSeedDiff: JSON.stringify(rain0) !== JSON.stringify(rain0Alt),
        dustMoved: JSON.stringify(dust0) !== JSON.stringify(dust1A),
        dustDet: JSON.stringify(dust1A) === JSON.stringify(dust1B),
        dustSeedDiff: JSON.stringify(dust0) !== JSON.stringify(dust0Alt),
        embersMoved: JSON.stringify(embers0) !== JSON.stringify(embers1A),
        embersDet: JSON.stringify(embers1A) === JSON.stringify(embers1B),
        embersSeedDiff: JSON.stringify(embers0) !== JSON.stringify(embers0Alt),
        lightningRangeOk: lightningSamples.every(v => typeof v === 'number' && v >= 0 && v <= 1),
        lightningPeakOk: Math.max(...lightningSamples) > 0.2 && Math.min(...lightningSamples) === 0,
        lightningDet: fx.deterministicLightning(1.25, 4.0, 0.2) === fx.deterministicLightning(1.25, 4.0, 0.2),
      };
    });

    assert.ok(res.threeRevision, 'Three.js must import cleanly via importmap');
    assert.strictEqual(res.hasRegistries, true, 'window.ENGINE must expose SET_3D and PROP_3D');

    for (const [k, hit] of Object.entries(res.cacheHits)) {
      assert.strictEqual(hit, true, `Cache hit failed for ${k}`);
    }
    for (const [k, chk] of Object.entries(res.texChecks)) {
      assert.strictEqual(chk.isCanvasTex, true, `${k} must be THREE.CanvasTexture`);
      assert.strictEqual(chk.shared, true, `${k} must set userData.shared = true`);
      assert.strictEqual(chk.ok, true, `${k} must have non-zero pixel variance (spread=${chk.spread})`);
    }
    assert.strictEqual(res.cacheResetOk, true, 'clearPbrCache() must reset cached textures');
    assert.strictEqual(res.concreteSeedDiff, true, 'createConcreteMaps must produce distinct pixels for distinct seeds');
    assert.strictEqual(res.facadeSeedDiff, true, 'createCityFacadeMaps must produce distinct emissive pixels for distinct seeds');
    assert.strictEqual(res.wetTileSeedDiff, true, 'createWetTileMaps must produce distinct roughness pixels for distinct seeds');

    assert.strictEqual(res.isConeMesh, true, 'createVolumetricConeMesh must return ShaderMaterial Mesh');
    assert.strictEqual(res.isFireSkyMesh, true, 'createFirewatchSkyDome must return ShaderMaterial Mesh');
    assert.strictEqual(res.isStormSkyMesh, true, 'createNightStormSkyDome must return ShaderMaterial Mesh');
    assert.deepStrictEqual(
      res.uniformKeys,
      ['tDiffuse', 'uCA', 'uGrain', 'uLetterbox', 'uTime', 'uTintHigh', 'uTintShadow', 'uVignette'],
      'CinemaGradeShader must define all 8 canonical uniforms'
    );
    assert.ok(res.shaderFrag.includes('0.045'), 'CinemaGradeShader must clamp uGrain <= 0.045');
    assert.ok(res.shaderFrag.includes('0.52'), 'CinemaGradeShader must clamp uVignette <= 0.52');

    assert.strictEqual(res.rainMoved, true, 'Rain system must move particles between t=0 and t=1');
    assert.strictEqual(res.rainDet, true, 'Rain system update(t) must be deterministic');
    assert.strictEqual(res.rainSeedDiff, true, 'Rain system must produce distinct initial positions for distinct seeds');
    assert.strictEqual(res.dustMoved, true, 'Dust motes must move particles between t=0 and t=1');
    assert.strictEqual(res.dustDet, true, 'Dust motes update(t) must be deterministic');
    assert.strictEqual(res.dustSeedDiff, true, 'Dust motes must produce distinct initial positions for distinct seeds');
    assert.strictEqual(res.embersMoved, true, 'Embers must move particles between t=0 and t=1');
    assert.strictEqual(res.embersDet, true, 'Embers update(t) must be deterministic');
    assert.strictEqual(res.embersSeedDiff, true, 'Embers must produce distinct initial positions for distinct seeds');
    assert.strictEqual(res.lightningRangeOk, true, 'deterministicLightning must return values in [0, 1]');
    assert.strictEqual(res.lightningPeakOk, true, 'deterministicLightning must flash (>0.2) and return to 0');
    assert.strictEqual(res.lightningDet, true, 'deterministicLightning must be deterministic');

    page.checkError();
    console.log('PASS §1: Three.js importmap, 12 PBR texture generators (shared cache), volumetric FX & shaders');
  } finally {
    await page.close();
  }
}

async function runAll() {
  const browser = await launchBrowser(true);
  try {
    await testPbrAndFx(browser);
    console.log('ALL 3D ENGINE TESTS PASSED');
  } finally {
    await browser.close();
  }
}

runAll().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
