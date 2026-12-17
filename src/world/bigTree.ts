import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  PointLight,
  Sprite,
  SpriteMaterial,
} from 'three';
import { FESTIVE_COLORS } from '../config';
import { mulberry32, range } from '../rng';
import { createGlowTexture } from '../fx/glow';
import { addSpiral, createFestivePoints, createLightField } from '../fx/festivePoints';

export interface BigTree {
  group: Group;
  update(time: number): void;
  setPointScale(scale: number): void;
}

/** Ярусы большой ёлки (центр в (0, 0, -28)). */
const TIERS = [
  { r: 4.3, h: 2.6, y: 2.0 },
  { r: 3.75, h: 2.4, y: 3.5 },
  { r: 3.2, h: 2.2, y: 4.9 },
  { r: 2.65, h: 2.1, y: 6.2 },
  { r: 2.1, h: 2.0, y: 7.5 },
  { r: 1.5, h: 1.9, y: 8.8 },
];

const TREE_X = 0;
const TREE_Z = -28;
const STAR_Y = 10.55;

/** Радиус видимой поверхности ёлки на высоте y (для гирлянды и шаров). */
function radiusAt(y: number): number {
  let r = 0;
  let found = false;
  for (const t of TIERS) {
    const bottom = t.y - t.h / 2;
    const top = t.y + t.h / 2;
    if (y >= bottom && y <= top) {
      r = Math.max(r, t.r * (1 - (y - bottom) / t.h));
      found = true;
    }
  }
  if (found) return r;
  const first = TIERS[0];
  return y < first.y - first.h / 2 ? first.r : 0.05;
}

