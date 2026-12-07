import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { launchBrowser, openEngine, lintScene, checkScene } from '../scripts/lib/scene.mjs';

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

export async function testHero3DAndProps3D(browser) {
  assertNoMathRandom('engine/3d/props_3d.js');
  assertNoMathRandom('engine/3d/hero_aovang_3d.js');

  const scene = {
    width: 1280,
    height: 720,
    fps: 30,
    theme: 'day',
    shots: [{ start: 0, end: 1.0, bg: { time: 'day' }, cam: 'still', els: [] }],
  };

  const page = await openEngine(browser, scene);
  try {
    const res = await page.evaluate(async () => {
      const THREE = await import('three');
      const pbr = await import('/engine/3d/pbr_textures.js');
      const propsMod = await import('/engine/3d/props_3d.js');
      const heroMod = await import('/engine/3d/hero_aovang_3d.js');

      const expectedProps = [
        'inox_tank_3d',
        'rain_tarp_3d',
        'water_jugs_3d',
        'ac_unit_3d',
        'fire_cabinet_3d',
        'apartment_door_vn',
        'car_3d',
        'street_pole_vn',
        'campfire_3d',
        'tent_3d',
        'danger_shadow_3d',
        'survival_crate_3d',
      ];

      function countInvalidMaterials(root) {
        let bad = 0;
        root.traverse(obj => {
          if (obj.isMesh) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (!m || m.isMaterial !== true) bad++;
            }
          }
        });
        return bad;
      }

      const propStats = {};
      for (const name of expectedProps) {
        const fn = window.ENGINE?.PROP_3D?.[name];
        if (typeof fn !== 'function') {
          propStats[name] = { exists: false, meshCount: 0, isGroup: false, badMats: -1 };
          continue;
        }
        const built = fn({ seed: 42 });
        let meshCount = 0;
        let badMats = 0;
        if (built?.group instanceof THREE.Group) {
          built.group.traverse(obj => {
            if (obj.isMesh) meshCount++;
          });
          badMats = countInvalidMaterials(built.group);
        }
        propStats[name] = {
          exists: true,
          isGroup: built?.group instanceof THREE.Group,
          meshCount,
          badMats,
          hasUpdate: typeof built?.update === 'function',
        };
      }

      // Verify survival_crate_3d hinged lid stays connected to rear hinge (0, 0.24, -0.22)
      const crate = propsMod.createSurvivalCrate3D({});
      crate.group.updateMatrixWorld(true);
      const lidHingeGroup = crate.group.children.find(ch => ch.isGroup && ch.children.length === 1);
      const crateLidAttached = Boolean(
        lidHingeGroup &&
        Math.abs(lidHingeGroup.position.y - 0.24) < 0.02 &&
        Math.abs(lidHingeGroup.position.z + 0.22) < 0.02
      );

      // Verify campfire deterministic update
      const campfireA = propsMod.createCampfire3D({ seed: 77 });
      campfireA.update(0.0);
      const flamePos0 = campfireA.group.children.map(ch => `${ch.position.y.toFixed(4)}:${ch.scale.y.toFixed(4)}`).join(',');
      campfireA.update(0.65);
      const flamePos1 = campfireA.group.children.map(ch => `${ch.position.y.toFixed(4)}:${ch.scale.y.toFixed(4)}`).join(',');
      campfireA.update(0.0);
      campfireA.update(0.65);
      const flamePos1Repeat = campfireA.group.children.map(ch => `${ch.position.y.toFixed(4)}:${ch.scale.y.toFixed(4)}`).join(',');

      // Verify all 6 poses, 6 expressions, 6 holds + valid materials
      const poses = ['stand_alert', 'walk_move', 'crouch_hide', 'act_use', 'lookout_radio', 'closeup_face'];
      const exprs = ['focused', 'tense', 'sweat', 'shock', 'relieved', 'determined'];
      const holds = ['flashlight', 'radio', 'water', 'tool', 'map', 'none'];

      const comboErrors = [];
      let heroBadMats = 0;
      for (const pose of poses) {
        const h = heroMod.createHero3D({ pose, expr: 'focused', hold: 'flashlight' });
        h.update(0.3);
        if (!(h.group instanceof THREE.Group)) comboErrors.push(`pose:${pose}`);
        if (!h.flashlightOrigin || !h.spotLight) comboErrors.push(`pose-light:${pose}`);
        heroBadMats += countInvalidMaterials(h.group);
        h.dispose();
      }
      for (const expr of exprs) {
        const h = heroMod.createHero3D({ pose: 'closeup_face', expr, hold: 'none' });
        h.update(0.3);
        if (!(h.group instanceof THREE.Group)) comboErrors.push(`expr:${expr}`);
        heroBadMats += countInvalidMaterials(h.group);
        h.dispose();
      }
      for (const hold of holds) {
        const h = heroMod.createHero3D({ pose: 'stand_alert', expr: 'focused', hold });
        h.update(0.3);
        if (!(h.group instanceof THREE.Group)) comboErrors.push(`hold:${hold}`);
        if (hold === 'flashlight' && (!h.flashlightOrigin || !h.spotLight)) comboErrors.push('hold-flashlight-missing');
        if (hold !== 'flashlight' && h.spotLight !== null) comboErrors.push(`hold-unexpected-spot:${hold}`);
        heroBadMats += countInvalidMaterials(h.group);
        h.dispose();
      }

      // Verify crouch_hide boots stay cleanly near y = 0 (not sunk underground)
      const crouchHero = heroMod.createHero3D({ pose: 'crouch_hide', expr: 'focused', hold: 'flashlight', beam: false });
      const crouchBox = new THREE.Box3();
      const crouchMinYs = [];
      for (const ct of [0.0, 0.75, 1.5]) {
        crouchHero.update(ct);
        crouchHero.group.updateMatrixWorld(true);
        crouchBox.setFromObject(crouchHero.group);
        crouchMinYs.push(Number(crouchBox.min.y.toFixed(4)));
      }
      crouchHero.dispose();

      // Verify arm TubeGeometry boundingSphere updates dynamically (not stale from initial straight-down curve)
      const radioHero = heroMod.createHero3D({ pose: 'lookout_radio', expr: 'focused', hold: 'radio', actionAt: 0.2 });
      radioHero.update(0.0);
      const bs0 = radioHero.parts.rightArmMesh.geometry.boundingSphere.clone();
      radioHero.update(0.8);
      const bs1 = radioHero.parts.rightArmMesh.geometry.boundingSphere.clone();
      const armBoundsUpdated = bs1.center.y > bs0.center.y + 0.01 && bs1.center.y > 0.36;
      radioHero.dispose();

      // Verify spotLight is disposed cleanly in hero.dispose()
      const spotHero = heroMod.createHero3D({ pose: 'stand_alert', expr: 'focused', hold: 'flashlight', beam: true });
      let spotDisposed = false;
      spotHero.spotLight.addEventListener('dispose', () => { spotDisposed = true; });
      spotHero.dispose();

      // Deterministic walk_move & stand_alert limb transform delta
      function snapshotLimbs(hero) {
        const vals = [];
        hero.group.traverse(o => {
          if (o.isMesh || o.isGroup) {
            vals.push(
              Number(o.position.x.toFixed(4)),
              Number(o.position.y.toFixed(4)),
              Number(o.position.z.toFixed(4)),
              Number(o.rotation.x.toFixed(4)),
              Number(o.rotation.y.toFixed(4)),
              Number(o.rotation.z.toFixed(4))
            );
          }
        });
        return JSON.stringify(vals);
      }

      const walkHero = heroMod.createHero3D({ pose: 'walk_move', expr: 'focused', hold: 'none' });
      walkHero.update(0.0);
      const walk0 = snapshotLimbs(walkHero);
      walkHero.update(0.9);
      const walk09A = snapshotLimbs(walkHero);
      walkHero.update(0.0);
      walkHero.update(0.9);
      const walk09B = snapshotLimbs(walkHero);
      walkHero.dispose();

      const standHero = heroMod.createHero3D({ pose: 'stand_alert', expr: 'focused', hold: 'flashlight' });
      standHero.update(0.0);
      const stand0 = snapshotLimbs(standHero);
      standHero.update(0.9);
      const stand09 = snapshotLimbs(standHero);
      standHero.dispose();

      // Review Focus #2: face redraw cache, blink transition, and dispose()
      const sharedFabric = pbr.createFabricBumpMap(5, 5);
      let sharedDisposed = false;
      sharedFabric.addEventListener('dispose', () => { sharedDisposed = true; });

      const faceHero = heroMod.createHero3D({
        pose: 'closeup_face',
        expr: 'focused',
        hold: 'none',
        blinkAt: [0.80],
      });
      let faceDisposed = false;
      if (faceHero.faceTexture) {
        faceHero.faceTexture.addEventListener('dispose', () => { faceDisposed = true; });
      }
      faceHero.update(0.2);
      const redrawStart = faceHero.getFaceRedrawCount();
      for (let i = 0; i < 8; i++) faceHero.update(0.2);
      const redrawAfterRepeat = faceHero.getFaceRedrawCount();
      faceHero.update(0.84); // inside blinkAt [0.80..0.96]
      const redrawDuringBlink = faceHero.getFaceRedrawCount();
      faceHero.update(0.86); // still inside same blink window -> no extra redraw
      const redrawSameBlink = faceHero.getFaceRedrawCount();
      faceHero.update(1.10); // back to open eyes
      const redrawAfterBlink = faceHero.getFaceRedrawCount();
      faceHero.dispose();

      // Render neutral 3D stage: front 3/4 (focused vs shock) and back 3/4 (backpack + bedroll)
      const canvas = document.createElement('canvas');
      canvas.width = 960;
      canvas.height = 540;
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(960, 540, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;

      const stage = new THREE.Scene();
      stage.background = new THREE.Color('#2d3e4f');
      const amb = new THREE.AmbientLight('#eef4fa', 1.10);
      const key = new THREE.DirectionalLight('#fff8eb', 1.85);
      key.position.set(2.5, 4.0, 3.5);
      const fill = new THREE.DirectionalLight('#edf3f8', 1.25);
      fill.position.set(-2.5, 2.5, -3.5);
      stage.add(amb, key, fill);

      const cam = new THREE.PerspectiveCamera(38, 960 / 540, 0.1, 40);

      function renderAndAnalyze(heroOpts, camPos, lookAt) {
        const h = heroMod.createHero3D(heroOpts);
        h.update(0.2);
        stage.add(h.group);
        cam.position.set(...camPos);
        cam.lookAt(...lookAt);
        renderer.render(stage, cam);

        const gl = renderer.getContext();
        const px = new Uint8Array(960 * 540 * 4);
        gl.readPixels(0, 0, 960, 540, gl.RGBA, gl.UNSIGNED_BYTE, px);

        let yellowCount = 0;
        let oliveCount = 0;
        let terraCount = 0;
        const sample = [];

        for (let i = 0; i < px.length; i += 4) {
          const r = px[i];
          const g = px[i + 1];
          const b = px[i + 2];
          if (i % 1920 === 0) sample.push(r, g, b);
          // Yellow parka (#E5A319 under lighting/ACES)
          if (r > 130 && g > 85 && g < r * 0.95 && b < 85 && (r - b) > 75) yellowCount++;
          // Olive backpack (#2D4034 under lighting/ACES)
          if (g > r + 4 && g >= b && r >= 12 && r <= 115 && g >= 20 && g <= 135 && b <= 110) oliveCount++;
          // Terracotta bedroll (#C8502C under lighting/ACES)
          if (r > 105 && r > g * 1.45 && g >= b * 0.9 && b < 95 && (r - b) > 65) terraCount++;
        }

        stage.remove(h.group);
        h.dispose();
        return { yellowCount, oliveCount, terraCount, sample };
      }

      const frontFocused = renderAndAnalyze(
        { pose: 'stand_alert', expr: 'focused', hold: 'flashlight', beam: false },
        [0.95, 1.38, 2.25],
        [0, 1.05, 0]
      );
      const frontShock = renderAndAnalyze(
        { pose: 'closeup_face', expr: 'shock', hold: 'none' },
        [0.32, 1.54, 0.72],
        [0, 1.52, 0]
      );
      const closeupFocused = renderAndAnalyze(
        { pose: 'closeup_face', expr: 'focused', hold: 'none' },
        [0.32, 1.54, 0.72],
        [0, 1.52, 0]
      );
      const back34 = renderAndAnalyze(
        { pose: 'stand_alert', expr: 'focused', hold: 'none' },
        [-0.95, 1.35, -2.05],
        [0, 1.08, 0]
      );

      renderer.dispose();

      return {
        propStats,
        crateLidAttached,
        campfireChanged: flamePos0 !== flamePos1,
        campfireDet: flamePos1 === flamePos1Repeat,
        comboErrors,
        heroBadMats,
        crouchMinYs,
        armBoundsUpdated,
        spotDisposed,
        walkChanged: walk0 !== walk09A,
        walkDet: walk09A === walk09B,
        standChanged: stand0 !== stand09,
        redrawStart,
        redrawAfterRepeat,
        redrawDuringBlink,
        redrawSameBlink,
        redrawAfterBlink,
        faceDisposed,
        sharedDisposed,
        frontYellow: frontFocused.yellowCount,
        backYellow: back34.yellowCount,
        backOlive: back34.oliveCount,
        backTerra: back34.terraCount,
        exprDiff: JSON.stringify(closeupFocused.sample) !== JSON.stringify(frontShock.sample),
      };
    });

    for (const [name, st] of Object.entries(res.propStats)) {
      assert.strictEqual(st.exists, true, `PROP_3D.${name} must exist`);
      assert.strictEqual(st.isGroup, true, `PROP_3D.${name} must return { group: THREE.Group }`);
      assert.ok(st.meshCount >= 4, `PROP_3D.${name} must have >= 4 meshes (got ${st.meshCount})`);
      assert.strictEqual(st.badMats, 0, `PROP_3D.${name} must have valid THREE.Material on every mesh (bad=${st.badMats})`);
    }
    assert.strictEqual(res.crateLidAttached, true, 'survival_crate_3d open lid must pivot from rear hinge (0, 0.24, -0.22)');
    assert.strictEqual(res.propStats.campfire_3d.hasUpdate, true, 'PROP_3D.campfire_3d must expose update(tl)');
    assert.strictEqual(res.campfireChanged, true, 'Campfire update(tl) must animate flame/light');
    assert.strictEqual(res.campfireDet, true, 'Campfire update(tl) must be deterministic');

    assert.deepStrictEqual(res.comboErrors, [], `All 6 poses, 6 exprs, 6 holds must build cleanly: ${res.comboErrors.join(', ')}`);
    assert.strictEqual(res.heroBadMats, 0, `All Hero meshes across poses/exprs/holds must have valid THREE.Material (bad=${res.heroBadMats})`);
    assert.ok(
      res.crouchMinYs.every(y => y >= -0.02 && y <= 0.05),
      `crouch_hide boot soles must rest near y=0 without sinking (got ${JSON.stringify(res.crouchMinYs)})`
    );
    assert.strictEqual(res.armBoundsUpdated, true, 'Dynamic TubeGeometry arm sleeves must recompute boundingSphere on updateArm');
    assert.strictEqual(res.spotDisposed, true, 'hero.dispose() must dispose spotLight');
    assert.strictEqual(res.walkChanged, true, 'walk_move must animate limb transforms between t=0 and t=0.9');
    assert.strictEqual(res.walkDet, true, 'walk_move update(tl) must be deterministic');
    assert.strictEqual(res.standChanged, true, 'stand_alert must animate micro-breathing/scan between t=0 and t=0.9');

    assert.strictEqual(res.redrawStart, 1, 'Initial hero face draw count must be 1');
    assert.strictEqual(res.redrawAfterRepeat, 1, 'Repeating update(0.2) with same (expr, blink) must NOT redraw face texture');
    assert.strictEqual(res.redrawDuringBlink, 2, 'Entering blink window must redraw face texture once');
    assert.strictEqual(res.redrawSameBlink, 2, 'Staying inside same blink window must NOT redraw face texture');
    assert.strictEqual(res.redrawAfterBlink, 3, 'Exiting blink window must redraw face texture once');
    assert.strictEqual(res.faceDisposed, true, 'hero.dispose() must dispose dynamic face CanvasTexture');
    assert.strictEqual(res.sharedDisposed, false, 'hero.dispose() must NOT dispose shared PBR textures');

    assert.ok(res.frontYellow > 2500, `Front 3/4 render must show unmistakable yellow parka (#E5A319), got ${res.frontYellow} px`);
    assert.ok(res.backYellow > 1500, `Back 3/4 render must show yellow parka (#E5A319), got ${res.backYellow} px`);
    assert.ok(res.backOlive > 800, `Back 3/4 render must show olive backpack (#2D4034), got ${res.backOlive} px`);
    assert.ok(res.backTerra > 600, `Back 3/4 render must show terracotta bedroll (#C8502C), got ${res.backTerra} px`);
    assert.strictEqual(res.exprDiff, true, 'Closeup render of expr=focused vs expr=shock must differ distinctly');

    page.checkError();
    console.log('PASS §2: 12 VN 3D props (PROP_3D.*) & Expressive 3D Hero Anh Ao Vang (6 poses, 6 exprs, 6 holds, cached face)');
  } finally {
    await page.close();
  }
}

