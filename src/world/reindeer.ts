import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
} from 'three';
import { limb } from '../parts';
import { createGlowSprite } from '../fx/glow';
import type { Character } from './dedMoroz';

export interface ReindeerOptions {
  rudolph?: boolean;
  scale?: number;
  seed?: number;
}

/** Северный олень: корпус, шея, голова с ветвистыми рогами и 4 ноги. Нос — по желанию (Рудольф). */
export function createReindeer(opts: ReindeerOptions = {}): Character {
  const { rudolph = false, scale = 1, seed = 1 } = opts;
  const phase = seed * 1.37;
  const group = new Group();

  const fur = new MeshStandardMaterial({ color: 0x7b4a2c, roughness: 0.9, flatShading: true });
  const furLight = new MeshStandardMaterial({ color: 0x965d36, roughness: 0.9, flatShading: true });
  const muzzle = new MeshStandardMaterial({ color: 0xd6b08a, roughness: 0.9, flatShading: true });
  const dark = new MeshStandardMaterial({ color: 0x251913, roughness: 0.9, flatShading: true });
  const bone = new MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.8, flatShading: true });
  const white = new MeshStandardMaterial({ color: 0xf3f6ff, roughness: 0.9, flatShading: true });
  const noseRed = new MeshBasicMaterial({ color: 0xff5a4a, toneMapped: false });

  // Корпус
  const body = new Mesh(new SphereGeometry(0.5, 10, 8), fur);
  body.scale.set(1.3, 0.8, 0.72);
  body.position.set(0, 1.02, 0);
  body.castShadow = true;
  group.add(body);

  const chest = new Mesh(new SphereGeometry(0.4, 9, 7), fur);
  chest.scale.set(0.85, 0.95, 0.9);
  chest.position.set(0.52, 1.1, 0);
  group.add(chest);

  const rump = new Mesh(new SphereGeometry(0.4, 9, 7), fur);
  rump.scale.set(0.9, 0.9, 0.85);
  rump.position.set(-0.5, 1.02, 0);
  group.add(rump);

  // Хвост
  const tail = new Mesh(new SphereGeometry(0.09, 6, 5), white);
  tail.position.set(-0.86, 1.2, 0);
  group.add(tail);

  // Шея
  group.add(limb(new Vector3(0.6, 1.25, 0), new Vector3(0.94, 1.72, 0), 0.17, 0.22, fur, 7));

  // Голова
  const head = new Group();
  head.position.set(0.95, 1.76, 0);
  group.add(head);

  const skull = new Mesh(new SphereGeometry(0.21, 8, 7), fur);
  skull.scale.set(1.15, 0.95, 0.9);
  skull.castShadow = true;
  head.add(skull);

  const snout = new Mesh(new SphereGeometry(0.14, 7, 6), muzzle);
  snout.scale.set(1.25, 0.85, 0.85);
  snout.position.set(0.19, -0.05, 0);
  head.add(snout);

  const nose = new Mesh(new SphereGeometry(0.06, 6, 5), rudolph ? noseRed : dark);
  nose.position.set(0.335, -0.08, 0);
  head.add(nose);

  if (rudolph) {
    const noseGlow = createGlowSprite(0xff5a4a, 1.0, 0.55);
    noseGlow.position.copy(nose.position);
    head.add(noseGlow);
  }

  for (const sz of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(0.032, 5, 4), dark);
    eye.position.set(0.12, 0.05, sz * 0.13);
    head.add(eye);

    const ear = new Mesh(new ConeGeometry(0.07, 0.2, 5), furLight);
    ear.position.set(-0.06, 0.17, sz * 0.17);
    ear.rotation.set(sz * 0.55, 0, 0.45);
    head.add(ear);
  }

  // Ветвистые рога (зеркально)
  const antlers = new Group();
  antlers.position.set(-0.02, 0.14, 0);
  head.add(antlers);
  for (const sz of [-1, 1]) {
    const base = new Vector3(0, 0, sz * 0.08);
    const mid = new Vector3(-0.12, 0.42, sz * 0.26);
    const tip = new Vector3(0.1, 0.82, sz * 0.34);
    antlers.add(limb(base, mid, 0.035, 0.05, bone, 5));
    antlers.add(limb(mid, tip, 0.024, 0.035, bone, 5));
    antlers.add(limb(mid, new Vector3(0.2, 0.52, sz * 0.2), 0.02, 0.03, bone, 5));
    antlers.add(limb(new Vector3(-0.02, 0.6, sz * 0.3), new Vector3(0.18, 0.74, sz * 0.3), 0.02, 0.028, bone, 5));
    antlers.add(limb(new Vector3(-0.1, 0.45, sz * 0.27), new Vector3(-0.3, 0.62, sz * 0.3), 0.02, 0.028, bone, 5));
  }

  // Ноги с копытами
  const legs: [number, number, number][] = [
    [0.42, 0.22, 0.04],
    [0.42, -0.22, 0.04],
    [-0.48, 0.22, -0.03],
    [-0.48, -0.22, -0.03],
  ];
  for (const [lx, lz, dx] of legs) {
    group.add(limb(new Vector3(lx, 0.86, lz), new Vector3(lx + dx, 0.08, lz), 0.05, 0.085, fur, 6));
    const hoof = new Mesh(new CylinderGeometry(0.055, 0.068, 0.1, 6), dark);
    hoof.position.set(lx + dx, 0.05, lz);
    group.add(hoof);
  }

  group.scale.setScalar(scale);

  return {
    group,
    update(time: number) {
      head.rotation.z = Math.sin(time * 0.9 + phase) * 0.09;
      head.rotation.y = Math.sin(time * 0.5 + phase * 2.0) * 0.13;
      tail.position.z = Math.sin(time * 3.1 + phase) * 0.035;
    },
  };
}

