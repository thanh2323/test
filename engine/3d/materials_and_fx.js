// Shader thể tích ánh sáng, bầu trời 3D, CinemaGradeShader và hệ thống hạt 3D tất định
import * as THREE from 'three';
import { hash, rng, clamp, TAU } from '../core/ctx.js';

function toVec3(v, fallback = [0, 0, 0]) {
  if (v && v.isVector3) return v.clone();
  if (Array.isArray(v)) return new THREE.Vector3(v[0] ?? fallback[0], v[1] ?? fallback[1], v[2] ?? fallback[2]);
  if (v && typeof v === 'object') return new THREE.Vector3(v.x ?? fallback[0], v.y ?? fallback[1], v.z ?? fallback[2]);
  return new THREE.Vector3(fallback[0], fallback[1], fallback[2]);
}

// 1. Nón ánh sáng thể tích Fresnel mờ viền (đèn pin, tia sáng cửa sổ, tia nắng chiều)
export function createVolumetricConeMesh(length = 6, radius = 1.4, colorHex = '#ffe599', opacity = 0.24) {
  const geo = new THREE.ConeGeometry(radius, length, 48, 1, true);
  geo.translate(0, -length * 0.5, 0);
  geo.rotateX(-Math.PI * 0.5);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uLength: { value: length },
    },
    vertexShader: `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vDist;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewPos = -mvPos.xyz;
        vDist = position.z;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uLength;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      varying float vDist;
      void main() {
        float t = clamp(vDist / max(uLength, 0.0001), 0.0, 1.0);
        float radialFade = pow(abs(dot(normalize(vNormalView), normalize(vViewPos))), 2.1);
        float distFade = pow(1.0 - t, 1.75) * smoothstep(0.0, 0.05, t);
        float a = radialFade * distFade * uOpacity;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  return new THREE.Mesh(geo, mat);
}

// 2. Vòm trời Hoàng hôn Firewatch 3 tầng + đĩa mặt trời rực rỡ
export function createFirewatchSkyDome(sunDir = new THREE.Vector3(0.66, 0.20, -0.72)) {
  const dir = toVec3(sunDir, [0.66, 0.20, -0.72]).normalize();
  const geo = new THREE.SphereGeometry(240, 36, 28);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color('#163858') },
      uMid: { value: new THREE.Color('#427c98') },
      uHorizon: { value: new THREE.Color('#f4ba6a') },
      uGlow: { value: new THREE.Color('#ff9d4d') },
      uSunDir: { value: dir },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, -0.05, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
        col = mix(col, uTop, smoothstep(0.18, 0.65, h));
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        col += uGlow * pow(sunAmt, 5.0) * 0.48;
        col += vec3(1.0, 0.78, 0.45) * pow(sunAmt, 28.0) * 0.42;
        col += vec3(1.0, 0.95, 0.82) * pow(sunAmt, 680.0) * 1.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  return new THREE.Mesh(geo, mat);
}

// 3. Vòm trời Bão Đêm nhiều lớp mây giông & chớp điện (hỗ trợ uLightning)
export function createNightStormSkyDome() {
  const geo = new THREE.SphereGeometry(240, 36, 28);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color('#040911') },
      uCloudDark: { value: new THREE.Color('#0c1b29') },
      uCloudRim: { value: new THREE.Color('#214058') },
      uLightning: { value: 0.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uCloudDark;
      uniform vec3 uCloudRim;
      uniform float uLightning;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, -0.05, 1.0);
        vec2 uv = d.xz / (abs(d.y) + 0.35);
        float n = fbm(uv * 2.4 + vec2(uTime * 0.03, uTime * 0.015));
        float bank = smoothstep(0.32, 0.78, n);

        vec3 sky = mix(uCloudRim, uZenith, smoothstep(0.0, 0.58, h));
        sky = mix(sky, uCloudDark, bank * 0.65);

        float flash = clamp(uLightning, 0.0, 1.0);
        sky += vec3(0.45, 0.72, 0.96) * flash * (0.25 + 0.75 * bank);
        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  return new THREE.Mesh(geo, mat);
}

// 4. Shader hậu kỳ điện ảnh (trần an toàn: uGrain <= 0.045, uVignette <= 0.52)
export const CinemaGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uVignette: { value: 0.42 },
    uGrain: { value: 0.020 },
    uCA: { value: 0.0010 },
    uTintShadow: { value: new THREE.Color('#081a28') },
    uTintHigh: { value: new THREE.Color('#ffebd0') },
    uLetterbox: { value: 0.039 },
    uTime: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uCA;
    uniform vec3 uTintShadow;
    uniform vec3 uTintHigh;
    uniform float uLetterbox;
    uniform float uTime;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      float lb = clamp(uLetterbox, 0.0, 0.14);
      if (lb > 0.0 && (vUv.y < lb || vUv.y > 1.0 - lb)) {
        gl_FragColor = vec4(0.012, 0.018, 0.026, 1.0);
        return;
      }

      vec2 dir = vUv - 0.5;
      float dist = length(dir);
      vec2 caOff = dir * dist * uCA * 2.0;
      float r = texture2D(tDiffuse, vUv + caOff).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - caOff).b;
      vec3 col = vec3(r, g, b);

      // Filmic S-curve contrast
      col = mix(col, col * col * (3.0 - 2.0 * clamp(col, 0.0, 1.0)), 0.18);

      // Teal-amber split toning
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col, col * (uTintShadow * 2.5 + 0.58), (1.0 - smoothstep(0.0, 0.42, lum)) * 0.20);
      col = mix(col, col * uTintHigh, smoothstep(0.58, 1.0, lum) * 0.12);

      // Clamped optical vignette (<= 0.52)
      float clampedVig = clamp(uVignette, 0.0, 0.52);
      float vig = smoothstep(0.34, 0.90, dist);
      col *= 1.0 - vig * clampedVig;

      // Clamped 35mm film grain (<= 0.045)
      float clampedGrain = clamp(uGrain, 0.0, 0.045);
      vec2 grainSeed = vUv * vec2(1920.0, 1080.0) + vec2(fract(uTime * 17.31) * 97.0, fract(uTime * 29.13) * 53.0);
      float n = (hash12(grainSeed) - 0.5) * clampedGrain;
      col += n;

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

// 5. Hệ thống hạt mưa 3D tất định
export function create3DRainSystem(bounds = {}, count = 240, seed = 101, colorHex = '#9ed8f5', opacity = 0.38) {
  const xMin = bounds.xMin ?? -6;
  const xMax = bounds.xMax ?? 6;
  const yMin = bounds.yMin ?? 0;
  const yMax = bounds.yMax ?? 6;
  const zMin = bounds.zMin ?? -6;
  const zMax = bounds.zMax ?? 6;

  const spanX = Math.max(0.1, xMax - xMin);
  const spanY = Math.max(0.5, yMax - yMin);
  const spanZ = Math.max(0.1, zMax - zMin);

  const rand = rng(hash(`rain3d:${seed}`));
  const drops = [];
  for (let i = 0; i < count; i++) {
    drops.push({
      x0: xMin + rand() * spanX,
      y0: yMin + rand() * spanY,
      z0: zMin + rand() * spanZ,
      speed: 6.5 + rand() * 5.0,
      len: 0.24 + rand() * 0.28,
      slantX: -0.08 - rand() * 0.10,
      slantZ: -0.04 + (rand() - 0.5) * 0.06,
    });
  }

  const pos = new Float32Array(count * 6);
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', attr);

  const mat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity,
  });
  const object = new THREE.LineSegments(geo, mat);

  function update(tl = 0) {
    const t = Math.max(0, Number(tl) || 0);
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      const y = yMin + ((((d.y0 - yMin - t * d.speed) % spanY) + spanY) % spanY);
      const x = xMin + ((((d.x0 - xMin + t * d.slantX * 1.4) % spanX) + spanX) % spanX);
      const z = d.z0;
      const idx = i * 6;
      pos[idx] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
      pos[idx + 3] = x + d.slantX;
      pos[idx + 4] = y - d.len;
      pos[idx + 5] = z + d.slantZ;
    }
    attr.needsUpdate = true;
  }

  update(0);
  return { object, update };
}

// 6. Hạt bụi 3D lơ lửng trong nón đèn pin
export function create3DDustMotes(origin, target, spreadAngle = 0.26, count = 220, seed = 202, colorHex = '#ffeeb8') {
  const orig = toVec3(origin, [0, 1.2, 1]);
  const tgt = toVec3(target, [0, 1.0, -4]);
  const dirVec = new THREE.Vector3().subVectors(tgt, orig);
  const totalLen = Math.max(0.8, dirVec.length());
  const beamDir = dirVec.normalize();
  const refUp = Math.abs(beamDir.y) > 0.92 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(beamDir, refUp).normalize();
  const realUp = new THREE.Vector3().crossVectors(right, beamDir).normalize();

  const rand = rng(hash(`dust3d:${seed}`));
  const motes = [];
  const tanHalf = Math.tan(clamp(spreadAngle, 0.05, 1.2));
  for (let i = 0; i < count; i++) {
    const d = 0.35 + Math.sqrt(rand()) * Math.max(0.2, totalLen - 0.5);
    const maxR = d * tanHalf;
    const ang = rand() * TAU;
    const rad = Math.sqrt(rand()) * maxR;
    motes.push({
      d,
      cx: Math.cos(ang) * rad,
      cy: Math.sin(ang) * rad,
      phase: rand() * TAU,
      freq: 0.55 + rand() * 0.9,
      amp: 0.04 + rand() * 0.08,
    });
  }

  const pos = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', attr);

  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size: 0.028,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const object = new THREE.Points(geo, mat);

  function update(tl = 0) {
    const t = Number(tl) || 0;
    for (let i = 0; i < count; i++) {
      const m = motes[i];
      const dx = m.cx + Math.sin(t * m.freq + m.phase) * m.amp;
      const dy = m.cy + Math.cos(t * m.freq * 0.8 + m.phase * 1.3) * m.amp;
      const dd = m.d + Math.sin(t * m.freq * 0.5 + m.phase * 0.7) * (m.amp * 0.6);
      const idx = i * 3;
      pos[idx] = orig.x + beamDir.x * dd + right.x * dx + realUp.x * dy;
      pos[idx + 1] = orig.y + beamDir.y * dd + right.y * dx + realUp.y * dy;
      pos[idx + 2] = orig.z + beamDir.z * dd + right.z * dx + realUp.z * dy;
    }
    attr.needsUpdate = true;
  }

  update(0);
  return { object, update };
}

// 7. Tàn lửa 3D bay lên xoắn ốc từ bếp lửa trại
export function create3DEmbers(origin, radius = 0.8, height = 2.6, count = 120, seed = 303) {
  const orig = toVec3(origin, [0, 0, 0]);
  const spanH = Math.max(0.5, height);
  const rand = rng(hash(`embers3d:${seed}`));
  const sparks = [];
  const colors = new Float32Array(count * 3);
  const cHot = new THREE.Color('#ffd36e');
  const cMid = new THREE.Color('#ff7a24');
  const cDeep = new THREE.Color('#e63b14');

  for (let i = 0; i < count; i++) {
    const heat = rand();
    const col = heat > 0.65 ? cHot : heat > 0.25 ? cMid : cDeep;
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
    sparks.push({
      startY: rand() * spanH,
      riseSpeed: 0.65 + rand() * 1.15,
      baseAngle: rand() * TAU,
      swirlSpeed: (rand() > 0.5 ? 1 : -1) * (0.9 + rand() * 1.6),
      baseRad: (0.12 + rand() * 0.88) * radius,
      phase: rand() * TAU,
    });
  }

  const pos = new Float32Array(count * 3);
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', attr);
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.036,
    vertexColors: true,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const object = new THREE.Points(geo, mat);

  function update(tl = 0) {
    const t = Math.max(0, Number(tl) || 0);
    for (let i = 0; i < count; i++) {
      const s = sparks[i];
      const yOff = ((s.startY + t * s.riseSpeed) % spanH);
      const liftRatio = yOff / spanH;
      const ang = s.baseAngle + t * s.swirlSpeed + Math.sin(t * 2.1 + s.phase) * 0.4;
      const rad = s.baseRad * (0.35 + liftRatio * 0.85);
      const idx = i * 3;
      pos[idx] = orig.x + Math.cos(ang) * rad;
      pos[idx + 1] = orig.y + yOff;
      pos[idx + 2] = orig.z + Math.sin(ang) * rad;
    }
    attr.needsUpdate = true;
  }

  update(0);
  return { object, update };
}

// 8. Chớp sét tất định (trả về cường độ 0..1 theo chu kỳ & pha)
export function deterministicLightning(tl = 0, period = 6.0, phase = 0.0) {
  const p = Math.max(0.5, Number(period) || 6.0);
  const local = (((Number(tl) || 0) - phase) % p + p) % p;
  if (local > 0.34) return 0;
  // Hai nháy chớp liên tiếp: nháy chính (0.04s) + nháy phụ (0.19s)
  const peak1 = Math.exp(-Math.pow((local - 0.045) / 0.028, 2));
  const peak2 = Math.exp(-Math.pow((local - 0.185) / 0.036, 2)) * 0.72;
  return clamp(Math.max(peak1, peak2), 0, 1);
}