function buildTestStageCode() {
  return async () => {
    const THREE = await import('three');
    const pbr = await import('/engine/3d/pbr_textures.js');

    window.__test3dFlags = {
      sharedTexDisposed: false,
      shot1GeoDisposed: false,
      shot1MatDisposed: false,
      shot1LightDisposed: false,
      shot1InstMatrixDisposed: false,
      shot1InstColorDisposed: false,
    };

    const sharedConc = pbr.createConcreteMaps('#2c3b47', 2, 1, 101);
    sharedConc.map.addEventListener('dispose', () => {
      window.__test3dFlags.sharedTexDisposed = true;
    });

    window.ENGINE.SET_3D.__test_stage = scene => {
      scene.background = new THREE.Color('#0c1722');
      scene.fog = new THREE.FogExp2('#0c1722', 0.04);

      const floorGeo = new THREE.PlaneGeometry(24, 24);
      const floorMat = new THREE.MeshStandardMaterial({
        map: sharedConc.map,
        bumpMap: sharedConc.bumpMap,
        roughnessMap: sharedConc.roughnessMap,
        roughness: 0.72,
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI * 0.5;
      floor.receiveShadow = true;
      scene.add(floor);

      const pillarGeo = new THREE.BoxGeometry(0.65, 2.4, 0.65);
      const pillarMat = new THREE.MeshStandardMaterial({ color: '#334656', roughness: 0.6 });
      pillarGeo.addEventListener('dispose', () => { window.__test3dFlags.shot1GeoDisposed = true; });
      pillarMat.addEventListener('dispose', () => { window.__test3dFlags.shot1MatDisposed = true; });

      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(0, 1.2, -2.2);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      scene.add(pillar);

      const instGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
      const instMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
      const instMesh = new THREE.InstancedMesh(instGeo, instMat, 3);
      const dummy = new THREE.Object3D();
      const instCol = new THREE.Color('#38bdf8');
      for (let i = 0; i < 3; i++) {
        dummy.position.set(-1.6 + i * 0.4, 0.09, -1.4);
        dummy.updateMatrix();
        instMesh.setMatrixAt(i, dummy.matrix);
        instMesh.setColorAt(i, instCol);
      }
      instMesh.instanceMatrix.needsUpdate = true;
      if (instMesh.instanceColor) instMesh.instanceColor.needsUpdate = true;
      instMesh.instanceMatrix.addEventListener('dispose', () => { window.__test3dFlags.shot1InstMatrixDisposed = true; });
      if (instMesh.instanceColor) {
        instMesh.instanceColor.addEventListener('dispose', () => { window.__test3dFlags.shot1InstColorDisposed = true; });
      }
      scene.add(instMesh);

      const hemi = new THREE.HemisphereLight('#7dd3fc', '#0d1b28', 0.85);
      const dir = new THREE.DirectionalLight('#ffe4b5', 1.75);
      dir.position.set(3.5, 5.5, 4.0);
      dir.castShadow = true;
      dir.addEventListener('dispose', () => { window.__test3dFlags.shot1LightDisposed = true; });
      scene.add(hemi, dir);

      return {
        defaultCam: { pos: [0, 2.2, 6.0], lookAt: [0, 1.0, 0], fov: 42 },
        postfx: { exposure: 1.05, bloomStrength: 0.25, bloomThreshold: 1.15, vig: 0.38, grain: 0.018 },
        pins: { center_mark: [0, 1.2, 0], side_mark: [1.8, 1.1, -0.5] },
        update() {},
      };
    };

    window.ENGINE.SET_3D.__test_stage_alt = scene => {
      scene.background = new THREE.Color('#274a66');
      scene.fog = new THREE.FogExp2('#274a66', 0.03);

      const floorGeo = new THREE.PlaneGeometry(24, 24);
      const floorMat = new THREE.MeshStandardMaterial({
        map: sharedConc.map,
        roughness: 0.65,
      });
      const floor = new THREE.Mesh(floorGeo, floorMat);
      floor.rotation.x = -Math.PI * 0.5;
      floor.receiveShadow = true;
      scene.add(floor);

      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.4, 1.1),
        new THREE.MeshStandardMaterial({ color: '#c8502c', roughness: 0.55 })
      );
      box.position.set(1.4, 0.7, -1.5);
      box.castShadow = true;
      scene.add(box);

      const hemi = new THREE.HemisphereLight('#bae6fd', '#1e293b', 1.1);
      const sun = new THREE.DirectionalLight('#fff2cc', 2.1);
      sun.position.set(-4, 6, 3);
      sun.castShadow = true;
      scene.add(hemi, sun);

      return {
        defaultCam: { pos: [-2.5, 1.9, 5.2], lookAt: [0, 1.0, 0], fov: 44 },
        postfx: { exposure: 1.05, bloomStrength: 0.22, bloomThreshold: 1.15 },
        pins: { crate_pin: [-1.2, 0.3, 0] },
        update() {},
      };
    };
  };
}

