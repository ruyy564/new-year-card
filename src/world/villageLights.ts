import {
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  SphereGeometry,
  Vector3,
} from 'three';
import { FESTIVE_COLORS } from '../config';
import { mulberry32, range } from '../rng';
import { createGlowSprite } from '../fx/glow';
import { addSpiral, addString, createFestivePoints, createLightField } from '../fx/festivePoints';
import { HOUSES, houseYaw } from './village';

export interface VillageLights {
  group: Group;
  update(time: number): void;
  setPointScale(scale: number): void;
}

/** Тёплая праздничная палитра для уличных гирлянд. */
const WARM = [0xffd27a, 0xfff0d0, 0xff6b5a, 0x7dff9a, 0x6ad8ff];

const TREE = { x: 0, z: -28, y: 7.2, r: 1.5 };

function rotY(lx: number, lz: number, yaw: number) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: lx * c + lz * s, z: -lx * s + lz * c };
}

/**
 * Праздничная иллюминация деревни:
 * гирлянды между крышами, на карнизах домов, фонари на столбах,
 * маленькие ёлки в огоньках и подвесные гирлянды вдоль дороги.
 * Все лампочки собираются в один Points (общий шейдер с ёлкой).
 */
export function createVillageLights(): VillageLights {
  const rng = mulberry32(555);
  const group = new Group();
  const field = createLightField();

  // --- 1. Гирлянды между крышами домов (по коньку крыши) ---
  const anchor = (i: number, front: boolean): Vector3 => {
    const h = HOUSES[i];
    const yaw = houseYaw(h.x, h.z);
    const roofH = h.h * 0.62;
    const lz = front ? h.d / 2 : -h.d / 2;
    const p = rotY(0, lz, yaw);
    return new Vector3(h.x + p.x, h.h + roofH + 0.12, h.z + p.z);
  };

  const spans: [number, boolean, number, boolean, number][] = [
    [1, true, 0, true, 1.1],
    [0, false, 2, true, 1.5],
    [2, false, 4, true, 1.5],
    [4, false, 3, true, 1.4],
  ];
  for (const [a, af, b, bf, sag] of spans) {
    const from = anchor(a, af);
    const to = anchor(b, bf);
    addString(field, from, to, from.distanceTo(to) / 0.55, sag, WARM, rng, 0.21);
  }

  // Гирлянда от крыши дома D к ёлке
  {
    const from = anchor(3, false);
    const dir = new Vector3(TREE.x - from.x, 0, TREE.z - from.z).normalize();
    const to = new Vector3(TREE.x - dir.x * TREE.r, TREE.y, TREE.z - dir.z * TREE.r);
    addString(field, from, to, from.distanceTo(to) / 0.55, 1.5, WARM, rng, 0.21);
  }

  // --- 2. Гирлянды на карнизах домов ---
  HOUSES.forEach((h) => {
    const yaw = houseYaw(h.x, h.z);
    const lz = h.d / 2 + 0.48;
    const a = rotY(-(h.w / 2 + 0.35), lz, yaw);
    const b = rotY(h.w / 2 + 0.35, lz, yaw);
    const from = new Vector3(h.x + a.x, h.h + 0.06, h.z + a.z);
    const to = new Vector3(h.x + b.x, h.h + 0.06, h.z + b.z);
    addString(field, from, to, 9, 0.16, WARM, rng, 0.17);
  });

  // --- 3. Подвесные гирлянды вдоль дороги к деревне (на столбах) ---
  const poleMat = new MeshStandardMaterial({ color: 0x2f2740, roughness: 0.8 });
  const lampMat = new MeshBasicMaterial({ color: 0xffe2a8, toneMapped: false });
  const capMat = new MeshStandardMaterial({ color: 0x2b2233, roughness: 0.7 });
  const roadPosts: { x: number; z: number; h: number }[] = [
    { x: -6.2, z: -8.0, h: 3.7 },
    { x: -6.8, z: -14.2, h: 3.7 },
    { x: 9.8, z: -6.9, h: 3.7 },
    { x: 11.2, z: -13.2, h: 3.7 },
  ];
  const finialGeo = new SphereGeometry(0.11, 7, 6);
  for (const p of roadPosts) {
    const pole = new Mesh(new CylinderGeometry(0.06, 0.09, p.h, 6), poleMat);
    pole.position.set(p.x, p.h / 2, p.z);
    pole.castShadow = true;
    group.add(pole);
    const finial = new Mesh(finialGeo, lampMat);
    finial.position.set(p.x, p.h + 0.09, p.z);
    group.add(finial);
    const glow = createGlowSprite(0xffc070, 1.3, 0.45);
    glow.position.set(p.x, p.h + 0.09, p.z);
    group.add(glow);
  }
  addString(
    field,
    new Vector3(roadPosts[0].x, roadPosts[0].h, roadPosts[0].z),
    new Vector3(roadPosts[1].x, roadPosts[1].h, roadPosts[1].z),
    12,
    0.55,
    WARM,
    rng,
    0.2,
  );
  addString(
    field,
    new Vector3(roadPosts[2].x, roadPosts[2].h, roadPosts[2].z),
    new Vector3(roadPosts[3].x, roadPosts[3].h, roadPosts[3].z),
    12,
    0.55,
    WARM,
    rng,
    0.2,
  );

  // --- 4. Фонарики на столбах вокруг площади ---
  const postGeo = new CylinderGeometry(0.075, 0.1, 2.6, 6);
  const lampGeo = new SphereGeometry(0.17, 8, 7);
  const capGeo = new ConeGeometry(0.18, 0.18, 6);
  const lanterns: [number, number][] = [
    [-8.7, -23.0],
    [7.2, -21.6],
    [-8.4, -33.4],
    [1.0, -37.8],
  ];
  for (const [x, z] of lanterns) {
    const post = new Mesh(postGeo, poleMat);
    post.position.set(x, 1.3, z);
    post.castShadow = true;
    group.add(post);

    const lamp = new Mesh(lampGeo, lampMat);
    lamp.position.set(x, 2.72, z);
    group.add(lamp);

    const cap = new Mesh(capGeo, capMat);
    cap.position.set(x, 2.92, z);
    group.add(cap);

    const glow = createGlowSprite(0xffb964, 2.1, 0.5);
    glow.position.set(x, 2.72, z);
    group.add(glow);
  }

  // --- 5. Маленькие ёлки в огоньках по краю площади ---
  const smallTrees: [number, number, number][] = [
    [6.8, -16.2, 0.95],
    [-6.6, -24.8, 0.85],
    [5.4, -32.0, 0.9],
    [-6.2, -36.0, 1.0],
  ];
  const trunkMat = new MeshStandardMaterial({ color: 0x2b1d16, roughness: 0.95, flatShading: true });
  const smallGreen = new MeshStandardMaterial({ color: 0x144834, roughness: 0.92, flatShading: true });
  const smallSnow = new MeshStandardMaterial({ color: 0xe8f0ff, roughness: 0.86, flatShading: true });
  const starMat = new MeshBasicMaterial({ color: 0xffe7ad, toneMapped: false });
  const coneGeo = new ConeGeometry(1, 1, 8);
  const tiers = [
    { r: 1.05, h: 1.5, y: 0.95 },
    { r: 0.72, h: 1.3, y: 1.8 },
  ];
  const profile = (y: number): number => {
    let r = 0;
    let found = false;
    for (const t of tiers) {
      const bottom = t.y - t.h / 2;
      const top = t.y + t.h / 2;
      if (y >= bottom && y <= top) {
        r = Math.max(r, t.r * (1 - (y - bottom) / t.h));
        found = true;
      }
    }
    return found ? r : 0.08;
  };

  for (const [x, z, s] of smallTrees) {
    const tree = new Group();
    tree.position.set(x, 0, z);

    const trunk = new Mesh(new CylinderGeometry(0.1, 0.15, 0.7, 6), trunkMat);
    trunk.position.y = 0.35;
    tree.add(trunk);

    for (const t of tiers) {
      const cone = new Mesh(coneGeo, smallGreen);
      cone.position.y = t.y * s;
      cone.scale.set(t.r * s, t.h * s, t.r * s);
      cone.castShadow = true;
      tree.add(cone);

      const sh = t.h * 0.5 * s;
      const snow = new Mesh(coneGeo, smallSnow);
      snow.position.y = (t.y + t.h / 2 + 0.04) * s - sh / 2;
      snow.scale.set(t.r * 0.58 * s, sh, t.r * 0.58 * s);
      tree.add(snow);
    }

    const star = new Mesh(new OctahedronGeometry(0.13 * s + 0.04, 0), starMat);
    star.position.y = 2.45 * s + 0.14;
    star.scale.set(1, 1.4, 1);
    tree.add(star);
    group.add(tree);

    addSpiral(
      field,
      x,
      z,
      (y) => profile(y / s) * s,
      0.75 * s,
      2.35 * s,
      2.6,
      52,
      FESTIVE_COLORS,
      rng,
      0.16,
      range(rng, 0, 6),
    );
  }

  const { points, material } = createFestivePoints(field);
  group.add(points);

  return {
    group,
    update(time: number) {
      material.uniforms.uTime.value = time;
    },
    setPointScale(scale: number) {
      material.uniforms.uScale.value = scale;
    },
  };
}