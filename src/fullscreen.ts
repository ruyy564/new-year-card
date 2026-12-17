/**
 * Полноэкранный режим: кнопка в углу, клавиша F (в любой раскладке)
 * и двойной клик по 3D-сцене. Выход — тот же способ или Esc (нативно).
 */
export function initFullscreen(onChange: () => void): void {
  const btn = document.getElementById('fsToggle');
  const root = document.documentElement;
  const canvas = document.getElementById('scene');

  // iOS Safari и др., где элементный fullscreen недоступен — кнопку не показываем
  if (typeof root.requestFullscreen !== 'function') {
    btn?.remove();
    return;
  }

  const isFs = () => Boolean(document.fullscreenElement);

  const toggle = async () => {
    try {
      if (isFs()) await document.exitFullscreen();
      else await root.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      // пользователь или браузер запретили переход
    }
  };

  btn?.addEventListener('click', (event) => {
    event.stopPropagation();
    void toggle();
  });

  canvas?.addEventListener('dblclick', () => void toggle());

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    // 'f' — латиница, 'а' — та же клавиша в русской раскладке
    if (event.key === 'f' || event.key === 'F' || event.key === 'а' || event.key === 'А') {
      void toggle();
    }
  });

  document.addEventListener('fullscreenchange', () => {
    const active = isFs();
    root.classList.toggle('is-fullscreen', active);
    const label = active ? 'Выйти из полноэкранного режима' : 'Во весь экран';
    btn?.setAttribute('aria-label', label);
    btn?.setAttribute('title', `${label} (F)`);
    onChange();
  });
}