/** Главная ёлка деревни: ярусы со снегом, гирлянда-спираль, шары, звезда, подарки. */
export function createBigTree(): BigTree {
  const rng = mulberry32(11);
  const group = new Group();
  group.position.set(TREE_X, 0, TREE_Z);

  // Ствол
  const trunk = new Mesh(
    new CylinderGeometry(0.55, 0.8, 2.4, 8),
    new MeshStandardMaterial({ color: 0x2b1d16, roughness: 0.95, flatShading: true }),
  );
  trunk.position.y = 1.2;
  trunk.castShadow = true;
  group.add(trunk);

  // Ярусы + снежные шапки
  const cone = new ConeGeometry(1, 1, 10);
  const greenMat = new MeshStandardMaterial({
    color: 0x10402f,
    roughness: 0.92,
    metalness: 0,
    flatShading: true,
  });
  const snowMat = new MeshStandardMaterial({
    color: 0xe8f0ff,
    roughness: 0.86,
    metalness: 0,
    flatShading: true,
  });
  for (const tier of TIERS) {
    const tierMesh = new Mesh(cone, greenMat);
    tierMesh.position.y = tier.y;
    tierMesh.scale.set(tier.r, tier.h, tier.r);
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    group.add(tierMesh);

    const sh = tier.h * 0.52;
    const snowMesh = new Mesh(cone, snowMat);
    snowMesh.position.y = tier.y + tier.h / 2 + 0.05 - sh / 2;
    snowMesh.scale.set(tier.r * 0.6, sh, tier.r * 0.6);
    snowMesh.castShadow = true;
    group.add(snowMesh);
  }

  const dummy = new Object3D();
  const color = new Color();

  // Шары-игрушки
  const ORNAMENTS = 110;
  const ornMat = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0.2,
    flatShading: true,
  });
  const ornMesh = new InstancedMesh(new IcosahedronGeometry(0.22, 1), ornMat, ORNAMENTS);
  for (let i = 0; i < ORNAMENTS; i++) {
    const y = range(rng, 2.0, 9.5);
    const a = range(rng, 0, Math.PI * 2);
    const r = radiusAt(y) + 0.14;
    dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    dummy.rotation.set(rng() * 3, rng() * 3, rng() * 3);
    dummy.scale.setScalar(range(rng, 0.8, 1.2));
    dummy.updateMatrix();
    ornMesh.setMatrixAt(i, dummy.matrix);
    color.setHex(FESTIVE_COLORS[Math.floor(rng() * FESTIVE_COLORS.length)]);
    ornMesh.setColorAt(i, color);
  }
  ornMesh.instanceMatrix.needsUpdate = true;
  if (ornMesh.instanceColor) ornMesh.instanceColor.needsUpdate = true;
  ornMesh.castShadow = true;
  group.add(ornMesh);

  // Гирлянда-спираль из мерцающих огоньков
  const lightField = createLightField();
  addSpiral(lightField, 0, 0, radiusAt, 1.75, 10.15, 7.5, 320, FESTIVE_COLORS, rng, 0.2);
  const festive = createFestivePoints(lightField);
  group.add(festive.points);

  // Звезда на макушке
  const star = new Mesh(
    new OctahedronGeometry(0.55, 0),
    new MeshBasicMaterial({ color: 0xffe7ad, toneMapped: false }),
  );
  star.position.y = STAR_Y;
  star.scale.set(1, 1.45, 1);
  group.add(star);

  const starGlowMat = new SpriteMaterial({
    map: createGlowTexture('rgba(255, 240, 200, 0.95)', 'rgba(255, 190, 90, 0.4)'),
    color: 0xffcf80,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    opacity: 0.5,
  });
  const starGlow = new Sprite(starGlowMat);
  starGlow.position.set(0, STAR_Y, 0);
  starGlow.scale.setScalar(4.2);
  group.add(starGlow);

  const starLight = new PointLight(0xffcf8a, 16, 24, 2);
  starLight.position.set(0, STAR_Y - 0.3, 1.0);
  group.add(starLight);

  const midLight = new PointLight(0xffb066, 12, 16, 2);
  midLight.position.set(0, 4.6, 4.8);
  group.add(midLight);

  // Подарки под ёлкой
  const ribbonMat = new MeshStandardMaterial({ color: 0xfff1d0, roughness: 0.6 });
  for (let i = 0; i < 9; i++) {
    const gift = new Group();
    const a = range(rng, 0, Math.PI * 2);
    const rad = range(rng, 4.9, 6.1);
    gift.position.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
    gift.rotation.y = range(rng, 0, Math.PI * 2);
    const sx = range(rng, 0.75, 1.25);
    const sy = range(rng, 0.6, 1.05);
    const sz = range(rng, 0.75, 1.25);
    const boxMat = new MeshStandardMaterial({
      color: FESTIVE_COLORS[Math.floor(rng() * FESTIVE_COLORS.length)],
      roughness: 0.55,
    });
    const box = new Mesh(new BoxGeometry(sx, sy, sz), boxMat);
    box.position.y = sy / 2;
    box.castShadow = true;
    gift.add(box);
    const ribA = new Mesh(new BoxGeometry(sx * 1.04, sy * 1.04, 0.16), ribbonMat);
    ribA.position.y = sy / 2;
    gift.add(ribA);
    const ribB = new Mesh(new BoxGeometry(0.16, sy * 1.04, sz * 1.04), ribbonMat);
    ribB.position.y = sy / 2;
    gift.add(ribB);
    group.add(gift);
  }

  return {
    group,
    update(time: number) {
      festive.material.uniforms.uTime.value = time;
      star.rotation.y = time * 0.75;
      const pulse = 1 + Math.sin(time * 2.3) * 0.07;
      star.scale.set(pulse, 1.45 * pulse, pulse);
      starGlow.scale.setScalar(4.2 * (0.92 + 0.1 * Math.sin(time * 2.1)));
      starGlowMat.opacity = 0.45 + 0.1 * Math.sin(time * 2.6);
    },
    setPointScale(scale: number) {
      festive.material.uniforms.uScale.value = scale;
    },
  };
}

