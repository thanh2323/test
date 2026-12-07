// Hệ thống máy quay điện ảnh 3D tất định — 7 chế độ diễn hoạt theo thời gian shot tl
import * as THREE from 'three';
import { clamp, lerp, seg, eo, eio } from '../core/ctx.js';
import { EASE, shakeOffset } from '../core/anim.js';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const _pos = new THREE.Vector3();
const _look = new THREE.Vector3();
const _fromPos = new THREE.Vector3();
const _toPos = new THREE.Vector3();
const _fromLook = new THREE.Vector3();
const _toLook = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camUp = new THREE.Vector3();

function vec3Fallback(fb) {
  if (fb && fb.isVector3) return [fb.x, fb.y, fb.z];
  if (Array.isArray(fb)) return fb;
  if (fb && typeof fb === 'object') return [fb.x, fb.y, fb.z];
  return [0, 0, 0];
}

function readVec3(out, v, fallback) {
  const fb = vec3Fallback(fallback);
  const fx = Number.isFinite(fb[0]) ? fb[0] : 0;
  const fy = Number.isFinite(fb[1]) ? fb[1] : 0;
  const fz = Number.isFinite(fb[2]) ? fb[2] : 0;
  if (v && v.isVector3) {
    return out.set(
      Number.isFinite(v.x) ? v.x : fx,
      Number.isFinite(v.y) ? v.y : fy,
      Number.isFinite(v.z) ? v.z : fz
    );
  }
  if (Array.isArray(v)) {
    return out.set(
      Number.isFinite(v[0]) ? v[0] : fx,
      Number.isFinite(v[1]) ? v[1] : fy,
      Number.isFinite(v[2]) ? v[2] : fz
    );
  }
  if (v && typeof v === 'object') {
    return out.set(
      Number.isFinite(v.x) ? v.x : fx,
      Number.isFinite(v.y) ? v.y : fy,
      Number.isFinite(v.z) ? v.z : fz
    );
  }
  return out.set(fx, fy, fz);
}

function easeFn(name, fallback = eio) {
  if (typeof name === 'function') return name;
  return (name && EASE[name]) || fallback;
}

/**
 * Cập nhật vị trí, hướng nhìn, góc rộng FOV và độ nghiêng roll của camera 3D theo cấu hình shot.
 * Hỗ trợ 7 chế độ: still, over_shoulder_push, dolly, orbit, handheld_tense, low_angle_hero, keys.
 */
