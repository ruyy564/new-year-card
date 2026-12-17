import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Group, Points, ShaderMaterial, Vector3 } from 'three';
import { mulberry32, range } from '../rng';

export interface Fireworks {
  group: Group;
  update(time: number, p: number): void;
  setPointScale(scale: number): void;
}

const SLOT_COUNT = 6;
const PARTICLES = 240;
const BURST_LIFE = 2.0;
const PERIOD = 2.7;
const ACTIVE_FROM = 0.72;

const PALETTES: [number, number][] = [
  [0xff5a6e, 0xffd27a],
  [0x64d8ff, 0xb08cff],
  [0xffe08a, 0xff8a4c],
  [0x7dffb0, 0x4ad6ff],
  [0xff7ac8, 0xffe1a8],
  [0x9db4ff, 0xffffff],
];

const FIREWORKS_VERT = /* glsl */ `
  attribute vec3 aDir;
  attribute vec3 aColor;
  attribute float aSize;
  uniform float uT;
  uniform float uLife;
  uniform float uFade;
  uniform float uScale;
  uniform vec3 uOrigin;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float k = clamp(uT / uLife, 0.0, 1.0);
    float ease = 1.0 - pow(1.0 - k, 2.7);
    vec3 p = uOrigin + aDir * ease;
    p.y -= 3.6 * uT * uT;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float flicker = 0.72 + 0.28 * sin(uT * 36.0 + aDir.x * 37.0 + aDir.y * 17.0);
    gl_PointSize = max(aSize * uScale * (1.0 - 0.4 * k) / max(-mv.z, 1.0), 1.0);
    vAlpha = pow(1.0 - k, 1.6) * flicker * uFade;
    vColor = aColor * (1.0 + 1.1 * (1.0 - k));
    gl_Position = projectionMatrix * mv;
  }
`;

const FIREWORKS_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = smoothstep(0.5, 0.04, d);
    float core = smoothstep(0.2, 0.0, d);
    gl_FragColor = vec4(vColor * a + vec3(1.0) * core * 0.5, a * vAlpha);
  }
`;

interface Slot {
  points: Points;
  mat: ShaderMaterial;
  colors: Float32Array;
  colorAttr: BufferAttribute;
  offset: number;
  cycle: number;
  seed: number;
}

/** Праздничный салют: 6 слотов-залпов, которые циклично вспыхивают над деревней. */
export function createFireworks(): Fireworks {
  const group = new Group();
  const slots: Slot[] = [];
  const rng = mulberry32(23);

  for (let s = 0; s < SLOT_COUNT; s++) {
    const positions = new Float32Array(PARTICLES * 3);
    const dirs = new Float32Array(PARTICLES * 3);
    const colors = new Float32Array(PARTICLES * 3);
    const sizes = new Float32Array(PARTICLES);
    for (let i = 0; i < PARTICLES; i++) {
      const u = rng() * 2 - 1;
      const phi = rng() * Math.PI * 2;
      const r = Math.sqrt(Math.max(0, 1 - u * u));
      const speed = range(rng, 7.5, 11.5) * (0.45 + 0.55 * Math.cbrt(rng()));
      dirs[i * 3] = Math.cos(phi) * r * speed;
      dirs[i * 3 + 1] = u * speed;
      dirs[i * 3 + 2] = Math.sin(phi) * r * speed;
      sizes[i] = range(rng, 0.28, 0.55);
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(positions, 3));
    geo.setAttribute('aDir', new BufferAttribute(dirs, 3));
    const colorAttr = new BufferAttribute(colors, 3);
    geo.setAttribute('aColor', colorAttr);
    geo.setAttribute('aSize', new BufferAttribute(sizes, 1));

    const mat = new ShaderMaterial({
      vertexShader: FIREWORKS_VERT,
      fragmentShader: FIREWORKS_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      uniforms: {
        uT: { value: 0 },
        uLife: { value: BURST_LIFE },
        uFade: { value: 1 },
        uScale: { value: 1000 },
        uOrigin: { value: new Vector3() },
      },
    });
    const points = new Points(geo, mat);
    points.frustumCulled = false;
    points.visible = false;
    group.add(points);
    slots.push({ points, mat, colors, colorAttr, offset: s * 0.45, cycle: -1, seed: s * 977 + 13 });
  }

  const colA = new Color();
  const colB = new Color();
  const col = new Color();

  return {
    group,
    update(time: number, p: number) {
      const active = p > ACTIVE_FROM;
      const fade = Math.min(1, Math.max(0, (p - ACTIVE_FROM) / 0.08));
      for (const slot of slots) {
        if (!active) {
          slot.points.visible = false;
          continue;
        }
        const tt = time + slot.offset;
        const cycle = Math.floor(tt / PERIOD);
        const local = tt - cycle * PERIOD;
        if (cycle !== slot.cycle) {
          slot.cycle = cycle;
          const brng = mulberry32(slot.seed + cycle * 7919);
          (slot.mat.uniforms.uOrigin.value as Vector3).set(
            range(brng, -20, 20),
            range(brng, 15, 24),
            range(brng, -48, -30),
          );
          const pal = PALETTES[Math.floor(brng() * PALETTES.length)];
          colA.setHex(pal[0]);
          colB.setHex(pal[1]);
          for (let i = 0; i < PARTICLES; i++) {
            const k = brng();
            col.copy(colA).lerp(colB, k);
            slot.colors[i * 3] = col.r;
            slot.colors[i * 3 + 1] = col.g;
            slot.colors[i * 3 + 2] = col.b;
          }
          slot.colorAttr.needsUpdate = true;
        }
        const visible = local < BURST_LIFE;
        slot.points.visible = visible;
        if (visible) {
          slot.mat.uniforms.uT.value = local;
          slot.mat.uniforms.uFade.value = fade;
        }
      }
    },
    setPointScale(scale: number) {
      for (const slot of slots) slot.mat.uniforms.uScale.value = scale;
    },
  };
}
