import {
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
  type PerspectiveCamera,
} from 'three';
import { FINALE_RANGE } from '../timeline';
import { mulberry32, range } from '../rng';

const TEXT_FONT = 'Unbounded, "Arial Black", Arial, sans-serif';
const BALL_RADIUS = 0.105;
const BILLBOARD_DIST = 16;

type Mode = 'wide' | 'stacked';

/**
 * Поздравление «2027» из снежков: облако instanced-шариков слетается
 * к точкам, сэмплированным с текста на canvas, по мере скролла в финале.
 */
export class SnowballText {
  readonly group = new Group();
  private readonly mesh: InstancedMesh;
  private readonly material: MeshStandardMaterial;
  private readonly dummy = new Object3D();
  private readonly count: number;

  private mode: Mode = 'wide';
  private builtMode: Mode | null = null;
  private planeW = 15;
  private planeH = 7.5;

  private targets = new Float32Array(0);
  private starts = new Float32Array(0);
  private delays = new Float32Array(0);
  private durs = new Float32Array(0);
  private phases = new Float32Array(0);
  private amps = new Float32Array(0);

  constructor(count: number) {
    this.count = count;
    this.material = new MeshStandardMaterial({
      color: 0xf4f8ff,
      roughness: 0.55,
      metalness: 0,
      emissive: 0x8fb4ff,
      emissiveIntensity: 0.5,
      flatShading: true,
    });
    this.mesh = new InstancedMesh(new IcosahedronGeometry(BALL_RADIUS, 1), this.material, count);
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    this.group.visible = false;
    this.rebuild();
    // Когда подгрузится фирменный шрифт — переснимет текст
    document.fonts?.ready.then(() => this.rebuild()).catch(() => undefined);
  }

  /** Пересобирает цели под текущую ориентацию экрана (и шрифт). */
  rebuild() {
    const mode: Mode = window.innerWidth / window.innerHeight < 0.85 ? 'stacked' : 'wide';
    if (mode === this.builtMode && this.targets.length === this.count * 3) {
      this.mode = mode;
      return;
    }
    this.mode = mode;
    this.builtMode = mode;
    this.build();
  }

  private build() {
    const rng = mulberry32(2027);
    this.sampleTargets(rng);
    const n = this.count;
    this.starts = new Float32Array(n * 3);
    this.delays = new Float32Array(n);
    this.durs = new Float32Array(n);
    this.phases = new Float32Array(n);
    this.amps = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      this.starts[i * 3] = range(rng, -19, 19);
      this.starts[i * 3 + 1] = range(rng, -11, 9);
      this.starts[i * 3 + 2] = range(rng, -9, 13);
      const delay = range(rng, 0, 0.3);
      this.delays[i] = delay;
      this.durs[i] = 0.96 - delay;
      this.phases[i] = rng();
      this.amps[i] = range(rng, 0.8, 2.6);
    }
  }

  private sampleTargets(rng: () => number) {
    const stacked = this.mode === 'stacked';
    const W = 1024;
    const H = stacked ? 1024 : 512;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (stacked) {
      ctx.font = `800 330px ${TEXT_FONT}`;
      ctx.fillText('20', W / 2, H * 0.27);
      ctx.fillText('27', W / 2, H * 0.73);
      this.planeW = 8.2;
      this.planeH = 8.2;
    } else {
      let fs = 360;
      ctx.font = `800 ${fs}px ${TEXT_FONT}`;
      const width = ctx.measureText('2027').width;
      if (width > W * 0.86) {
        fs *= (W * 0.86) / width;
        ctx.font = `800 ${fs}px ${TEXT_FONT}`;
      }
      ctx.fillText('2027', W / 2, H / 2 + 8);
      this.planeW = 15;
      this.planeH = 7.5;
    }

    const data = ctx.getImageData(0, 0, W, H).data;
    const step = 4;
    const pts: number[] = [];
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        if (data[(y * W + x) * 4 + 3] > 140) pts.push(x, y);
      }
    }
    const total = Math.max(1, pts.length / 2);
    const order = Array.from({ length: total }, (_, i) => i);
    for (let i = total - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = order[i];
      order[i] = order[j];
      order[j] = tmp;
    }

    const out = new Float32Array(this.count * 3);
    for (let i = 0; i < this.count; i++) {
      const k = order[i % total];
      const px = pts[k * 2] + (rng() - 0.5) * step;
      const py = pts[k * 2 + 1] + (rng() - 0.5) * step;
      out[i * 3] = (px / W - 0.5) * this.planeW;
      out[i * 3 + 1] = -(py / H - 0.5) * this.planeH;
      out[i * 3 + 2] = (rng() - 0.5) * 0.4;
    }
    this.targets = out;
  }

  /** Ставит билборд с текстом перед камерой в её финальной позе. */
  layout(camera: PerspectiveCamera) {
    const forward = new Vector3();
    camera.getWorldDirection(forward);
    const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const fov = (camera.fov * Math.PI) / 180;
    const visH = 2 * Math.tan(fov / 2) * BILLBOARD_DIST;
    const visW = visH * camera.aspect;
    const fit = Math.min(1, (visW * 0.84) / this.planeW);

    this.group.position
      .copy(camera.position)
      .addScaledVector(forward, BILLBOARD_DIST)
      .addScaledVector(up, visH * 0.085);
    this.group.quaternion.copy(camera.quaternion);
    this.group.scale.setScalar(fit);
  }

  /** Анимация сборки: local = прогресс внутри финального отрезка скролла (0..1). */
  update(time: number, p: number) {
    const local = Math.min(1, Math.max(0, (p - FINALE_RANGE[0]) / (FINALE_RANGE[1] - FINALE_RANGE[0])));
    if (local <= 0.001) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;

    const { dummy } = this;
    for (let i = 0; i < this.count; i++) {
      const t = Math.min(1, Math.max(0, (local - this.delays[i]) / this.durs[i]));
      const e = 1 - Math.pow(1 - t, 3);
      const i3 = i * 3;

      const sx = this.starts[i3];
      const sy = this.starts[i3 + 1];
      const sz = this.starts[i3 + 2];
      const tx = this.targets[i3];
      const ty = this.targets[i3 + 1];
      const tz = this.targets[i3 + 2];
      const ph = this.phases[i];

      let x = sx + (tx - sx) * e;
      let y = sy + (ty - sy) * e;
      let z = sz + (tz - sz) * e;

      // закручиваем снежки по дуге в середине полёта
      const f = Math.sin(Math.PI * e) * this.amps[i];
      const ang = ph * 6.283 + e * 4.2;
      x += Math.cos(ang) * f;
      y += Math.sin(ang) * f * 0.8;
      z += Math.sin(ang * 0.7) * f * 0.5;

      // лёгкое покачивание, когда цифры уже собраны
      if (local >= 1) {
        y += Math.sin(time * 1.5 + ph * 6.283) * 0.07;
        x += Math.cos(time * 1.1 + ph * 4.0) * 0.05;
      }

      const s = (0.22 + 0.78 * e) * (1 + 0.14 * Math.sin(Math.PI * t));
      dummy.position.set(x, y, z);
      dummy.rotation.set(time * 0.5 + ph * 6.0, ph * 4.0 + time * 0.3, time * 0.35 + ph * 2.0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.material.emissiveIntensity = 0.62 + 0.14 * Math.sin(time * 2.6);
  }
}
