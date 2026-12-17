import { Color, ConeGeometry, CylinderGeometry, Group, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';
import { mulberry32, range } from '../rng';

interface TreeSpot {
  x: number;
  z: number;
  s: number;
  rot: number;
}

/** Ярусы ёлки: радиус, высота и центр по Y для единичного масштаба. */
const TIERS = [
  { r: 1.6, h: 2.4, y: 1.5 },
  { r: 1.25, h: 2.1, y: 2.9 },
  { r: 0.9, h: 1.8, y: 4.2 },
];

/** Зимний лес из instanced-ёлок: ствол + 3 яруса + снежные шапки. */
export function createForest(): Group {
  const rng = mulberry32(7);
  const spots: TreeSpot[] = [];
  const push = (x: number, z: number, s: number) =>
    spots.push({ x, z, s, rot: range(rng, 0, Math.PI * 2) });

  // 1) Деревья вдоль «коридора» полёта — дают параллакс
  for (let z = 30; z > -10; z -= 3.1) {
    for (const side of [-1, 1]) {
      if (rng() < 0.22) continue;
      push(side * range(rng, 5.0, 10.5), z + range(rng, -1.2, 1.2), range(rng, 0.95, 1.6));
    }
  }

  // 2) Лесная масса по обе стороны
  let guard = 0;
  while (spots.length < 170 && guard++ < 6000) {
    const x = range(rng, -52, 52);
    const z = range(rng, -22, 34);
    if (Math.abs(x) < 4.2 && z > -12) continue; // коридор камеры
    if (Math.hypot(x, z + 28) < 18) continue; // поляна деревни
    push(x, z, range(rng, 0.85, 1.75));
  }

  // 3) Дальние силуэты за деревней
  for (let i = 0; i < 46; i++) {
    push(range(rng, -60, 60), range(rng, -68, -48), range(rng, 1.7, 2.6));
  }

  const group = new Group();
  const dummy = new Object3D();
  const color = new Color();

  const cone = new ConeGeometry(1, 1, 7);
  const tiersMat = new MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
    flatShading: true,
  });
  const snowMat = new MeshStandardMaterial({
    color: 0xe6eeff,
    roughness: 0.88,
    metalness: 0,
    flatShading: true,
  });
  const trunkMat = new MeshStandardMaterial({ color: 0x2b1d16, roughness: 0.95, flatShading: true });

  const tierMesh = new InstancedMesh(cone, tiersMat, spots.length * TIERS.length);
  const snowMesh = new InstancedMesh(cone, snowMat, spots.length * TIERS.length);
  const trunkMesh = new InstancedMesh(new CylinderGeometry(0.16, 0.28, 1.6, 6), trunkMat, spots.length);

  spots.forEach((t, i) => {
    color.setHSL(0.41 + rng() * 0.05, 0.34 + rng() * 0.14, 0.15 + rng() * 0.09);
    TIERS.forEach((tier, k) => {
      const idx = i * TIERS.length + k;
      dummy.rotation.set(0, t.rot, 0);
      dummy.position.set(t.x, tier.y * t.s, t.z);
      dummy.scale.set(tier.r * t.s, tier.h * t.s, tier.r * t.s);
      dummy.updateMatrix();
      tierMesh.setMatrixAt(idx, dummy.matrix);
      tierMesh.setColorAt(idx, color);

      const sh = tier.h * 0.52 * t.s;
      dummy.position.set(t.x, (tier.y + tier.h / 2 + 0.05) * t.s - sh / 2, t.z);
      dummy.scale.set(tier.r * 0.6 * t.s, sh, tier.r * 0.6 * t.s);
      dummy.updateMatrix();
      snowMesh.setMatrixAt(idx, dummy.matrix);
    });

    dummy.rotation.set(0, t.rot, 0);
    dummy.position.set(t.x, 0.8 * t.s, t.z);
    dummy.scale.set(t.s, t.s, t.s);
    dummy.updateMatrix();
    trunkMesh.setMatrixAt(i, dummy.matrix);
  });

  for (const mesh of [tierMesh, snowMesh, trunkMesh]) {
    mesh.castShadow = true;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  tierMesh.receiveShadow = true;

  return group;
}
