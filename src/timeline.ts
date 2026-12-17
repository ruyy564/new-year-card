import { CatmullRomCurve3, Vector3 } from 'three';

export interface CameraKey {
  /** Позиция в скролл-прогрессе (0..1) */
  p: number;
  pos: [number, number, number];
  look: [number, number, number];
}

/**
 * Ключевые кадры камеры по мере скролла.
 * Последний кадр (p = 0.87) — финальная точка; дальше p до 1.0 камера стоит,
 * а в кадре собираются снежки «2027» и гремит салют.
 */
export const CAMERA_KEYS: CameraKey[] = [
  { p: 0.0, pos: [0, 7.5, 34], look: [0, 8.5, 6] }, // hero: небо, луна, сияние
  { p: 0.14, pos: [0.6, 5.2, 24], look: [0, 4.2, 8] }, // вход в лес
  { p: 0.3, pos: [-1.2, 4.4, 10], look: [0.5, 3.6, -8] }, // полёт по коридору
  { p: 0.44, pos: [1.6, 4.6, -4], look: [0, 3.8, -22] }, // лес заканчивается, впереди деревня
  { p: 0.56, pos: [9, 5, -14], look: [-1, 4.5, -28] }, // подлёт к деревне
  { p: 0.68, pos: [10.5, 5.6, -25], look: [0, 5.6, -28] }, // облёт ёлки сбоку
  { p: 0.78, pos: [5.5, 8, -37], look: [0, 5.5, -28] }, // за ёлкой, камера отъезжает
  { p: 0.83, pos: [0, 17, -34], look: [0, 6, -29] }, // подъём над ёлкой
  { p: 0.87, pos: [-3, 10, -4], look: [0, 8, -30] }, // финальный широкий план
];

const posCurve = new CatmullRomCurve3(
  CAMERA_KEYS.map((k) => new Vector3(...k.pos)),
  false,
  'centripetal',
);
const lookCurve = new CatmullRomCurve3(
  CAMERA_KEYS.map((k) => new Vector3(...k.look)),
  false,
  'centripetal',
);

/** Переводит прогресс скролла в параметр кривой (0..1) по ключевым кадрам. */
export function progressToParam(p: number): number {
  const last = CAMERA_KEYS.length - 1;
  if (p <= CAMERA_KEYS[0].p) return 0;
  if (p >= CAMERA_KEYS[last].p) return 1;
  for (let i = 0; i < last; i++) {
    const a = CAMERA_KEYS[i];
    const b = CAMERA_KEYS[i + 1];
    if (p >= a.p && p <= b.p) {
      const u = (p - a.p) / (b.p - a.p);
      return (i + u) / last;
    }
  }
  return 1;
}

export function sampleCamera(p: number, outPos: Vector3, outLook: Vector3): void {
  const t = progressToParam(p);
  posCurve.getPoint(t, outPos);
  lookCurve.getPoint(t, outLook);
}

/** Окно сборки снежков «2027» (в единицах скролл-прогресса). */
export const FINALE_RANGE: [number, number] = [0.87, 1.0];

/** Видимые окна подписей глав. */
export const CAPTION_RANGES: Record<string, [number, number]> = {
  hero: [-1, 0.085],
  forest: [0.15, 0.36],
  village: [0.45, 0.62],
  wish: [0.66, 0.8],
  finale: [0.9, 2],
};
