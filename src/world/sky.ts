import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  type Scene,
} from 'three';
import { PALETTE, QUALITY } from '../config';
import { mulberry32, range } from '../rng';
import { createGlowTexture } from '../fx/glow';

export interface Sky {
  update(time: number): void;
  setPointScale(scale: number): void;
}

const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  varying vec3 vDir;
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  void main() {
    float h = clamp(vDir.y, -1.0, 1.0);
    vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.24, h));
    col = mix(col, uTop, smoothstep(0.18, 0.68, h));
    col += uHorizon * 0.45 * (1.0 - smoothstep(-0.04, 0.3, abs(h)));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uScale;
  varying float vTwinkle;
  void main() {
    vTwinkle = 0.55 + 0.45 * sin(uTime * 1.3 + aPhase * 6.2831);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(-mv.z, 1.0);
    gl_Position = projectionMatrix * mv;
  }
`;

const STAR_FRAG = /* glsl */ `
  varying float vTwinkle;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.08, d) * vTwinkle;
    gl_FragColor = vec4(vec3(0.82, 0.9, 1.0) * a, a);
  }
`;

const AURORA_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURORA_FRAG = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform vec3 uColA;
  uniform vec3 uColB;

  float curtain(vec2 p) {
    return sin(p.x * 3.1 + uTime * 0.24 + uSeed) * 0.5
      + sin(p.x * 6.7 - uTime * 0.17 + p.y * 2.4 + uSeed * 1.7) * 0.3
      + sin(p.x * 12.5 + uTime * 0.11 + uSeed * 3.1) * 0.2;
  }

  void main() {
    float n = curtain(vec2(vUv.x * 2.6, vUv.y * 1.4 + uTime * 0.04));
    float band = smoothstep(0.08, 0.92, 0.5 + 0.5 * n);
    float vertical = smoothstep(0.0, 0.32, vUv.y) * (1.0 - smoothstep(0.5, 1.0, vUv.y));
    float rays = 0.65 + 0.35 * sin(vUv.x * 46.0 + sin(vUv.x * 9.0 + uTime * 0.3) * 2.0);
    float edge = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.86, 1.0, vUv.x));
    float alpha = band * vertical * rays * edge * uOpacity;
    vec3 col = mix(uColA, uColB, clamp(vUv.y * 1.3 - 0.1 + 0.25 * n, 0.0, 1.0));
    gl_FragColor = vec4(col * (0.5 + 0.6 * band), alpha);
  }
`;

/** Ночное небо: градиентный купол, мерцающие звёзды, полярное сияние, луна. */
export function createSky(scene: Scene): Sky {
  const rng = mulberry32(1337);

  // Купол
  const domeMat = new ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new Color(PALETTE.skyTop) },
      uMid: { value: new Color(PALETTE.skyMid) },
      uHorizon: { value: new Color(PALETTE.skyHorizon) },
    },
  });
  const dome = new Mesh(new SphereGeometry(190, 32, 24), domeMat);
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  scene.add(dome);

  // Звёзды
  const starCount = QUALITY.starCount;
  const sPos = new Float32Array(starCount * 3);
  const sSize = new Float32Array(starCount);
  const sPhase = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const y = range(rng, 0.03, 1);
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = range(rng, 0, Math.PI * 2);
    const R = 176;
    sPos[i * 3] = Math.cos(a) * r * R;
    sPos[i * 3 + 1] = y * R - 6;
    sPos[i * 3 + 2] = Math.sin(a) * r * R;
    sSize[i] = range(rng, 0.32, 0.95);
    sPhase[i] = rng();
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute('position', new BufferAttribute(sPos, 3));
  starGeo.setAttribute('aSize', new BufferAttribute(sSize, 1));
  starGeo.setAttribute('aPhase', new BufferAttribute(sPhase, 1));
  const starMat = new ShaderMaterial({
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1000 } },
  });
  const stars = new Points(starGeo, starMat);
  stars.frustumCulled = false;
  stars.renderOrder = -9;
  scene.add(stars);

  // Полярное сияние
  const auroraMats: ShaderMaterial[] = [];
  const auroraSpecs = [
    { pos: [0, 27, -86], size: [150, 38], a: 0x2ee6c8, b: 0x7a5cff, seed: 0.0, opacity: 0.34, rot: 0.02 },
    { pos: [-28, 31, -96], size: [120, 30], a: 0x46c2ff, b: 0xb05cff, seed: 2.3, opacity: 0.28, rot: -0.05 },
    { pos: [27, 25, -92], size: [110, 34], a: 0x3ef0a8, b: 0x4a7bff, seed: 5.1, opacity: 0.25, rot: 0.045 },
  ] as const;
  for (const spec of auroraSpecs) {
    const mat = new ShaderMaterial({
      vertexShader: AURORA_VERT,
      fragmentShader: AURORA_FRAG,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      blending: AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: spec.seed },
        uOpacity: { value: spec.opacity },
        uColA: { value: new Color(spec.a) },
        uColB: { value: new Color(spec.b) },
      },
    });
    const plane = new Mesh(new PlaneGeometry(spec.size[0], spec.size[1]), mat);
    plane.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    plane.rotation.z = spec.rot;
    plane.renderOrder = -8;
    scene.add(plane);
    auroraMats.push(mat);
  }

  // Луна
  const moon = new Mesh(
    new SphereGeometry(3.0, 32, 32),
    new MeshBasicMaterial({ color: 0xfff6dc, fog: false, toneMapped: false }),
  );
  moon.position.set(-30, 30, -95);
  scene.add(moon);

  const glowMat = new SpriteMaterial({
    map: createGlowTexture('rgba(255, 250, 235, 0.9)', 'rgba(150, 180, 255, 0.35)'),
    color: 0xbfd4ff,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    opacity: 0.45,
  });
  const glow = new Sprite(glowMat);
  glow.position.copy(moon.position);
  glow.scale.setScalar(22);
  scene.add(glow);

  return {
    update(time: number) {
      starMat.uniforms.uTime.value = time;
      for (const m of auroraMats) m.uniforms.uTime.value = time;
    },
    setPointScale(scale: number) {
      starMat.uniforms.uScale.value = scale;
    },
  };
}
