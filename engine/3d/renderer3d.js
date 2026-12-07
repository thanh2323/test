// Bộ kết xuất WebGL2 Build-Once-Per-Shot, Animate-Per-Frame + EffectComposer & giải phóng VRAM an toàn
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  S, W, H, K, PORTRAIT, c, T, SET_3D, PROP_3D, setWorldTime, clamp,
} from '../core/ctx.js';
import { CinemaGradeShader } from './materials_and_fx.js';
import { createHero3D } from './hero_aovang_3d.js';
import { applyCameraRig } from './camera_rig.js';

let glCanvas = null;
let renderer = null;
let composer = null;
let renderPass = null;
let gtaoPass = null;
let bloomPass = null;
let cinemaPass = null;
let outputPass = null;
let envRenderTarget = null;
let envTexture = null;

const shotCache = new Map();
let activeEntry = null;
let buildCount = 0;
let disposedCount = 0;
let lastLetterbox = 0.039;

const _projVec = new THREE.Vector3();
const _viewVec = new THREE.Vector3();

function ensureRenderer() {
  if (renderer) return;

  glCanvas = document.createElement('canvas');
  glCanvas.id = 'c3d';
  glCanvas.width = W;
  glCanvas.height = H;

  renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const pmremGen = new THREE.PMREMGenerator(renderer);
  pmremGen.compileEquirectangularShader();
  const roomEnv = new RoomEnvironment();
  envRenderTarget = pmremGen.fromScene(roomEnv, 0.04);
  envTexture = envRenderTarget.texture;
  envTexture.userData = { ...(envTexture.userData || {}), shared: true };
  roomEnv.dispose();
  pmremGen.dispose();

  const initScene = new THREE.Scene();
  const initCam = new THREE.PerspectiveCamera(42, W / H, 0.1, 400);

  composer = new EffectComposer(renderer);
  renderPass = new RenderPass(initScene, initCam);
  gtaoPass = new GTAOPass(initScene, initCam, W, H);
  gtaoPass.output = GTAOPass.OUTPUT.Default;
  gtaoPass.blendIntensity = 0.65;
  gtaoPass.updateGtaoMaterial({
    radius: 0.42,
    distanceExponent: 1.4,
    thickness: 1.0,
    scale: 1.0,
    samples: 12,
    distanceFallOff: 1.0,
  });
  gtaoPass.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 6,
    rings: 2,
    samples: 8,
  });

  // Ẩn tạm thời các lưới thể tích / depthWrite=false khi GTAOPass dựng GBuffer để không tạo bóng AO giả
  const origGtaoRender = gtaoPass.render.bind(gtaoPass);
  gtaoPass.render = (ren, writeBuf, readBuf, dt, mask) => {
    const hidden = [];
    gtaoPass.scene.traverse(obj => {
      if (obj.isMesh && obj.visible && (obj.userData?.noAO || (obj.material?.transparent && obj.material?.depthWrite === false))) {
        obj.visible = false;
        hidden.push(obj);
      }
    });
    try {
      origGtaoRender(ren, writeBuf, readBuf, dt, mask);
    } finally {
      for (const obj of hidden) obj.visible = true;
    }
  };

  bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.28, 0.45, 1.15);
  cinemaPass = new ShaderPass(CinemaGradeShader);
  outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(gtaoPass);
  composer.addPass(bloomPass);
  composer.addPass(cinemaPass);
  composer.addPass(outputPass);
}

function buildFallbackStage(scene, bgCfg) {
  const skyHex = T.bg1 || (bgCfg.time === 'day' ? '#36688a' : '#0c1824');
  scene.background = new THREE.Color(skyHex);
  scene.fog = new THREE.FogExp2(skyHex, 0.032);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 28),
    new THREE.MeshStandardMaterial({
      color: bgCfg.time === 'day' ? '#324656' : '#14222e',
      roughness: 0.78,
      metalness: 0.08,
    })
  );
  ground.rotation.x = -Math.PI * 0.5;
  ground.receiveShadow = true;
  scene.add(ground);

  const hemi = new THREE.HemisphereLight(T.rim || '#7dd3fc', '#0b141e', bgCfg.time === 'day' ? 1.15 : 0.75);
  const key = new THREE.DirectionalLight(bgCfg.time === 'day' ? '#fff2cc' : '#b7dfff', bgCfg.time === 'day' ? 2.1 : 1.35);
  key.position.set(3.8, 6.2, 4.4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(hemi, key);

  return {
    defaultCam: { pos: [0, 1.8, 5.2], lookAt: [0, 1.0, 0], fov: 42 },
    postfx: {},
    pins: { origin: [0, 1.0, 0] },
    update() {},
  };
}