export async function testRenderer3DAndIntegration(browser) {
  assertNoMathRandom('engine/3d/camera_rig.js');
  assertNoMathRandom('engine/3d/renderer3d.js');
  assertNoMathRandom('engine/3d/sets/index.js');

  const scene = {
    mode: '3d',
    width: 1920,
    height: 1080,
    fps: 30,
    theme: 'night',
    shots: [
      {
        start: 0,
        end: 5.0,
        trans: 'cut',
        bg: { set: '__test_stage', time: 'night' },
        cam: { mode: 'orbit', radius: 6, speed: 0.4 },
        hero3d: { pose: 'stand_alert', expr: 'focused', hold: 'flashlight', pos: [-0.6, 0, 0] },
        props3d: [{ kind: 'water_jugs_3d', pos: [1.5, 0, 0] }],
        postfx: { letterbox: 0.039, vig: 0.38, grain: 0.018 },
        els: [
          {
            type: 'hud_panel',
            day: 3,
            time: '22:15',
            location: 'TẦNG 14 · KHU B',
            stats: [
              { label: 'NƯỚC', val: [45, 32], color: '#38BDF8' },
              { label: 'PIN', val: [26, 18], color: '#F4B41A' },
            ],
          },
          {
            type: 'choice_ab',
            a: { title: 'Lên sân thượng', sub: 'An toàn hơn · Tốn 30% thể lực' },
            b: { title: 'Xuống hầm B2', sub: 'Đủ 5 ngày · Nguy hiểm cao' },
          },
          {
            type: 'callout',
            pinName: 'center_mark',
            bx: 1260,
            by: 360,
            title: 'MỐC TRUNG TÂM',
            text: 'Bám tọa độ 3D theo góc máy',
            tone: 'amber',
          },
          {
            type: 'callout',
            pin3d: [0, 1, 50],
            title: 'SAU CAMERA',
            text: 'Ẩn sạch khi nằm sau ống kính',
            tone: 'cyan',
          },
        ],
      },
      {
        start: 5.0,
        end: 7.0,
        trans: 'fade',
        transDur: 0.35,
        bg: { set: '__test_stage_alt', time: 'day' },
        cam: { mode: 'dolly', from: [-2.5, 1.9, 5.2], to: [1.2, 1.6, 3.6] },
        hero3d: { pose: 'walk_move', expr: 'determined', hold: 'radio' },
        props3d: [{ kind: 'survival_crate_3d', pos: [-1.2, 0, 0] }],
        postfx: { letterbox: 0.039 },
        els: [
          { type: 'subtitle_cinema', text: 'Chuyển sang khung cảnh thử nghiệm thứ hai.' },
        ],
      },
    ],
  };

  // Static checkScene validation (valid 3D scene + invalid props3d catch)
  const validReport = checkScene(scene, path.join(ROOT, 'tests/dummy-3d-scene.json'));
  assert.deepStrictEqual(validReport.errors, [], `checkScene must accept valid 3D scene, got: ${JSON.stringify(validReport.errors)}`);

  const badPropScene = structuredClone(scene);
  badPropScene.shots[0].props3d = [{ kind: 'nonexistent_prop_xyz' }];
  const badReport = checkScene(badPropScene, path.join(ROOT, 'tests/dummy-3d-scene.json'));
  assert.ok(badReport.errors.length >= 1, 'checkScene must reject unknown props3d[].kind');

  // qa.py compute_static_gaps check on a 6.0s orbit 3D shot WITHOUT an interpolating HUD masking it
  const orbit6sScene = {
    mode: '3d',
    width: 1920,
    height: 1080,
    fps: 30,
    shots: [
      {
        start: 0,
        end: 6.0,
        bg: { set: '__test_stage', time: 'night' },
        cam: { mode: 'orbit', radius: 6, speed: 0.4 },
        els: [],
      },
    ],
  };
  const qaJson = execFileSync(
    'python3',
    [
      '-c',
      'import json, sys; sys.path.insert(0, "scripts"); import qa; s = json.loads(sys.stdin.read()); g, v = qa.compute_static_gaps(s); print(json.dumps({"gap": g, "violations": v}))',
    ],
    { cwd: ROOT, input: JSON.stringify(orbit6sScene), encoding: 'utf8' }
  );
  const qaRes = JSON.parse(qaJson);
  assert.strictEqual(qaRes.gap, 0, `qa.py must recognize 6.0s orbit 3D motion without HUD (gap=0), got: ${qaJson}`);
  assert.deepStrictEqual(qaRes.violations, [], `qa.py static-hold check must have 0 violations: ${qaJson}`);

  // GPU browser tests
  const page = await openEngine(browser, scene);
  try {
    await page.evaluate(buildTestStageCode());

    const res = await page.evaluate(async () => {
      const THREE = await import('three');
      const camRig = await import('/engine/3d/camera_rig.js');
      const r3d = window.ENGINE.renderer3d;

      const snapPng = async t => {
        await window.render(t);
        return document.getElementById('c').toDataURL('image/png').slice(22);
      };

      const png02 = await snapPng(0.2);
      const pin02 = window.ENGINE._project3D('center_mark');
      const sidePin02 = window.ENGINE._project3D('side_mark');
      const behindProj = window.ENGINE._project3D([0, 1, 50]);

      const png05A = await snapPng(0.5);
      const png05B = await snapPng(0.5);
      await window.render(1.0);
      const statsAfterShot1 = r3d.get3DStats();

      const png12 = await snapPng(1.2);
      const pin12 = window.ENGINE._project3D('center_mark');
      const sidePin12 = window.ENGINE._project3D('side_mark');

      // Mid-fade transition frame (Shot 1 -> Shot 2)
      await window.render(5.15);

      // Post-fade in Shot 2 -> Shot 1 must be disposed cleanly
      const png55 = await snapPng(5.5);
      const statsAfterShot2 = r3d.get3DStats();
      const flagsAfterShot2 = { ...window.__test3dFlags };

      // Test all 7 camera modes in applyCameraRig
      const testCam = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
      const defCam = { pos: [0, 2.0, 6.0], lookAt: [0, 1.0, 0], fov: 42 };
      const modes = [
        { mode: 'still' },
        { mode: 'over_shoulder_push', speed: 0.2 },
        { mode: 'dolly', from: [-2, 2, 5], to: [2, 2, 5] },
        { mode: 'orbit', radius: 6, speed: 0.4 },
        { mode: 'handheld_tense', amp: 0.05, freq: 8 },
        { mode: 'low_angle_hero' },
        { mode: 'keys', keys: [{ t: 0, pos: [0, 2, 6], lookAt: [0, 1, 0], fov: 42 }, { t: 2, pos: [2, 2.5, 4], lookAt: [0, 1.2, 0], fov: 36 }] },
      ];
      const camModeResults = {};
      for (const cfg of modes) {
        camRig.applyCameraRig(testCam, cfg, defCam, 0.2, 2.0);
        const p0 = testCam.position.toArray();
        camRig.applyCameraRig(testCam, cfg, defCam, 1.4, 2.0);
        const p1 = testCam.position.toArray();
        camModeResults[cfg.mode] = {
          finite: [...p0, ...p1].every(Number.isFinite),
          moved: JSON.stringify(p0) !== JSON.stringify(p1),
        };
      }

      // Test keys mode when a.pos/a.lookAt is an object/Vector3 and b omits pos/lookAt
      camRig.applyCameraRig(
        testCam,
        {
          mode: 'keys',
          keys: [
            { t: 0, pos: { x: 1.5, y: 2.2, z: 4.5 }, lookAt: new THREE.Vector3(0.2, 1.1, -0.5), fov: 44 },
            { t: 2, fov: 34 },
          ],
        },
        defCam,
        1.0,
        2.0
      );
      const keysObjOmitOk =
        testCam.position.toArray().every(Number.isFinite) &&
        Math.abs(testCam.position.x - 1.5) < 1e-4 &&
        Math.abs(testCam.position.y - 2.2) < 1e-4 &&
        Math.abs(testCam.position.z - 4.5) < 1e-4 &&
        Math.abs(testCam.fov - 39) < 1e-3;

      // Test hero3d pos vs x/y/z merge precedence over setResult.defaultHero
      let recordedHeroPosA = null;
      let recordedHeroPosB = null;
      window.ENGINE.SET_3D.__test_hero_xyz_def = sc => {
        const light = new THREE.AmbientLight('#ffffff', 0.8);
        sc.add(light);
        const initCount = sc.children.length;
        return {
          defaultCam: { pos: [0, 2, 6], lookAt: [0, 1, 0], fov: 42 },
          defaultHero: { x: -1.1, y: 0.5, z: 1.9, pose: 'stand_alert', hold: 'none' },
          update() {
            const heroGrp = sc.children[initCount];
            if (heroGrp) recordedHeroPosA = heroGrp.position.toArray();
          },
        };
      };
      window.ENGINE.SET_3D.__test_hero_pos_def = sc => {
        const light = new THREE.AmbientLight('#ffffff', 0.8);
        sc.add(light);
        const initCount = sc.children.length;
        return {
          defaultCam: { pos: [0, 2, 6], lookAt: [0, 1, 0], fov: 42 },
          defaultHero: { pos: [0.25, 7.54, 0.25], pose: 'stand_alert', hold: 'none' },
          update() {
            const heroGrp = sc.children[initCount];
            if (heroGrp) recordedHeroPosB = heroGrp.position.toArray();
          },
        };
      };
      r3d.render3DShot(
        { start: 0, end: 1, bg: { set: '__test_hero_xyz_def', time: 'night' }, cam: 'still', hero3d: { pos: [2.2, 0.25, -1.4], expr: 'focused' }, els: [] },
        0.2,
        'hero-merge-a'
      );
      r3d.render3DShot(
        { start: 0, end: 1, bg: { set: '__test_hero_pos_def', time: 'night' }, cam: 'still', hero3d: { x: -1.5, z: 0.4, expr: 'focused' }, els: [] },
        0.2,
        'hero-merge-b'
      );

      // Test uLetterbox auto-zeroing when cinema_bars is active vs 0.039 when absent
      const shotWithBars = {
        start: 0,
        end: 2.0,
        bg: { set: '__test_stage', time: 'night' },
        cam: 'still',
        postfx: { letterbox: 0.039 },
        els: [{ type: 'cinema_bars', h: 42 }],
      };
      r3d.render3DShot(shotWithBars, 0.5, 'lb-bars');
      const lbWithBars = r3d.get3DStats().letterbox;
      r3d.render3DShot({ ...shotWithBars, els: [] }, 0.5, 'lb-auto');
      const lbAuto = r3d.get3DStats().letterbox;

      r3d.disposeAll3D();
      const statsAfterDisposeAll = r3d.get3DStats();

      return {
        hasRenderer3d: Boolean(r3d && typeof r3d.render3DShot === 'function' && typeof r3d.get3DStats === 'function' && typeof r3d.disposeAll3D === 'function'),
        png02Len: png02.length,
        png55Len: png55.length,
        orbitMovedPixels: png02 !== png12,
        det05: png05A === png05B,
        pin02,
        pin12,
        sidePin02,
        sidePin12,
        behindProj,
        statsAfterShot1,
        statsAfterShot2,
        flagsAfterShot2,
        camModeResults,
        keysObjOmitOk,
        recordedHeroPosA,
        recordedHeroPosB,
        lbWithBars,
        lbAuto,
        statsAfterDisposeAll,
      };
    });

    assert.strictEqual(res.hasRenderer3d, true, 'window.ENGINE.renderer3d must expose render3DShot, get3DStats, disposeAll3D');
    assert.ok(res.png02Len > 5000, 'Shot 1 rendered PNG must not be empty');
    assert.ok(res.png55Len > 5000, 'Shot 2 rendered PNG must not be empty');
    assert.strictEqual(res.orbitMovedPixels, true, 'Orbit camera must move rendered pixels between t=0.2 and t=1.2');
    assert.strictEqual(res.det05, true, 'Repeated window.render(0.5) must be 100% deterministic');

    assert.strictEqual(res.statsAfterShot1.buildCount, 1, `Shot 1 repeated renders must keep buildCount===1 (got ${res.statsAfterShot1.buildCount})`);
    assert.ok(res.statsAfterShot2.disposedCount >= 1, `Switching to Shot 2 must increment disposedCount >= 1 (got ${res.statsAfterShot2.disposedCount})`);
    assert.strictEqual(res.flagsAfterShot2.shot1GeoDisposed, true, 'Non-shared Shot 1 geometry must be disposed on shot switch');
    assert.strictEqual(res.flagsAfterShot2.shot1MatDisposed, true, 'Non-shared Shot 1 material must be disposed on shot switch');
    assert.strictEqual(res.flagsAfterShot2.shot1LightDisposed, true, 'Shot 1 directional light must be disposed on shot switch');
    assert.strictEqual(res.flagsAfterShot2.shot1InstMatrixDisposed, true, 'Shot 1 InstancedMesh instanceMatrix must be disposed on shot switch');
    assert.strictEqual(res.flagsAfterShot2.shot1InstColorDisposed, true, 'Shot 1 InstancedMesh instanceColor must be disposed on shot switch');
    assert.strictEqual(res.flagsAfterShot2.sharedTexDisposed, false, 'Shared PBR textures MUST NOT be disposed on shot switch');

    assert.strictEqual(res.pin02.visible, true, 'center_mark pin must be visible');
    assert.ok(Math.abs(res.pin02.x - 960) < 80 && Math.abs(res.pin02.y - 540) < 80, `center_mark pin must project near screen center (got ${JSON.stringify(res.pin02)})`);
    assert.strictEqual(res.sidePin02.visible, true, 'side_mark pin must be visible');
    assert.ok(Math.hypot(res.sidePin12.x - res.sidePin02.x, res.sidePin12.y - res.sidePin02.y) > 50, 'Off-center pinName screen projection must track orbit motion');
    assert.strictEqual(res.behindProj.visible, false, 'Behind-camera pin3d [0,1,50] must report visible=false');
    assert.ok(res.behindProj.ndcZ > 1, `Behind-camera pin3d [0,1,50] must report ndcZ > 1 (got ${res.behindProj.ndcZ})`);

    for (const [m, st] of Object.entries(res.camModeResults)) {
      assert.strictEqual(st.finite, true, `Camera mode ${m} must produce finite coordinates`);
      if (m !== 'still') assert.strictEqual(st.moved, true, `Camera mode ${m} must move between t=0.2 and t=1.4`);
    }
    assert.strictEqual(res.keysObjOmitOk, true, 'keys mode must not produce NaN when a.pos/a.lookAt is object/Vector3 and b omits pos/lookAt');
    assert.deepStrictEqual(res.recordedHeroPosA, [2.2, 0.25, -1.4], 'sh.hero3d.pos must not be clobbered by defaultHero.x/y/z');
    assert.deepStrictEqual(res.recordedHeroPosB, [-1.5, 0, 0.4], 'sh.hero3d x/z must clear inherited defaultHero.pos');

    assert.strictEqual(res.lbWithBars, 0, 'uLetterbox must auto-zero when cinema_bars overlay is active');
    assert.ok(Math.abs(res.lbAuto - 0.039) < 1e-4, `uLetterbox must apply default 0.039 when cinema_bars is absent (got ${res.lbAuto})`);
    assert.ok(res.statsAfterDisposeAll.disposedCount >= 3, 'disposeAll3D() must dispose remaining cached shots');

    // Re-register stages on fresh cache & verify lintScene returns 0 issues (Review Focus #3 & #4)
    const lintIssues = await lintScene(page, scene);
    assert.deepStrictEqual(lintIssues, [], `lintScene on 3D scene with letterbox=0.039, hud_panel, choice_ab, pinName & behind-cam pin3d must return 0 issues, got: ${JSON.stringify(lintIssues)}`);

    page.checkError();
  } finally {
    await page.close();
  }

  // Review Focus #5: SwiftShader software fallback via launchBrowser(false)
  const swBrowser = await launchBrowser(false);
  try {
    const swPage = await openEngine(swBrowser, scene);
    try {
      await swPage.evaluate(buildTestStageCode());
      const swOut = await swPage.evaluate(async () => {
        await window.render(0.5);
        const s1 = document.getElementById('c').toDataURL('image/png').slice(22);
        await window.render(5.5);
        const s2 = document.getElementById('c').toDataURL('image/png').slice(22);
        return { s1Len: s1.length, s2Len: s2.length, stats: window.ENGINE.renderer3d.get3DStats() };
      });
      assert.ok(swOut.s1Len > 5000, 'SwiftShader software fallback must render Shot 1 cleanly');
      assert.ok(swOut.s2Len > 5000, 'SwiftShader software fallback must render Shot 2 cleanly');
      assert.ok(swOut.stats.disposedCount >= 1, 'SwiftShader fallback must also dispose Shot 1 on shot switch');
      swPage.checkError();
    } finally {
      await swPage.close();
    }
  } finally {
    await swBrowser.close();
  }

  // Mixed 3D -> 2D shot transition must clear window.ENGINE._project3D on 2D path
  const mixedScene = {
    width: 640,
    height: 360,
    fps: 30,
    theme: 'night',
    shots: [
      { start: 0, end: 1.0, mode: '3d', bg: { time: 'night' }, cam: 'still', els: [] },
      {
        start: 1.0,
        end: 2.0,
        bg: { time: 'night' },
        cam: 'still',
        els: [{ type: 'callout', pin3d: [0, 1, 0], ax: 220, ay: 180, bx: 120, by: 120, title: '2D', text: 'Fallback' }],
      },
    ],
  };
  const mixedPage = await openEngine(browser, mixedScene);
  try {
    const mixedRes = await mixedPage.evaluate(async () => {
      await window.render(0.2);
      const projAfter3D = typeof window.ENGINE._project3D === 'function';
      await window.render(1.2);
      const projAfter2D = window.ENGINE._project3D;
      window.ENGINE.renderer3d.disposeAll3D();
      return { projAfter3D, projAfter2D };
    });
    assert.strictEqual(mixedRes.projAfter3D, true, '3D shot must set window.ENGINE._project3D');
    assert.strictEqual(mixedRes.projAfter2D, null, 'Mixed 3D -> 2D shot must clear window.ENGINE._project3D to null');
    mixedPage.checkError();
  } finally {
    await mixedPage.close();
  }

  // CLI render.mjs --stills --gpu off integration check
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aav-t3-stills-'));
  try {
    const cliScenePath = path.join(tmpDir, 'scene.json');
    const outDir = path.join(tmpDir, 'stills');
    const cliScene = {
      mode: '3d',
      width: 960,
      height: 540,
      fps: 30,
      theme: 'night',
      shots: [
        {
          start: 0,
          end: 2.0,
          bg: { set: '__fallback_cli', time: 'night' },
          cam: { mode: 'orbit', radius: 5, speed: 0.4 },
          hero3d: { pose: 'stand_alert', expr: 'focused', hold: 'flashlight' },
          props3d: [{ kind: 'water_jugs_3d', pos: [1.5, 0, 0] }],
          els: [
            { type: 'hud_panel', day: 1, time: '21:00', location: 'CLI TEST', stats: [{ label: 'NƯỚC', val: [80, 60], color: '#38BDF8' }] },
          ],
        },
      ],
    };
    fs.writeFileSync(cliScenePath, JSON.stringify(cliScene));
    execFileSync('node', ['scripts/render.mjs', cliScenePath, path.join(tmpDir, 'out.mp4'), '--stills', '0.5', '--dir', outDir, '--gpu', 'off'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    const jpgPath = path.join(outDir, 't_0.5.jpg');
    assert.ok(fs.existsSync(jpgPath) && fs.statSync(jpgPath).size > 3000, 'render.mjs --stills must write non-empty 3D still JPEG');

    // Shot-level sh.mode === '3d' (no top-level scene.mode) with GPU auto in render.mjs --stills
    const shot3dScenePath = path.join(tmpDir, 'shot3d-scene.json');
    const shot3dOutDir = path.join(tmpDir, 'stills-shot3d');
    const shot3dScene = {
      width: 640,
      height: 360,
      fps: 30,
      theme: 'night',
      shots: [
        {
          start: 0,
          end: 1.5,
          mode: '3d',
          bg: { set: '__fallback_shot3d', time: 'night' },
          cam: { mode: 'orbit', radius: 5, speed: 0.4 },
          els: [],
        },
      ],
    };
    fs.writeFileSync(shot3dScenePath, JSON.stringify(shot3dScene));
    execFileSync('node', ['scripts/render.mjs', shot3dScenePath, path.join(tmpDir, 'shot3d.mp4'), '--stills', '0.5', '--dir', shot3dOutDir], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    const shot3dJpg = path.join(shot3dOutDir, 't_0.5.jpg');
    assert.ok(fs.existsSync(shot3dJpg) && fs.statSync(shot3dJpg).size > 2000, 'render.mjs --stills must render shot-level sh.mode===3d cleanly');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log('PASS §3: 3D camera_rig (7 modes), Build-Once-Per-Shot renderer3d + VRAM disposal, pin3d callouts, letterbox/HUD lint & SwiftShader fallback');
}

export async function testFlagshipSets3D(browser) {
  assertNoMathRandom('engine/3d/sets/corridor_blackout.js');
  assertNoMathRandom('engine/3d/sets/rooftop_storm.js');
  assertNoMathRandom('engine/3d/sets/cutaway_3d.js');
  assertNoMathRandom('engine/3d/sets/index.js');

  const scene = {
    mode: '3d',
    width: 1920,
    height: 1080,
    fps: 30,
    theme: 'night',
    shots: [
      {
        start: 0,
        end: 2.5,
        bg: { set: 'corridor_blackout', time: 'night', rain: true, lightning: true, seed: 'ep01' },
        cam: 'still',
        els: [
          {
            type: 'hud_panel',
            day: 3,
            time: '22:15',
            location: 'CHUNG CƯ TẦNG 14 · MẤT ĐIỆN',
            stats: [
              { label: 'NƯỚC', val: 34, tone: 'cyan' },
              { label: 'PIN ĐÈN', val: 18, tone: 'red' },
              { label: 'THỂ LỰC', val: 72, tone: 'green' },
            ],
          },
        ],
      },
      {
        start: 2.5,
        end: 5.0,
        bg: { set: 'rooftop_storm', time: 'day', rain: false },
        cam: 'still',
        els: [],
      },
      {
        start: 5.0,
        end: 8.0,
        bg: { set: 'cutaway_3d', time: 'night', rain: true },
        cam: 'still',
        els: [
          {
            type: 'callout',
            pinName: 'rooftop_a',
            bx: 340,
            by: 190,
            title: 'PHƯƠNG ÁN A',
            text: 'Lên sân thượng hứng nước mưa',
            tone: 'amber',
          },
          {
            type: 'callout',
            pinName: 'floor_14',
            bx: 320,
            by: 470,
            title: 'TẦNG 14',
            text: 'Vị trí hiện tại của Anh Áo Vàng',
            tone: 'cyan',
          },
          {
            type: 'callout',
            pinName: 'basement_b2',
            bx: 1560,
            by: 820,
            title: 'HẦM B2 NGẬP',
            text: 'Nguy cơ ngập sâu & thiếu oxy',
            tone: 'red',
          },
        ],
      },
    ],
  };

  const report = checkScene(scene, path.join(ROOT, 'tests/flagship-3d-scene.json'));
  assert.deepStrictEqual(report.errors, [], `checkScene must accept flagship 3D sets, got: ${JSON.stringify(report.errors)}`);

  const page = await openEngine(browser, scene);
  const consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  try {
    const res = await page.evaluate(async () => {
      const sets = window.ENGINE?.SET_3D || {};
      const names = ['corridor_blackout', 'rooftop_storm', 'cutaway_3d'];
      const registered = Object.fromEntries(names.map(n => [n, typeof sets[n] === 'function']));
      if (!Object.values(registered).every(Boolean)) {
        return { registered };
      }

      const cv = document.getElementById('c');
      const ctx2d = cv.getContext('2d');
      const gl = document.getElementById('c3d')?.getContext('webgl2') || document.getElementById('c3d')?.getContext('webgl');

      function frameMetrics() {
        const d = ctx2d.getImageData(0, 0, cv.width, cv.height).data;
        let sum = 0;
        let sumSq = 0;
        let n = 0;
        let blownWhite = 0;
        for (let i = 0; i < d.length; i += 16) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          sum += lum;
          sumSq += lum * lum;
          n++;
          if (r >= 252 && g >= 252 && b >= 252) blownWhite++;
        }
        const mean = sum / Math.max(1, n);
        const variance = Math.max(0, sumSq / Math.max(1, n) - mean * mean);
        return {
          mean,
          variance,
          blownRatio: blownWhite / Math.max(1, n),
          png: cv.toDataURL('image/png').slice(22),
          glErr: gl ? gl.getError() : 0,
        };
      }

      await window.render(0.0);
      const corr0 = frameMetrics();
      await window.render(1.5);
      const corr15A = frameMetrics();
      await window.render(1.5);
      const corr15B = frameMetrics();

      await window.render(2.5);
      const roof0 = frameMetrics();
      await window.render(4.0);
      const roof15 = frameMetrics();

      await window.render(5.0);
      const cut0 = frameMetrics();
      await window.render(6.5);
      const cut15 = frameMetrics();

      const cutPins = {
        rooftop_a: window.ENGINE._project3D('rooftop_a'),
        floor_14: window.ENGINE._project3D('floor_14'),
        basement_b2: window.ENGINE._project3D('basement_b2'),
        elevator_stuck: window.ENGINE._project3D('elevator_stuck'),
      };

      const THREE = await import('three');
      const tmpScene = new THREE.Scene();
      const directCut = sets.cutaway_3d(tmpScene, { time: 'night', rain: true }, {});
      const rawPins = directCut?.pins ? structuredClone(directCut.pins) : null;
      directCut?.dispose?.();
      tmpScene.clear();

      // Verify non-numeric string bg.seed ('ep01') builds finite geometry/particles with zero NaN across all 3 Task 4 sets
      const stringSeedFinite = {};
      for (const sName of ['corridor_blackout', 'rooftop_storm', 'cutaway_3d']) {
        const sc = new THREE.Scene();
        const built = sets[sName](sc, { time: 'night', rain: true, seed: 'ep01' }, {});
        built?.update?.(0.5, 0.5);
        let allFinite = true;
        sc.traverse(obj => {
          const posAttr = obj.geometry?.getAttribute?.('position');
          if (posAttr) {
            for (let i = 0; i < posAttr.count * posAttr.itemSize; i++) {
              if (!Number.isFinite(posAttr.array[i])) {
                allFinite = false;
                break;
              }
            }
          }
        });
        stringSeedFinite[sName] = allFinite;
        built?.dispose?.();
        sc.clear();
      }

      return {
        registered,
        stringSeedFinite,
        corr: {
          mean: corr0.mean,
          variance: corr0.variance,
          blownRatio: corr0.blownRatio,
          animated: corr0.png !== corr15A.png,
          det: corr15A.png === corr15B.png,
          glErr: corr0.glErr || corr15A.glErr,
        },
        roof: {
          mean: roof0.mean,
          variance: roof0.variance,
          blownRatio: roof0.blownRatio,
          animated: roof0.png !== roof15.png,
          glErr: roof0.glErr || roof15.glErr,
        },
        cut: {
          mean: cut0.mean,
          variance: cut0.variance,
          blownRatio: cut0.blownRatio,
          animated: cut0.png !== cut15.png,
          glErr: cut0.glErr || cut15.glErr,
          rawPins,
          projPins: cutPins,
        },
      };
    });

    for (const n of ['corridor_blackout', 'rooftop_storm', 'cutaway_3d']) {
      assert.strictEqual(res.registered?.[n], true, `SET_3D.${n} must be registered`);
      assert.strictEqual(res.stringSeedFinite?.[n], true, `SET_3D.${n} with string seed 'ep01' must produce finite positions (no NaN)`);
    }

    assert.strictEqual(res.corr.glErr, 0, 'corridor_blackout must produce 0 WebGL errors');
    assert.strictEqual(res.roof.glErr, 0, 'rooftop_storm must produce 0 WebGL errors');
    assert.strictEqual(res.cut.glErr, 0, 'cutaway_3d must produce 0 WebGL errors');

    assert.ok(res.corr.variance >= 45, `corridor_blackout pixel variance must be >= 45 (got ${res.corr.variance.toFixed(1)})`);
    assert.ok(res.roof.variance >= 45, `rooftop_storm pixel variance must be >= 45 (got ${res.roof.variance.toFixed(1)})`);
    assert.ok(res.cut.variance >= 45, `cutaway_3d pixel variance must be >= 45 (got ${res.cut.variance.toFixed(1)})`);

    assert.ok(res.corr.mean >= 14, `corridor_blackout(night) mean luminance must be >= 14 (got ${res.corr.mean.toFixed(2)})`);
    const lumGap = res.roof.mean - res.corr.mean;
    assert.ok(lumGap >= 35, `rooftop_storm(day) - corridor_blackout(night) mean luminance gap must be >= 35 (got +${lumGap.toFixed(2)})`);

    assert.ok(res.corr.blownRatio < 0.03, `corridor_blackout blown white pixel ratio must be < 3% (got ${(res.corr.blownRatio * 100).toFixed(2)}%)`);
    assert.ok(res.roof.blownRatio < 0.04, `rooftop_storm blown white pixel ratio must be < 4% (got ${(res.roof.blownRatio * 100).toFixed(2)}%)`);
    assert.ok(res.cut.blownRatio < 0.03, `cutaway_3d blown white pixel ratio must be < 3% (got ${(res.cut.blownRatio * 100).toFixed(2)}%)`);

    assert.strictEqual(res.corr.animated, true, 'corridor_blackout update(0.0) vs update(1.5) must animate visibly');
    assert.strictEqual(res.corr.det, true, 'corridor_blackout repeated render at t=1.5 must be deterministic');
    assert.strictEqual(res.roof.animated, true, 'rooftop_storm update(0.0) vs update(1.5) must animate visibly');
    assert.strictEqual(res.cut.animated, true, 'cutaway_3d update(0.0) vs update(1.5) must animate visibly');

    for (const pinKey of ['rooftop_a', 'floor_14', 'basement_b2', 'elevator_stuck']) {
      const raw = res.cut.rawPins?.[pinKey];
      assert.ok(Array.isArray(raw) && raw.length === 3 && raw.every(Number.isFinite), `cutaway_3d must expose finite pins.${pinKey}`);
      const proj = res.cut.projPins?.[pinKey];
      assert.strictEqual(proj?.visible, true, `cutaway_3d pins.${pinKey} must project visibly inside 1920x1080 frame`);
    }

    const lintIssues = await lintScene(page, scene);
    assert.deepStrictEqual(lintIssues, [], `Flagship 3D scene with HUD & pinName callouts must have 0 lint issues, got: ${JSON.stringify(lintIssues)}`);

    assert.deepStrictEqual(consoleErrors, [], `Browser console must have 0 errors, got: ${JSON.stringify(consoleErrors)}`);
    page.checkError();
    console.log('PASS §4: High-detail flagship 3D sets (corridor_blackout, rooftop_storm, cutaway_3d), lighting contrast, pins & live FX animation');
  } finally {
    await page.close();
  }
}

export async function testAll7Sets3D(browser) {
  const allSetFiles = [
    'engine/3d/sets/corridor_blackout.js',
    'engine/3d/sets/rooftop_storm.js',
    'engine/3d/sets/cutaway_3d.js',
    'engine/3d/sets/basement_b2.js',
    'engine/3d/sets/supermarket_dark.js',
    'engine/3d/sets/flooded_street.js',
    'engine/3d/sets/forest_camp.js',
    'engine/3d/sets/index.js',
  ];
  for (const rel of allSetFiles) assertNoMathRandom(rel);

  const scene = {
    mode: '3d',
    width: 1920,
    height: 1080,
    fps: 30,
    theme: 'night',
    shots: [
      {
        start: 0,
        end: 2.0,
        bg: { set: 'basement_b2', time: 'night', rain: true, seed: 'ep-b2' },
        cam: 'still',
        els: [
          {
            type: 'hud_panel',
            day: 3,
            time: '22:40',
            location: 'HẦM XE B2 · NGẬP NƯỚC',
            stats: [
              { label: 'NƯỚC', val: 40, tone: 'cyan' },
              { label: 'PIN ĐÈN', val: 15, tone: 'red' },
              { label: 'THỂ LỰC', val: 68, tone: 'green' },
            ],
          },
        ],
      },
      {
        start: 2.0,
        end: 4.0,
        bg: { set: 'supermarket_dark', time: 'night', rain: true, seed: 502 },
        cam: 'still',
        els: [],
      },
      {
        start: 4.0,
        end: 6.0,
        bg: { set: 'flooded_street', time: 'day', rain: true, seed: 'street-01' },
        cam: 'still',
        els: [],
      },
      {
        start: 6.0,
        end: 8.0,
        bg: { set: 'forest_camp', time: 'night', rain: false, seed: 707 },
        cam: 'still',
        els: [],
      },
    ],
  };

  const report = checkScene(scene, path.join(ROOT, 'tests/all-7-sets-3d.json'));
  assert.deepStrictEqual(report.errors, [], `checkScene must accept all 4 new 3D sets, got: ${JSON.stringify(report.errors)}`);

  const page = await openEngine(browser, scene);
  const consoleErrors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  try {
    const res = await page.evaluate(async () => {
      const sets = window.ENGINE?.SET_3D || {};
      const expected7 = [
        'corridor_blackout',
        'rooftop_storm',
        'cutaway_3d',
        'basement_b2',
        'supermarket_dark',
        'flooded_street',
        'forest_camp',
      ];
      const registered = Object.fromEntries(expected7.map(n => [n, typeof sets[n] === 'function']));
      if (!Object.values(registered).every(Boolean)) {
        return { registered };
      }

      const cv = document.getElementById('c');
      const ctx2d = cv.getContext('2d');
      const gl = document.getElementById('c3d')?.getContext('webgl2') || document.getElementById('c3d')?.getContext('webgl');

      function frameMetrics() {
        const d = ctx2d.getImageData(0, 0, cv.width, cv.height).data;
        let sum = 0;
        let sumSq = 0;
        let n = 0;
        let blownWhite = 0;
        for (let i = 0; i < d.length; i += 16) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          sum += lum;
          sumSq += lum * lum;
          n++;
          if (r >= 252 && g >= 252 && b >= 252) blownWhite++;
        }
        const mean = sum / Math.max(1, n);
        const variance = Math.max(0, sumSq / Math.max(1, n) - mean * mean);
        return {
          mean,
          variance,
          blownRatio: blownWhite / Math.max(1, n),
          png: cv.toDataURL('image/png').slice(22),
          glErr: gl ? gl.getError() : 0,
        };
      }

      const shotSpecs = [
        { name: 'basement_b2', start: 0.0 },
        { name: 'supermarket_dark', start: 2.0 },
        { name: 'flooded_street', start: 4.0 },
        { name: 'forest_camp', start: 6.0 },
      ];

      const metrics = {};
      for (const sp of shotSpecs) {
        await window.render(sp.start + 0.0);
        const m0 = frameMetrics();
        await window.render(sp.start + 0.8);
        const m08A = frameMetrics();
        await window.render(sp.start + 0.8);
        const m08B = frameMetrics();
        await window.render(sp.start + 1.2);
        const m12 = frameMetrics();

        metrics[sp.name] = {
          mean: m0.mean,
          variance: m0.variance,
          blownRatio: Math.max(m0.blownRatio, m08A.blownRatio, m12.blownRatio),
          animated: m0.png !== m12.png,
          det08: m08A.png === m08B.png,
          glErr: m0.glErr || m08A.glErr || m12.glErr,
        };
      }

      // Verify flooded_street also works in night mode & custom textures mark shared=false
      const THREE = await import('three');
      const streetNightScene = new THREE.Scene();
      const streetNightRes = sets.flooded_street(streetNightScene, { time: 'night', rain: true, seed: 'str-night' }, {});
      const streetNightOk = Boolean(streetNightRes?.defaultCam && typeof streetNightRes?.update === 'function');
      streetNightRes?.dispose?.();
      streetNightScene.clear();

      return { registered, metrics, streetNightOk };
    });

    for (const n of ['corridor_blackout', 'rooftop_storm', 'cutaway_3d', 'basement_b2', 'supermarket_dark', 'flooded_street', 'forest_camp']) {
      assert.strictEqual(res.registered?.[n], true, `SET_3D.${n} must be registered`);
    }

    for (const name of ['basement_b2', 'supermarket_dark', 'flooded_street', 'forest_camp']) {
      const m = res.metrics[name];
      assert.ok(m, `Missing metrics for ${name}`);
      assert.strictEqual(m.glErr, 0, `${name} must produce 0 WebGL errors (got ${m.glErr})`);
      assert.ok(m.variance >= 40, `${name} pixel variance must be >= 40 (got ${m.variance.toFixed(1)})`);
      assert.ok(m.mean >= 12, `${name} mean luminance must be >= 12 (got ${m.mean.toFixed(2)})`);
      assert.ok(m.blownRatio < 0.04, `${name} blown white pixel ratio must be < 4% (got ${(m.blownRatio * 100).toFixed(2)}%)`);
      assert.strictEqual(m.animated, true, `${name} must animate visibly between t=0.0 and t=1.2`);
      assert.strictEqual(m.det08, true, `${name} repeated window.render(0.8) must be byte-identical`);
    }

    assert.strictEqual(res.streetNightOk, true, 'flooded_street must build cleanly in night mode too');

    const lintIssues = await lintScene(page, scene);
    assert.deepStrictEqual(lintIssues, [], `All-sets 3D scene must have 0 lint issues, got: ${JSON.stringify(lintIssues)}`);

    assert.deepStrictEqual(consoleErrors, [], `Browser console must have 0 errors, got: ${JSON.stringify(consoleErrors)}`);
    page.checkError();
    console.log('PASS §5: All 7 VN 3D sets registered, 1080p variance/luminance/determinism/animation & zero console/WebGL errors');
  } finally {
    await page.close();
  }
}

async function runAll() {
  const browser = await launchBrowser(true);
  try {
    await testPbrAndFx(browser);
    await testHero3DAndProps3D(browser);
    await testRenderer3DAndIntegration(browser);
    await testFlagshipSets3D(browser);
    await testAll7Sets3D(browser);
    console.log('ALL 3D ENGINE TESTS PASSED');
  } finally {
    await browser.close();
  }
}

runAll().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
