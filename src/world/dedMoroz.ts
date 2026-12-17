import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OctahedronGeometry,
  PointLight,
  SphereGeometry,
  Vector3,
} from 'three';
import { limb } from '../parts';
import { createGlowSprite } from '../fx/glow';

export interface Character {
  group: Group;
  update(time: number): void;
}

/** Дед Мороз: красный кафтан с мехом, борода, шапка, посох со звездой и мешок с подарками. */
export function createDedMoroz(): Character {
  const group = new Group();

  const red = new MeshStandardMaterial({ color: 0xa51f2b, roughness: 0.72, flatShading: true });
  const fur = new MeshStandardMaterial({ color: 0xf3f6ff, roughness: 0.9, flatShading: true });
  const skin = new MeshStandardMaterial({ color: 0xf0c39b, roughness: 0.8, flatShading: true });
  const skinRed = new MeshStandardMaterial({ color: 0xe08e76, roughness: 0.8, flatShading: true });
  const dark = new MeshStandardMaterial({ color: 0x241820, roughness: 0.85 });
  const gold = new MeshStandardMaterial({ color: 0xffd166, roughness: 0.35, metalness: 0.4, flatShading: true });
  const wood = new MeshStandardMaterial({ color: 0xe9dfca, roughness: 0.7 });
  const sackMat = new MeshStandardMaterial({ color: 0xc9a26b, roughness: 0.95, flatShading: true });
  const starMat = new MeshBasicMaterial({ color: 0xffe2a0, toneMapped: false });
  const giftRed = new MeshStandardMaterial({ color: 0xc0392b, roughness: 0.55, flatShading: true });
  const giftGreen = new MeshStandardMaterial({ color: 0x2f8f5e, roughness: 0.55, flatShading: true });
  const ribbon = new MeshStandardMaterial({ color: 0xfff1d0, roughness: 0.6 });

  // Валенки
  for (const sx of [-1, 1]) {
    const boot = new Mesh(new BoxGeometry(0.26, 0.2, 0.42), fur);
    boot.position.set(sx * 0.17, 0.1, 0.06);
    group.add(boot);
  }

  // Кафтан (усечённый конус) + меховая опушка + передняя полоса + пояс
  const coat = new Mesh(new CylinderGeometry(0.34, 0.62, 1.35, 9), red);
  coat.position.y = 0.95;
  coat.castShadow = true;
  group.add(coat);

  const hem = new Mesh(new CylinderGeometry(0.62, 0.67, 0.2, 9), fur);
  hem.position.y = 0.36;
  group.add(hem);

  const placket = new Mesh(new BoxGeometry(0.15, 1.3, 0.07), fur);
  placket.position.set(0, 0.97, 0.465);
  placket.rotation.x = -0.2;
  group.add(placket);

  const belt = new Mesh(new CylinderGeometry(0.5, 0.52, 0.14, 9), dark);
  belt.position.y = 0.86;
  group.add(belt);

  const buckle = new Mesh(new BoxGeometry(0.16, 0.16, 0.06), gold);
  buckle.position.set(0, 0.86, 0.49);
  group.add(buckle);

  // Руки: плечо → локоть → кисть, меховые манжеты и рукавицы
  const arm = (shoulder: Vector3, elbow: Vector3, hand: Vector3) => {
    group.add(limb(shoulder, elbow, 0.12, 0.105, red, 6));
    group.add(limb(elbow, hand, 0.105, 0.095, red, 6));
    const cuffFrom = elbow.clone().lerp(hand, 0.68);
    const cuffTo = elbow.clone().lerp(hand, 0.98);
    group.add(limb(cuffFrom, cuffTo, 0.13, 0.135, fur, 7));
    const mitten = new Mesh(new SphereGeometry(0.105, 7, 6), fur);
    mitten.position.copy(hand).addScaledVector(new Vector3(0, 0, 1), 0.03);
    group.add(mitten);
  };
  arm(new Vector3(-0.33, 1.44, 0.02), new Vector3(-0.5, 1.13, 0.14), new Vector3(-0.42, 0.93, 0.36));
  arm(new Vector3(0.33, 1.44, 0.02), new Vector3(0.56, 1.17, 0.2), new Vector3(0.6, 1.0, 0.42));

  // Голова (в отдельной группе — слегка кивает)
  const head = new Group();
  head.position.set(0, 1.9, 0.02);
  group.add(head);

  const skull = new Mesh(new SphereGeometry(0.27, 9, 8), skin);
  skull.scale.set(1, 1.05, 0.98);
  skull.castShadow = true;
  head.add(skull);

  const nose = new Mesh(new SphereGeometry(0.065, 6, 5), skinRed);
  nose.position.set(0, -0.02, 0.255);
  head.add(nose);

  for (const sx of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(0.032, 5, 4), dark);
    eye.position.set(sx * 0.095, 0.06, 0.235);
    head.add(eye);

    const brow = new Mesh(new BoxGeometry(0.11, 0.035, 0.03), fur);
    brow.position.set(sx * 0.095, 0.13, 0.243);
    brow.rotation.z = sx * 0.16;
    head.add(brow);

    const stache = new Mesh(new SphereGeometry(0.085, 6, 5), fur);
    stache.scale.set(1.35, 0.5, 0.6);
    stache.position.set(sx * 0.1, -0.1, 0.255);
    stache.rotation.z = sx * -0.35;
    head.add(stache);
  }

  // Борода: конус остриём вниз + «подбородок»
  const beard = new Mesh(new ConeGeometry(0.28, 0.72, 8), fur);
  beard.rotation.x = Math.PI - 0.12;
  beard.position.set(0, -0.5, 0.14);
  head.add(beard);

  const chin = new Mesh(new SphereGeometry(0.24, 8, 6), fur);
  chin.scale.set(1.05, 0.7, 0.85);
  chin.position.set(0, -0.22, 0.13);
  head.add(chin);

  // Шапка: меховой околышек, красный колпак, помпон
  const hatBand = new Mesh(new CylinderGeometry(0.29, 0.31, 0.14, 9), fur);
  hatBand.position.y = 0.2;
  head.add(hatBand);

  const hatCone = new Mesh(new ConeGeometry(0.31, 0.55, 9), red);
  hatCone.position.set(0, 0.52, -0.09);
  hatCone.rotation.x = -0.3;
  hatCone.castShadow = true;
  head.add(hatCone);

  const pompom = new Mesh(new SphereGeometry(0.1, 7, 6), fur);
  pompom.position.set(0, 0.72, -0.27);
  head.add(pompom);

  // Посох со звездой и собственным тёплым светом
  const staff = new Mesh(new CylinderGeometry(0.042, 0.052, 2.35, 6), wood);
  staff.position.set(0.66, 1.175, 0.46);
  staff.castShadow = true;
  group.add(staff);

  const staffOrb = new Mesh(new SphereGeometry(0.1, 7, 6), gold);
  staffOrb.position.set(0.66, 2.4, 0.46);
  group.add(staffOrb);

  const staffStar = new Mesh(new OctahedronGeometry(0.14, 0), starMat);
  staffStar.position.set(0.66, 2.56, 0.46);
  staffStar.scale.set(1, 1.5, 1);
  group.add(staffStar);

  const staffGlow = createGlowSprite(0xffcf80, 1.7, 0.55);
  staffGlow.position.set(0.66, 2.56, 0.46);
  group.add(staffGlow);

  const staffLight = new PointLight(0xffc070, 7, 8, 2);
  staffLight.position.set(0.66, 2.5, 0.46);
  group.add(staffLight);

  // Мешок с подарками и подарок на снегу
  const sack = new Mesh(new SphereGeometry(0.5, 9, 7), sackMat);
  sack.scale.set(0.95, 0.95, 0.9);
  sack.position.set(-0.8, 0.48, -0.15);
  sack.castShadow = true;
  group.add(sack);

  const sackNeck = new Mesh(new CylinderGeometry(0.09, 0.14, 0.18, 6), sackMat);
  sackNeck.position.set(-0.8, 0.95, -0.15);
  group.add(sackNeck);

  const sackGift = new Mesh(new BoxGeometry(0.26, 0.26, 0.26), giftRed);
  sackGift.position.set(-0.74, 0.98, -0.13);
  sackGift.rotation.y = 0.5;
  group.add(sackGift);

  const snowGift = new Mesh(new BoxGeometry(0.32, 0.26, 0.32), giftGreen);
  snowGift.position.set(-0.32, 0.13, 0.42);
  snowGift.rotation.y = -0.35;
  snowGift.castShadow = true;
  group.add(snowGift);

  const snowRibbonA = new Mesh(new BoxGeometry(0.34, 0.28, 0.08), ribbon);
  snowRibbonA.position.copy(snowGift.position);
  snowRibbonA.rotation.y = snowGift.rotation.y;
  group.add(snowRibbonA);

  const snowRibbonB = new Mesh(new BoxGeometry(0.08, 0.28, 0.34), ribbon);
  snowRibbonB.position.copy(snowGift.position);
  snowRibbonB.rotation.y = snowGift.rotation.y;
  group.add(snowRibbonB);

  return {
    group,
    update(time: number) {
      const pulse = 1 + 0.12 * Math.sin(time * 2.4);
      staffStar.scale.set(pulse, 1.5 * pulse, pulse);
      staffStar.rotation.y = time * 0.9;
      staffGlow.scale.setScalar(1.7 * (0.9 + 0.12 * Math.sin(time * 2.1)));
      staffGlow.material.opacity = 0.45 + 0.15 * Math.sin(time * 2.4);
      staffLight.intensity = 6.5 + 1.5 * Math.sin(time * 2.4);
      head.rotation.x = Math.sin(time * 0.7) * 0.05;
      head.rotation.y = Math.sin(time * 0.45 + 0.8) * 0.06;
    },
  };
}
