import { CAPTION_RANGES } from './timeline';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

const FADE_IN = 0.05;
const FADE_OUT = 0.055;

interface Entry {
  el: HTMLElement;
  from: number;
  to: number;
}

/** Управляет HTML-оверлеем: подписи глав, индикатор прогресса, кнопка «заново». */
export class OverlayUI {
  private readonly entries: Entry[] = [];
  private readonly thumb: HTMLElement | null;
  private readonly track: HTMLElement | null;
  private readonly hint: HTMLElement | null;

  constructor() {
    for (const el of document.querySelectorAll<HTMLElement>('[data-caption]')) {
      const range = CAPTION_RANGES[el.dataset.caption ?? ''] ?? [0, 1];
      this.entries.push({ el, from: range[0], to: range[1] });
    }
    this.thumb = document.getElementById('progressThumb');
    this.track = this.thumb?.parentElement ?? null;
    this.hint = document.querySelector<HTMLElement>('.scroll-hint');
    document.getElementById('replay')?.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  update(p: number) {
    for (const { el, from, to } of this.entries) {
      const fadeIn = smoothstep(from - FADE_IN, from + FADE_IN, p);
      const fadeOut = 1 - smoothstep(to - FADE_OUT, to + FADE_OUT, p);
      const opacity = fadeIn * fadeOut;
      if (opacity <= 0.002) {
        if (el.style.visibility !== 'hidden') {
          el.style.visibility = 'hidden';
          el.style.opacity = '0';
        }
        continue;
      }
      const ty = (1 - fadeIn) * 44 - (1 - fadeOut) * 44;
      const blur = (1 - opacity) * 9;
      el.style.visibility = 'visible';
      el.style.opacity = opacity.toFixed(3);
      el.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0)`;
      el.style.filter = blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : 'none';
    }

    if (this.hint) {
      this.hint.style.opacity = (1 - smoothstep(0, 0.03, p)).toFixed(3);
    }

    if (this.thumb && this.track) {
      const travel = Math.max(0, this.track.clientHeight - this.thumb.offsetHeight);
      this.thumb.style.transform = `translate3d(0, ${(p * travel).toFixed(1)}px, 0)`;
    }
  }
}
