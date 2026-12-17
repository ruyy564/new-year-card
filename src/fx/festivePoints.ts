import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector3 } from 'three';
import type { Rng } from '../rng';

/** Общий шейдер новогодних огоньков: мерцание + мягкие ядра (используется на ёлке и в деревне). */
export const FESTIVE_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aPhase;
  attribute float aSize;
  uniform float uTime;
  uniform float uScale;
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    float tw = 0.5 + 0.5 * sin(uTime * 2.6 + aPhase * 6.2831 + position.y * 0.85);
    vTwinkle = tw;
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(-mv.z, 1.0) * (0.85 + 0.35 * tw);
    gl_Position = projectionMatrix * mv;
  }
`;

export const FESTIVE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c);
    float a = smoothstep(0.5, 0.06, d);
    float core = smoothstep(0.22, 0.0, d);
    vec3 col = vColor * (0.7 + 1.5 * vTwinkle) + vec3(1.0) * core * 0.6;
    gl_FragColor = vec4(col, a * (0.5 + 0.5 * vTwinkle));
  }
`;

/** Накопитель лампочек: все огоньки сцены собираются в один Points (один draw call). */
export interface LightField {
  positions: number[];
  colors: number[];
  phases: number[];
  sizes: number[];
}

export function createLightField(): LightField {
  return { positions: [], colors: [], phases: [], sizes: [] };
}

const _c = new Color();

export function addBulb(
  field: LightField,
  x: number,
  y: number,
  z: number,
  hex: number,
  rng: Rng,
  size: number,
): void {
  field.positions.push(x, y, z);
  _c.setHex(hex);
  field.colors.push(_c.r, _c.g, _c.b);
  field.phases.push(rng());
  field.sizes.push(size);
}

/** Гирлянда-нить между двумя точками с провисанием (парабола). */
export function addString(
  field: LightField,
  from: Vector3,
  to: Vector3,
  count: number,
  sag: number,
  palette: readonly number[],
  rng: Rng,
  size = 0.2,
): void {
  const n = Math.max(2, Math.round(count));
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = from.x + (to.x - from.x) * t;
    const z = from.z + (to.z - from.z) * t;
    const y = from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * sag;
    addBulb(field, x, y, z, palette[i % palette.length], rng, size * (0.85 + 0.3 * rng()));
  }
}

/** Спираль огоньков вокруг ёлки: profile(y) задаёт радиус кроны на высоте y. */
export function addSpiral(
  field: LightField,
  cx: number,
  cz: number,
  profile: (y: number) => number,
  y0: number,
  y1: number,
  turns: number,
  count: number,
  palette: readonly number[],
  rng: Rng,
  size = 0.18,
  angleOffset = 0.6,
): void {
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const y = y0 + t * (y1 - y0);
    const angle = t * Math.PI * 2 * turns + angleOffset;
    const r = profile(y) + 0.16;
    addBulb(
      field,
      cx + Math.cos(angle) * r,
      y,
      cz + Math.sin(angle) * r,
      palette[i % palette.length],
      rng,
      size * (0.85 + 0.3 * rng()),
    );
  }
}

export interface FestivePoints {
  points: Points;
  material: ShaderMaterial;
}

export function createFestivePoints(field: LightField): FestivePoints {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(field.positions), 3));
  geometry.setAttribute('aColor', new BufferAttribute(new Float32Array(field.colors), 3));
  geometry.setAttribute('aPhase', new BufferAttribute(new Float32Array(field.phases), 1));
  geometry.setAttribute('aSize', new BufferAttribute(new Float32Array(field.sizes), 1));

  const material = new ShaderMaterial({
    vertexShader: FESTIVE_VERT,
    fragmentShader: FESTIVE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uScale: { value: 1000 } },
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return { points, material };
}
