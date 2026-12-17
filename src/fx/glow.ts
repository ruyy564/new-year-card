import { AdditiveBlending, CanvasTexture, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';

/** Мягкое радиальное свечение для спрайтов (луна, звезда на ёлке). */
export function createGlowTexture(inner: string, mid: string, midStop = 0.32): CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(midStop, mid);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  return tex;
}

/** Готовый спрайт-огонёк: мягкое аддитивное свечение заданного цвета и размера. */
export function createGlowSprite(color: number, scale: number, opacity: number): Sprite {
  const material = new SpriteMaterial({
    map: createGlowTexture('rgba(255, 245, 225, 0.95)', 'rgba(255, 205, 130, 0.4)'),
    color,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    opacity,
  });
  const sprite = new Sprite(material);
  sprite.scale.setScalar(scale);
  return sprite;
}
