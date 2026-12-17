/** Плавно сглаженный прогресс скролла страницы: 0 — верх, 1 — самый низ. */
export class ScrollController {
  private target = 0;
  private current = 0;
  private readonly instant: boolean;

  constructor(instant = false) {
    this.instant = instant;
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.onScroll);
    this.onScroll();
    this.current = this.target;
  }

  private onScroll = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    this.target = Math.min(1, Math.max(0, window.scrollY / max));
  };

  update(dt: number) {
    const k = this.instant ? 1 : 1 - Math.exp(-dt * 5.5);
    this.current += (this.target - this.current) * k;
    if (Math.abs(this.target - this.current) < 0.0001) this.current = this.target;
  }

  get progress(): number {
    return this.current;
  }
}