function makeShotSig(sh) {
  return JSON.stringify({
    bg: sh.bg || null,
    hero3d: sh.hero3d ?? null,
    props3d: sh.props3d || null,
    mode: sh.mode || null,
  });
}

function disposeMaterialResources(mat, textures) {
  for (const val of Object.values(mat)) {
    if (val && val.isTexture && val.userData?.shared !== true && val !== envTexture) {
      textures.add(val);
    }
  }
  if (mat.uniforms) {
    for (const u of Object.values(mat.uniforms)) {
      const v = u && u.value;
      if (v && v.isTexture && v.userData?.shared !== true && v !== envTexture) {
        textures.add(v);
      }
    }
  }
  mat.dispose();
}

function disposeShotEntry(entry) {
  if (!entry) return;

  if (entry.heroRig) {
    entry.heroRig.group?.parent?.remove(entry.heroRig.group);
    if (typeof entry.heroRig.dispose === 'function') entry.heroRig.dispose();
  }
  if (typeof entry.setResult?.dispose === 'function') {
    entry.setResult.dispose();
  }
  if (Array.isArray(entry.propDisposers)) {
    for (const fn of entry.propDisposers) fn();
  }

  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const lights = new Set();

  entry.scene.traverse(obj => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        for (const m of obj.material) if (m) materials.add(m);
      } else {
        materials.add(obj.material);
      }
    }
    if (obj.isLight) lights.add(obj);
    if (obj.isInstancedMesh && typeof obj.dispose === 'function') obj.dispose();
  });

  for (const g of geometries) g.dispose();
  for (const m of materials) disposeMaterialResources(m, textures);
  for (const tex of textures) tex.dispose();
  for (const l of lights) {
    if (l.shadow?.map) l.shadow.map.dispose();
    if (typeof l.dispose === 'function') l.dispose();
  }

  entry.scene.environment = null;
  entry.scene.clear();
  disposedCount++;
}

function buildShotEntry(sh, shotKey, sig) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 400);
  const bgCfg = sh.bg || {};
  const isDay = bgCfg.time === 'day';

  scene.environment = envTexture;
  scene.environmentIntensity = isDay ? 0.24 : 0.11;

  const setName = bgCfg.set;
  const setBuilder = setName && SET_3D[setName];
  const setResult = typeof setBuilder === 'function'
    ? (setBuilder(scene, bgCfg, sh) || {})
    : buildFallbackStage(scene, bgCfg);

  const envInt = sh.postfx?.envIntensity ?? setResult.postfx?.envIntensity;
  if (typeof envInt === 'number') scene.environmentIntensity = envInt;

  let heroRig = null;
  if (sh.hero3d !== false && (sh.hero3d || setResult.defaultHero)) {
    const shotHero = (sh.hero3d && typeof sh.hero3d === 'object') ? sh.hero3d : {};
    const heroOpts = {
      ...(setResult.defaultHero || {}),
      ...shotHero,
    };
    if (Array.isArray(shotHero.pos)) {
      if (shotHero.x === undefined) delete heroOpts.x;
      if (shotHero.y === undefined) delete heroOpts.y;
      if (shotHero.z === undefined) delete heroOpts.z;
    } else if (shotHero.x !== undefined || shotHero.y !== undefined || shotHero.z !== undefined) {
      delete heroOpts.pos;
    }
    heroRig = createHero3D(heroOpts);
    scene.add(heroRig.group);
  }

  const propUpdaters = [];
  const propDisposers = [];
  if (Array.isArray(sh.props3d)) {
    for (const pCfg of sh.props3d) {
      const builder = pCfg?.kind && PROP_3D[pCfg.kind];
      if (typeof builder !== 'function') continue;
      const built = builder(pCfg);
      if (built?.group) scene.add(built.group);
      if (typeof built?.update === 'function') propUpdaters.push(built.update);
      if (typeof built?.dispose === 'function') propDisposers.push(built.dispose);
    }
  }

  buildCount++;
  return {
    shotKey,
    sig,
    scene,
    camera,
    setResult,
    heroRig,
    propUpdaters,
    propDisposers,
    defaultCam: setResult.defaultCam || { pos: [0, 1.8, 5.2], lookAt: [0, 1.0, 0], fov: 42 },
    pins: { ...(setResult.pins || {}), ...(sh.pins || {}) },
  };
}

