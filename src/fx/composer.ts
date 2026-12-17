import { PerspectiveCamera, Scene, Vector2, WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

export interface ComposerRig {
  composer: EffectComposer;
  bloom: UnrealBloomPass;
}

/** Постобработка: рендер сцены → bloom → тонмаппинг/цветовой вывод. */
export function createComposer(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): ComposerRig {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(new Vector2(window.innerWidth, window.innerHeight), 0.52, 0.62, 0.78);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  return { composer, bloom };
}
