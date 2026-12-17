import './styles.css';
import {
  ACESFilmicToneMapping,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { IS_SMALL, PALETTE, QUALITY, REDUCED_MOTION } from './config';
import { ScrollController } from './scroll';
import { sampleCamera } from './timeline';
import { OverlayUI } from './ui';
import { createComposer } from './fx/composer';
import { createSky } from './world/sky';
import { createSnowfall } from './world/snow';
import { createForest } from './world/forest';
import { createVillage } from './world/village';
import { createBigTree } from './world/bigTree';
import { createFireworks } from './world/fireworks';
import { SnowballText } from './world/snowballText';
import { createDedMoroz } from './world/dedMoroz';
import { createDeerTeam, createReindeer } from './world/reindeer';
import { createVillageLights } from './world/villageLights';
import { initFullscreen } from './fullscreen';

function createGround(): Mesh {
  const geo = new PlaneGeometry(420, 420, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new MeshStandardMaterial({ color: PALETTE.ground, roughness: 0.92, metalness: 0 });
  const mesh = new Mesh(geo, mat);
  mesh.position.set(0, 0, -40);
  mesh.receiveShadow = true;
  return mesh;
}

/** Дальние заснеженные холмы на горизонте. */
function createHills(): Group {
  const group = new Group();
  const geo = new SphereGeometry(1, 24, 16);
  const mat = new MeshStandardMaterial({ color: 0x1a2247, roughness: 1, metalness: 0 });
  const specs = [
    { p: [-70, -2, -120], s: [60, 14, 30] },
    { p: [30, -3, -135], s: [80, 18, 34] },
    { p: [95, -2, -95], s: [46, 11, 26] },
    { p: [-115, -2, -80], s: [50, 12, 26] },
    { p: [0, -4, -150], s: [110, 22, 40] },
  ] as const;
  for (const spec of specs) {
    const hill = new Mesh(geo, mat);
    hill.position.set(spec.p[0], spec.p[1], spec.p[2]);
    hill.scale.set(spec.s[0], spec.s[1], spec.s[2]);
    group.add(hill);
  }
  return group;
}

function boot() {
  const canvas = document.getElementById('scene') as HTMLCanvasElement | null;
  const loader = document.getElementById('loader');
  if (!canvas) return;

  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: !IS_SMALL, powerPreference: 'high-performance' });
  } catch {
    if (loader) loader.innerHTML = '<p>Не удалось запустить 3D. Откройте открытку в другом браузере.</p>';
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY.dprMax));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(PALETTE.fog);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  scene.fog = new FogExp2(PALETTE.fog, 0.0105);
  const initialAspect = window.innerWidth / window.innerHeight;
  const camera = new PerspectiveCamera(initialAspect < 0.85 ? 68 : 52, initialAspect, 0.1, 420);

  // ----- Свет -----
  scene.add(new HemisphereLight(0x8ea8ff, 0x141a36, 0.72));

  const moonLight = new DirectionalLight(PALETTE.moon, 1.6);
  moonLight.position.set(-30, 28, -80);
  moonLight.target.position.set(0, 0, -28);
  moonLight.castShadow = true;
  const shadowSize = IS_SMALL ? 1024 : 2048;
  moonLight.shadow.mapSize.set(shadowSize, shadowSize);
  const shadowCam = moonLight.shadow.camera;
  shadowCam.left = -38;
  shadowCam.right = 38;
  shadowCam.top = 38;
  shadowCam.bottom = -38;
  shadowCam.near = 20;
  shadowCam.far = 140;
  moonLight.shadow.bias = -0.0006;
  moonLight.shadow.normalBias = 0.04;
  scene.add(moonLight, moonLight.target);

  // ----- Мир -----
  const sky = createSky(scene);
  scene.add(createGround());
  scene.add(createHills());

  const snow = createSnowfall(QUALITY.snowCount);
  scene.add(snow.group);

  scene.add(createForest());

  const village = createVillage();
  scene.add(village.group);

  const bigTree = createBigTree();
  scene.add(bigTree.group);

  // Праздничная иллюминация деревни
  const festiveLights = createVillageLights();
  festiveLights.group.name = 'lights';
  scene.add(festiveLights.group);

  // Дед Мороз с посохом и мешком — справа от ёлки, лицом к зрителю
  const ded = createDedMoroz();
  ded.group.name = 'ded';
  ded.group.position.set(3.6, 0, -21.6);
  ded.group.rotation.y = 0.55;
  scene.add(ded.group);

  // Упряжка: олень с красным носом + сани с подарками
  const team = createDeerTeam();
  team.group.name = 'team';
  team.group.position.set(-3.4, 0, -18.2);
  team.group.rotation.y = -0.5;
  scene.add(team.group);

  // Олень у ёлки и олень на входе в деревню
  const deerNear = createReindeer({ scale: 0.8, seed: 2 });
  deerNear.group.name = 'deerNear';
  deerNear.group.position.set(4.2, 0, -17.4);
  deerNear.group.rotation.y = 2.72;
  scene.add(deerNear.group);

  const deerGate = createReindeer({ scale: 0.78, seed: 3 });
  deerGate.group.name = 'deerGate';
  deerGate.group.position.set(-7.2, 0, -11.5);
  deerGate.group.rotation.y = 0.4;
  scene.add(deerGate.group);

  // Олень на дальнем краю площади — виден во время облёта ёлки
  const deerFar = createReindeer({ scale: 0.82, seed: 4 });
  deerFar.group.name = 'deerFar';
  deerFar.group.position.set(-3.6, 0, -37.2);
  deerFar.group.rotation.y = -0.9;
  scene.add(deerFar.group);

  const fireworks = createFireworks();
  scene.add(fireworks.group);

  const snowballs = new SnowballText(QUALITY.snowballCount);
  scene.add(snowballs.group);

  // ----- Постобработка -----
  const { composer } = createComposer(renderer, scene, camera);

  // ----- Управление скроллом и оверлей -----
  const scroll = new ScrollController(REDUCED_MOTION);
  const ui = new OverlayUI();

  // Полноэкранный режим: кнопка в углу, клавиша F, двойной клик по сцене
  initFullscreen(onResize);

  const camPos = new Vector3();
  const camLook = new Vector3();

  function applyCamera(p: number, t: number) {
    sampleCamera(p, camPos, camLook);
    if (!REDUCED_MOTION) {
      // лёгкое «дыхание» камеры, чтобы кадр был живым
      camPos.x += Math.sin(t * 0.42) * 0.14;
      camPos.y += Math.sin(t * 0.31 + 1.0) * 0.1;
      camLook.x += Math.sin(t * 0.27 + 2.0) * 0.22;
      camLook.y += Math.sin(t * 0.36) * 0.14;
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  function layoutFinale() {
    applyCamera(1, 0);
    camera.updateMatrixWorld(true);
    snowballs.layout(camera);
  }

  function updatePointScales() {
    const buf = renderer.getDrawingBufferSize(new Vector2());
    const scale = (buf.y * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    sky.setPointScale(scale);
    snow.setPointScale(scale);
    village.setPointScale(scale);
    bigTree.setPointScale(scale);
    festiveLights.setPointScale(scale);
    fireworks.setPointScale(scale);
  }

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    // на вертикальных экранах — шире угол, чтобы сцена не обрезалась
    camera.fov = camera.aspect < 0.85 ? 68 : 52;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY.dprMax));
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    updatePointScales();
    snowballs.rebuild();
    layoutFinale();
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);
  window.visualViewport?.addEventListener('resize', onResize);

  updatePointScales();
  layoutFinale();

  // Отладочный доступ к сцене — только в dev-режиме
  if (import.meta.env.DEV) {
    (window as unknown as Record<string, unknown>).__ny = { camera, scene, renderer };
  }

  // ----- Главный цикл -----
  let started = false;
  let last = performance.now();
  const t0 = last;

  function frame(now: number) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = (now - t0) / 1000;

    scroll.update(dt);
    const p = scroll.progress;

    applyCamera(p, t);
    sky.update(t);
    snow.update(t, camera.position);
    village.update(t);
    bigTree.update(t);
    festiveLights.update(t);
    ded.update(t);
    team.update(t);
    deerNear.update(t);
    deerGate.update(t);
    deerFar.update(t);
    fireworks.update(t, p);
    snowballs.update(t, p);
    ui.update(p);

    composer.render();

    if (!started) {
      started = true;
      loader?.classList.add('is-hidden');
      window.setTimeout(() => loader?.remove(), 1000);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();
