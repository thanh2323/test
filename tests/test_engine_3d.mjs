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

async function runAll() {
  const browser = await launchBrowser(true);
  try {
    await testPbrAndFx(browser);
    await testHero3DAndProps3D(browser);
    console.log('ALL 3D ENGINE TESTS PASSED');
  } finally {
    await browser.close();
  }
}

runAll().catch(err => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