/** Сани с подарками: полозья с загнутыми носками, кузов, спинка, подарки. */
export function createSleigh(): Group {
  const group = new Group();
  const red = new MeshStandardMaterial({ color: 0x8c2b33, roughness: 0.6, flatShading: true });
  const gold = new MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.35, metalness: 0.5, flatShading: true });
  const dark = new MeshStandardMaterial({ color: 0x2c2030, roughness: 0.7, flatShading: true });
  const ribbon = new MeshStandardMaterial({ color: 0xfff1d0, roughness: 0.6 });

  // Полозья, загнутые носки и стойки
  for (const sz of [-0.46, 0.46]) {
    const rail = new Mesh(new BoxGeometry(2.1, 0.09, 0.09), dark);
    rail.position.set(-0.05, 0.1, sz);
    rail.castShadow = true;
    group.add(rail);

    const tip = new Mesh(new BoxGeometry(0.62, 0.09, 0.09), dark);
    tip.position.set(1.16, 0.3, sz);
    tip.rotation.z = 0.9;
    group.add(tip);

    for (const px of [-0.75, 0.55]) {
      const strut = new Mesh(new BoxGeometry(0.08, 0.44, 0.08), dark);
      strut.position.set(px, 0.36, sz);
      group.add(strut);
    }
  }

  // Кузов
  const body = new Mesh(new BoxGeometry(1.75, 0.3, 0.95), red);
  body.position.set(-0.05, 0.62, 0);
  body.castShadow = true;
  group.add(body);

  // Бортики с золотой полосой
  for (const sz of [-0.47, 0.47]) {
    const side = new Mesh(new BoxGeometry(1.75, 0.28, 0.07), red);
    side.position.set(-0.05, 0.86, sz);
    group.add(side);

    const stripe = new Mesh(new BoxGeometry(1.78, 0.06, 0.09), gold);
    stripe.position.set(-0.05, 0.85, sz);
    group.add(stripe);
  }

  // Спинка
  const back = new Mesh(new BoxGeometry(0.08, 0.62, 0.95), red);
  back.position.set(-0.94, 0.95, 0);
  back.castShadow = true;
  group.add(back);

  const backTop = new Mesh(new BoxGeometry(0.13, 0.08, 1.0), gold);
  backTop.position.set(-0.94, 1.28, 0);
  group.add(backTop);

  // Подарки в санях
  const gifts: [number, number, number, number, number][] = [
    [-0.5, 0.92, 0.08, 0.42, 0xc0392b],
    [-0.08, 0.9, -0.18, 0.34, 0x2f8f5e],
    [0.28, 0.92, 0.16, 0.4, 0x4a5fc0],
    [-0.3, 1.22, -0.05, 0.3, 0xd9a84e],
  ];
  for (const [gx, gy, gz, size, hex] of gifts) {
    const boxMat = new MeshStandardMaterial({ color: hex, roughness: 0.55, flatShading: true });
    const box = new Mesh(new BoxGeometry(size, size * 0.85, size), boxMat);
    box.position.set(gx, gy, gz);
    box.rotation.y = (gx + gz) * 1.7;
    box.castShadow = true;
    group.add(box);

    const ribA = new Mesh(new BoxGeometry(size * 1.04, size * 0.88, 0.07), ribbon);
    ribA.position.copy(box.position);
    ribA.rotation.y = box.rotation.y;
    group.add(ribA);

    const ribB = new Mesh(new BoxGeometry(0.07, size * 0.88, size * 1.04), ribbon);
    ribB.position.copy(box.position);
    ribB.rotation.y = box.rotation.y;
    group.add(ribB);
  }

  return group;
}

/** Упряжка: олень с красным носом + сани с подарками + упряжь и бубенчик. */
export function createDeerTeam(): Character {
  const group = new Group();

  const deer = createReindeer({ rudolph: true, scale: 0.82, seed: 1 });
  deer.group.position.set(2.15, 0, 0);
  group.add(deer.group);

  group.add(createSleigh());

  const ropeMat = new MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.9 });
  for (const sz of [-0.13, 0.13]) {
    group.add(limb(new Vector3(0.8, 0.82, sz * 2.3), new Vector3(2.6, 1.12, sz), 0.022, 0.022, ropeMat, 4));
  }

  const bell = new Mesh(
    new SphereGeometry(0.07, 6, 5),
    new MeshStandardMaterial({ color: 0xffd166, roughness: 0.3, metalness: 0.6, flatShading: true }),
  );
  bell.position.set(2.76, 1.16, 0);
  group.add(bell);

  return {
    group,
    update(time: number) {
      deer.update(time);
    },
  };
}