function evictCacheExcept(keepSet) {
  for (const [k, entry] of shotCache.entries()) {
    if (!keepSet.has(k)) {
      shotCache.delete(k);
      disposeShotEntry(entry);
    }
  }
}

function hasActiveCinemaBars(sh, tl) {
  if (!Array.isArray(sh.els)) return false;
  return sh.els.some(el => {
    if (!el || el.type !== 'cinema_bars') return false;
    if (PORTRAIT && !el.force) return false;
    if (el.opacity != null && el.opacity <= 0) return false;
    const t0 = el.t0 ?? 0;
    const edur = el.dur ?? Infinity;
    return tl >= t0 && tl <= t0 + edur;
  });
}

function syncComposerSettings(entry, sh, t, tl) {
  renderPass.scene = entry.scene;
  renderPass.camera = entry.camera;
  gtaoPass.scene = entry.scene;
  gtaoPass.camera = entry.camera;

  const pfx = { ...(entry.setResult?.postfx || {}), ...(sh.postfx || {}) };
  renderer.toneMappingExposure = pfx.exposure ?? 1.0;

  gtaoPass.enabled = pfx.gtao !== false;
  if (typeof pfx.gtaoBlend === 'number') gtaoPass.blendIntensity = pfx.gtaoBlend;

  bloomPass.strength = pfx.bloomStrength ?? pfx.bloom ?? 0.28;
  bloomPass.radius = pfx.bloomRadius ?? 0.45;
  bloomPass.threshold = Math.max(1.12, pfx.bloomThreshold ?? 1.15);

  const u = cinemaPass.uniforms;
  u.uVignette.value = clamp(pfx.vig ?? pfx.vignette ?? 0.42, 0, 0.52);
  u.uGrain.value = clamp(pfx.grain ?? 0.020, 0, 0.045);
  u.uCA.value = pfx.ca ?? 0.0010;
  u.uTintShadow.value.set(pfx.tintShadow || '#081a28');
  u.uTintHigh.value.set(pfx.tintHigh || '#ffebd0');
  u.uLetterbox.value = hasActiveCinemaBars(sh, tl) ? 0 : clamp(pfx.letterbox ?? 0.039, 0, 0.14);
  u.uTime.value = t;
  lastLetterbox = u.uLetterbox.value;
}

/**
 * Chiếu tọa độ 3D (hoặc tên điểm neo pinName trong SET_3D hiện hành) ra tọa độ logic 2D (chia cho K).
 */
export function projectWorldToScreen(vecOrName) {
  if (!activeEntry || !activeEntry.camera) {
    return { x: 0, y: 0, visible: false, ndcZ: 2 };
  }

  let coords = vecOrName;
  if (typeof vecOrName === 'string') {
    coords = activeEntry.pins?.[vecOrName];
    if (!coords) return { x: 0, y: 0, visible: false, ndcZ: 2 };
  }

  if (coords && coords.isVector3) {
    _projVec.copy(coords);
  } else if (Array.isArray(coords)) {
    _projVec.set(Number(coords[0]), Number(coords[1]), Number(coords[2]));
  } else if (coords && typeof coords === 'object') {
    _projVec.set(Number(coords.x), Number(coords.y), Number(coords.z));
  } else {
    return { x: 0, y: 0, visible: false, ndcZ: 2 };
  }

  if (!Number.isFinite(_projVec.x) || !Number.isFinite(_projVec.y) || !Number.isFinite(_projVec.z)) {
    return { x: 0, y: 0, visible: false, ndcZ: 2 };
  }

  const cam = activeEntry.camera;
  _viewVec.copy(_projVec).applyMatrix4(cam.matrixWorldInverse);
  _projVec.project(cam);

  const behind = _viewVec.z >= -cam.near;
  const ndcZ = behind ? Math.max(1.5, Number.isFinite(_projVec.z) ? _projVec.z : 2) : _projVec.z;
  const sx = (_projVec.x * 0.5 + 0.5) * W;
  const sy = (-_projVec.y * 0.5 + 0.5) * H;
  const x = sx / K;
  const y = sy / K;
  const visible = !behind && Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(ndcZ) && ndcZ >= -1 && ndcZ <= 1;

  return { x, y, visible, ndcZ };
}

