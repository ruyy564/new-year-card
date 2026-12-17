import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Points,
  ShaderMaterial,
  SRGBColorSpace,
} from 'three';
import { mulberry32, range } from '../rng';

export interface HouseSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  body: number;
  light: boolean;
}

/** Домики вокруг деревенской площади (центр — большая ёлка в (0, -28)). */
export const HOUSES: HouseSpec[] = [
  { x: -8.6, z: -19.5, w: 4.4, h: 3.1, d: 4.2, body: 0x4a3a63, light: true },
  { x: -3.4, z: -13.0, w: 3.8, h: 2.8, d: 3.6, body: 0x2f4a4e, light: true },
  { x: -11.8, z: -31.5, w: 4.6, h: 3.3, d: 4.4, body: 0x5c3340, light: true },
  { x: 12.5, z: -35.5, w: 4.2, h: 3.0, d: 4.0, body: 0x3c4166, light: false },
  { x: -2.5, z: -41.0, w: 5.0, h: 3.4, d: 4.2, body: 0x4a3a63, light: false },
];

/** Двускатная крыша: треугольная призма, конёк вдоль оси Z... точнее вдоль X. */
function makePrismGeometry(width: number, depth: number, height: number): BufferGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const pos = new Float32Array([
    // фронтальный фронтон (+Z)
    -hw, 0, hd, hw, 0, hd, 0, height, hd,
    // задний фронтон (-Z)
    hw, 0, -hd, -hw, 0, -hd, 0, height, -hd,
    // левый скат
    -hw, 0, -hd, -hw, 0, hd, 0, height, hd,
    -hw, 0, -hd, 0, height, hd, 0, height, -hd,
    // правый скат
    hw, 0, hd, hw, 0, -hd, 0, height, -hd,
    hw, 0, hd, 0, height, -hd, 0, height, hd,
  ]);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Текстура светящегося окна с переплётом. */
function makeWindowTexture(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#ffedb5');
  grad.addColorStop(1, '#ffb14e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#2a1a14';
  g.fillRect(0, 0, 128, 10);
  g.fillRect(0, 118, 128, 10);
  g.fillRect(0, 0, 10, 128);
  g.fillRect(118, 0, 10, 128);
  g.fillRect(59, 0, 10, 128);
  g.fillRect(0, 59, 128, 10);
  const tex = new CanvasTexture(c);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

const SMOKE_VERT = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    float life = fract(uTime * 0.085 + aSeed * 7.31);
    vec3 p = position;
    p.y += life * 6.5;
    p.x += sin(uTime * 0.7 + aSeed * 12.0) * (0.15 + life * 0.8) - life * 1.4;
    p.z += cos(uTime * 0.5 + aSeed * 9.0) * life * 0.7;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (0.32 + life * 1.5) * uScale / max(-mv.z, 1.0);
    vAlpha = smoothstep(0.0, 0.14, life) * (1.0 - life) * 0.3;
    gl_Position = projectionMatrix * mv;
  }
`;

const SMOKE_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.05, d);
    gl_FragColor = vec4(uColor, a * vAlpha);
  }
`;

function createSmoke(x: number, y: number, z: number, rng: () => number) {
  const N = 16;
  const pos = new Float32Array(N * 3);
  const seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = x + range(rng, -0.12, 0.12);
    pos[i * 3 + 1] = y + range(rng, -0.1, 0.1);
    pos[i * 3 + 2] = z + range(rng, -0.12, 0.12);
    seeds[i] = rng();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new BufferAttribute(seeds, 1));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: SMOKE_VERT,
    fragmentShader: SMOKE_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 1000 },
      uColor: { value: new Color(0.42, 0.47, 0.6) },
    },
  });
  const points = new Points(geo, material);
  points.frustumCulled = false;
  return { points, material };
}

export interface Village {
  group: Group;
  update(time: number): void;
  setPointScale(scale: number): void;
}

/** Поворот домика: фасадом (+Z) к большой ёлке в точке (0, -28). */
export const houseYaw = (x: number, z: number): number => Math.atan2(-x, -28 - z);

/** Новогодняя деревня: домики со светящимися окнами, дымом из труб и тёплым светом. */
export function createVillage(): Village {
  const rng = mulberry32(99);
  const group = new Group();

  const windowMat = new MeshBasicMaterial({ map: makeWindowTexture(), toneMapped: false });
  const roofMat = new MeshStandardMaterial({ color: 0xe6eeff, roughness: 0.88, flatShading: true });
  const trimMat = new MeshStandardMaterial({ color: 0x7a2f3d, roughness: 0.8 });
  const darkMat = new MeshStandardMaterial({ color: 0x24161a, roughness: 0.9 });
  const wallMats = new Map<number, MeshStandardMaterial>();
  const wallMat = (c: number) => {
    let m = wallMats.get(c);
    if (!m) {
      m = new MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true });
      wallMats.set(c, m);
    }
    return m;
  };

  const smokeMats: ShaderMaterial[] = [];
  const winGeo = new PlaneGeometry(0.9, 0.9);

  for (const spec of HOUSES) {
    const house = new Group();
    house.position.set(spec.x, 0, spec.z);
    house.rotation.y = houseYaw(spec.x, spec.z); // фасадом к ёлке

    const { w, h, d } = spec;
    const body = new Mesh(new BoxGeometry(w, h, d), wallMat(spec.body));
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    house.add(body);

    const roofH = h * 0.62;
    const roof = new Mesh(makePrismGeometry(w + 0.9, d + 0.9, roofH), roofMat);
    roof.position.y = h;
    roof.castShadow = true;
    house.add(roof);

    const trim = new Mesh(new BoxGeometry(w + 0.95, 0.14, d + 0.95), trimMat);
    trim.position.y = h + 0.04;
    house.add(trim);

    for (const sx of [-1, 1]) {
      const win = new Mesh(winGeo, windowMat);
      win.position.set(sx * w * 0.25, h * 0.56, d / 2 + 0.02);
      house.add(win);

      const sideWin = new Mesh(winGeo, windowMat);
      sideWin.position.set(sx * (w / 2 + 0.02), h * 0.56, 0);
      sideWin.rotation.y = (sx * Math.PI) / 2;
      house.add(sideWin);
    }

    const door = new Mesh(new PlaneGeometry(0.78, 1.5), darkMat);
    door.position.set(0, 0.75, d / 2 + 0.025);
    house.add(door);

    const chimX = w * 0.2;
    const chimZ = -d * 0.1;
    const chimney = new Mesh(new BoxGeometry(0.46, 1.6, 0.46), trimMat);
    chimney.position.set(chimX, h + roofH * 0.72 + 0.55, chimZ);
    chimney.castShadow = true;
    house.add(chimney);

    const smoke = createSmoke(chimX, h + roofH * 0.72 + 1.35, chimZ, rng);
    smokeMats.push(smoke.material);
    house.add(smoke.points);

    if (spec.light) {
      const warm = new PointLight(0xffb35c, 12, 12, 2);
      warm.position.set(0, h * 0.62, d / 2 + 1.4);
      house.add(warm);
    }

    group.add(house);
  }

  return {
    group,
    update(time: number) {
      for (const m of smokeMats) m.uniforms.uTime.value = time;
    },
    setPointScale(scale: number) {
      for (const m of smokeMats) m.uniforms.uScale.value = scale;
    },
  };
}