export function applyCameraRig(camera, camCfg, defaultCam, tl = 0, dur = 1) {
  if (!camera) return;
  const safeDur = Math.max(0.001, Number(dur) || 1);
  const safeTl = Math.max(0, Number(tl) || 0);
  const u = clamp(safeTl / safeDur, 0, 1);

  const defPos = defaultCam?.pos || [0, 1.6, 5.2];
  const defLook = defaultCam?.lookAt || [0, 1.0, 0];
  const defFov = Number.isFinite(defaultCam?.fov) ? defaultCam.fov : 42;

  const cfg = !camCfg
    ? { mode: 'still' }
    : (typeof camCfg === 'string' ? { mode: camCfg } : camCfg);
  const mode = String(cfg.mode || 'still').trim().toLowerCase();

  readVec3(_pos, cfg.pos, defPos);
  readVec3(_look, cfg.lookAt, defLook);
  let fov = Number.isFinite(cfg.fov) ? cfg.fov : defFov;
  let roll = Number.isFinite(cfg.roll) ? cfg.roll : (Number.isFinite(cfg.rot) ? cfg.rot : 0);

  if (mode === 'over_shoulder_push') {
    const fn = easeFn(cfg.ease, eo);
    const p = fn(seg(safeTl, cfg.startAt ?? 0, cfg.stopAt ?? cfg.hold ?? safeDur));
    readVec3(_fromPos, cfg.fromPos || cfg.from || cfg.pos, defPos);
    readVec3(_fromLook, cfg.fromLook || cfg.lookAt, defLook);

    if (cfg.toPos || cfg.to) {
      readVec3(_toPos, cfg.toPos || cfg.to, defPos);
      _pos.lerpVectors(_fromPos, _toPos, p);
    } else {
      _dir.subVectors(_fromLook, _fromPos);
      const dist = _dir.length();
      if (dist > 0.01) {
        _dir.divideScalar(dist);
        const rawPush = cfg.push ?? cfg.dist ?? (cfg.speed != null ? cfg.speed * safeDur : 0.72);
        const maxPush = Math.min(dist * 0.55, Math.max(0, rawPush));
        _pos.copy(_fromPos).addScaledVector(_dir, maxPush * p);
      } else {
        _pos.copy(_fromPos);
      }
    }

    if (cfg.toLook) {
      readVec3(_toLook, cfg.toLook, defLook);
      _look.lerpVectors(_fromLook, _toLook, p);
    } else {
      _look.copy(_fromLook);
    }

    if (Number.isFinite(cfg.toFov)) fov = lerp(fov, cfg.toFov, p);
  } else if (mode === 'dolly') {
    const fn = easeFn(cfg.ease, eio);
    const p = fn(seg(safeTl, cfg.startAt ?? 0, cfg.stopAt ?? safeDur));
    readVec3(_fromPos, cfg.fromPos || cfg.from || cfg.pos, defPos);
    readVec3(_fromLook, cfg.fromLook || cfg.lookAt, defLook);

    if (cfg.toPos || cfg.to) {
      readVec3(_toPos, cfg.toPos || cfg.to, defPos);
      _pos.lerpVectors(_fromPos, _toPos, p);
    } else if (cfg.delta || cfg.offset) {
      readVec3(_delta, cfg.delta || cfg.offset, [0, 0, 0]);
      _pos.copy(_fromPos).addScaledVector(_delta, p);
    } else if (cfg.dx != null || cfg.dy != null || cfg.dz != null) {
      _delta.set(Number(cfg.dx) || 0, Number(cfg.dy) || 0, Number(cfg.dz) || 0);
      _pos.copy(_fromPos).addScaledVector(_delta, p);
    } else {
      if (cfg.dir) {
        readVec3(_dir, cfg.dir, [1, 0, 0]);
      } else {
        _dir.subVectors(_fromLook, _fromPos);
      }
      if (_dir.lengthSq() > 1e-6) _dir.normalize();
      else _dir.set(0, 0, -1);
      const dist = cfg.dist ?? (cfg.speed != null ? cfg.speed * safeDur : 1.35);
      _pos.copy(_fromPos).addScaledVector(_dir, dist * p);
    }

    if (cfg.toLook) {
      readVec3(_toLook, cfg.toLook, defLook);
      _look.lerpVectors(_fromLook, _toLook, p);
    } else if (cfg.pan === true || cfg.track === true) {
      _delta.subVectors(_pos, _fromPos);
      _look.copy(_fromLook).add(_delta);
    } else {
      _look.copy(_fromLook);
    }

    if (Number.isFinite(cfg.toFov)) fov = lerp(fov, cfg.toFov, p);
  } else if (mode === 'orbit') {
    readVec3(_look, cfg.center || cfg.lookAt, defLook);
    const offX = _pos.x - _look.x;
    const offZ = _pos.z - _look.z;
    const horiz = Math.hypot(offX, offZ);

    const theta0 = Number.isFinite(cfg.startAngle)
      ? cfg.startAngle
      : (horiz > 1e-4 ? Math.atan2(offX, offZ) : 0.35);
    const r0 = Number.isFinite(cfg.radiusFrom) ? cfg.radiusFrom : (Number.isFinite(cfg.radius) ? cfg.radius : (horiz || 5.5));
    const r1 = Number.isFinite(cfg.radiusTo) ? cfg.radiusTo : r0;
    const r = lerp(r0, r1, eio(u));

    const theta = Number.isFinite(cfg.angle)
      ? theta0 + cfg.angle * easeFn(cfg.ease, eio)(u)
      : theta0 + safeTl * (Number.isFinite(cfg.speed) ? cfg.speed : 0.32);

    const y0 = Number.isFinite(cfg.yFrom) ? cfg.yFrom : (Number.isFinite(cfg.height) ? cfg.height : (Number.isFinite(cfg.y) ? cfg.y : _pos.y));
    const y1 = Number.isFinite(cfg.yTo) ? cfg.yTo : y0;
    const elev = Number.isFinite(cfg.elevAmp) ? Math.sin(safeTl * (cfg.elevFreq ?? 0.6)) * cfg.elevAmp : 0;
    const y = lerp(y0, y1, eio(u)) + elev;

    _pos.set(_look.x + Math.sin(theta) * r, y, _look.z + Math.cos(theta) * r);
  } else if (mode === 'handheld_tense') {
    const rawAmp = Number.isFinite(cfg.amp) ? cfg.amp : 0.042;
    const meterAmp = rawAmp > 0.8 ? rawAmp * 0.006 : rawAmp;
    const freq = Number.isFinite(cfg.freq) ? cfg.freq : 8.5;
    const seed = Number.isFinite(cfg.seed) ? cfg.seed : 7;
    const shOff = shakeOffset(safeTl, meterAmp, freq, seed);

    _dir.subVectors(_look, _pos);
    if (_dir.lengthSq() > 1e-6) _dir.normalize();
    else _dir.set(0, 0, -1);

    _right.crossVectors(_dir, WORLD_UP);
    if (_right.lengthSq() > 1e-6) _right.normalize();
    else _right.set(1, 0, 0);
    _camUp.crossVectors(_right, _dir).normalize();

    const swayX = Math.sin(safeTl * 1.45 + 0.4) * meterAmp * 0.55;
    const swayY = Math.cos(safeTl * 1.15 + 1.1) * meterAmp * 0.42;
    const offX = shOff.dx + swayX;
    const offY = shOff.dy + swayY;

    _pos.addScaledVector(_right, offX).addScaledVector(_camUp, offY);
    if (Number.isFinite(cfg.speed) && cfg.speed !== 0) {
      _pos.addScaledVector(_dir, clamp(cfg.speed * safeTl, -2, 2));
    }
    _look.addScaledVector(_right, offX * 0.65).addScaledVector(_camUp, offY * 0.65);
    roll += shOff.rot * 160;
  } else if (mode === 'low_angle_hero') {
    const fn = easeFn(cfg.ease, eio);
    const p = fn(u);
    readVec3(_fromPos, cfg.pos, defPos);
    readVec3(_fromLook, cfg.lookAt, defLook);

    const lowY = Number.isFinite(cfg.height) ? cfg.height : Math.min(_fromPos.y, 0.74);
    _pos.set(_fromPos.x, lerp(_fromPos.y * 0.5 + lowY * 0.5, lowY, 0.85), _fromPos.z);

    _dir.subVectors(_fromLook, _pos);
    const dist = _dir.length();
    if (dist > 0.01) {
      _dir.divideScalar(dist);
      const pushDist = Math.min(dist * 0.4, cfg.push ?? 0.48);
      _pos.addScaledVector(_dir, pushDist * p);
    }

    const heroTargetY = Math.max(_fromLook.y, 1.32) + lerp(0, cfg.tiltUp ?? 0.14, p);
    _look.set(_fromLook.x, heroTargetY, _fromLook.z);
    if (!Number.isFinite(cfg.fov)) fov = clamp(defFov + 4, 24, 65);
  } else if (mode === 'keys') {
    const list = Array.isArray(cfg.keys) ? cfg.keys : [];
    if (list.length > 0) {
      if (safeTl <= (list[0].t ?? 0) || list.length === 1) {
        const k = list[0];
        readVec3(_pos, k.pos, defPos);
        readVec3(_look, k.lookAt, defLook);
        fov = Number.isFinite(k.fov) ? k.fov : defFov;
        roll = Number.isFinite(k.roll) ? k.roll : (Number.isFinite(k.rot) ? k.rot : roll);
      } else {
        let matched = false;
        for (let i = 1; i < list.length; i++) {
          const a = list[i - 1];
          const b = list[i];
          const ta = a.t ?? 0;
          const tb = b.t ?? safeDur;
          if (safeTl <= tb) {
            const p = easeFn(b.ease, eio)(seg(safeTl, ta, tb));
            readVec3(_fromPos, a.pos, defPos);
            readVec3(_toPos, b.pos, _fromPos);
            _pos.lerpVectors(_fromPos, _toPos, p);

            readVec3(_fromLook, a.lookAt, defLook);
            readVec3(_toLook, b.lookAt, _fromLook);
            _look.lerpVectors(_fromLook, _toLook, p);

            const fa = Number.isFinite(a.fov) ? a.fov : defFov;
            const fb = Number.isFinite(b.fov) ? b.fov : fa;
            fov = lerp(fa, fb, p);

            const ra = Number.isFinite(a.roll) ? a.roll : (Number.isFinite(a.rot) ? a.rot : 0);
            const rb = Number.isFinite(b.roll) ? b.roll : (Number.isFinite(b.rot) ? b.rot : ra);
            roll = lerp(ra, rb, p);
            matched = true;
            break;
          }
        }
        if (!matched) {
          const last = list[list.length - 1];
          readVec3(_pos, last.pos, defPos);
          readVec3(_look, last.lookAt, defLook);
          fov = Number.isFinite(last.fov) ? last.fov : defFov;
          roll = Number.isFinite(last.roll) ? last.roll : (Number.isFinite(last.rot) ? last.rot : roll);
        }
      }
    }
  }

  if (Math.abs(camera.fov - fov) > 1e-4) {
    camera.fov = clamp(fov, 15, 110);
    camera.updateProjectionMatrix();
  }
  camera.up.copy(WORLD_UP);
  camera.position.copy(_pos);
  camera.lookAt(_look);
  if (roll) camera.rotateZ(roll);
  camera.updateMatrixWorld();
}