/**
 * Kết xuất 1 khung hình 3D theo mô hình Build-Once-Per-Shot và gộp lên canvas 2D `#c`.
 */
export function render3DShot(sh, t = 0, shotKey = 0, opts = {}) {
  ensureRenderer();

  const bgCfg = sh.bg || {};
  setWorldTime(bgCfg.time || sh.theme || S.theme || 'night');

  const key = shotKey ?? 0;
  const sig = makeShotSig(sh);

  const keepSet = new Set(Array.isArray(opts.keepKeys) ? opts.keepKeys.slice(0, 2) : [key]);
  keepSet.add(key);
  if (keepSet.size > 2) {
    const trimmed = new Set([key]);
    for (const k of keepSet) {
      if (trimmed.size >= 2) break;
      trimmed.add(k);
    }
    evictCacheExcept(trimmed);
  } else {
    evictCacheExcept(keepSet);
  }

  let entry = shotCache.get(key);
  if (entry && entry.sig !== sig) {
    shotCache.delete(key);
    disposeShotEntry(entry);
    entry = null;
  }
  if (!entry) {
    entry = buildShotEntry(sh, key, sig);
    shotCache.set(key, entry);
  }

  const tl = t - (sh.base ?? sh.start ?? 0);
  const camTl = t - (sh.start ?? 0);
  const dur = Math.max(0.001, (sh.end ?? 1) - (sh.start ?? 0));

  if (typeof entry.setResult?.update === 'function') entry.setResult.update(t, tl);
  if (entry.heroRig) entry.heroRig.update(tl);
  for (const fn of entry.propUpdaters) fn(tl, t);

  applyCameraRig(entry.camera, sh.cam3d || sh.cam, entry.defaultCam, camTl, dur);
  entry.scene.updateMatrixWorld();

  syncComposerSettings(entry, sh, t, tl);
  composer.render();

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.filter = 'none';
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, W, H);
  c.drawImage(glCanvas, 0, 0, W, H);
  c.restore();

  activeEntry = entry;
  if (typeof window !== 'undefined' && window.ENGINE) {
    window.ENGINE._project3D = projectWorldToScreen;
  }
}

export function get3DStats() {
  const info = renderer ? renderer.info : { memory: { geometries: 0, textures: 0 }, render: { calls: 0, triangles: 0, points: 0, lines: 0 }, programs: [] };
  return {
    activeShotKey: activeEntry ? activeEntry.shotKey : null,
    buildCount,
    disposedCount,
    letterbox: lastLetterbox,
    cachedKeys: [...shotCache.keys()],
    rendererInfo: {
      memory: { ...info.memory },
      render: { ...info.render },
      programs: Array.isArray(info.programs) ? info.programs.length : 0,
    },
  };
}

export function disposeAll3D() {
  for (const entry of shotCache.values()) {
    disposeShotEntry(entry);
  }
  shotCache.clear();
  activeEntry = null;

  if (typeof window !== 'undefined' && window.ENGINE) {
    window.ENGINE._project3D = null;
  }

  if (gtaoPass) {
    gtaoPass.dispose?.();
    gtaoPass.gtaoMaterial?.dispose?.();
    gtaoPass.blendMaterial?.dispose?.();
    gtaoPass = null;
  }
  if (bloomPass) {
    bloomPass.dispose?.();
    bloomPass = null;
  }
  if (cinemaPass) {
    cinemaPass.dispose?.();
    cinemaPass = null;
  }
  if (outputPass) {
    outputPass.dispose?.();
    outputPass = null;
  }
  if (composer) {
    composer.dispose?.();
    composer = null;
  }
  renderPass = null;

  if (envRenderTarget) {
    envRenderTarget.dispose();
    envRenderTarget = null;
    envTexture = null;
  }
  if (renderer) {
    renderer.dispose();
    renderer = null;
  }
  glCanvas = null;
}
