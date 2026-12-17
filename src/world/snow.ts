import { BufferAttribute, BufferGeometry, Color, Group, NormalBlending, Points, ShaderMaterial, type Vector3 } from 'three';
import { mulberry32, range } from '../rng';

const SNOW_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  uniform float uTime;
  uniform float uScale;
  uniform float uHeight;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    p.y = mod(p.y - uTime * aSpeed, uHeight) - uHeight * 0.5;
    p.x += sin(uTime * 0.55 + aPhase * 6.2831) * 1.7;
    p.z += cos(uTime * 0.42 + aPhase * 4.1) * 1.3;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float dist = -mv.z;
    gl_PointSize = min(aSize * uScale / max(dist, 0.5), 64.0);
    vAlpha = smoothstep(1.2, 4.0, dist) * (1.0 - smoothstep(42.0, 62.0, dist));
    gl_Position = projectionMatrix * mv;
  }
`;

const SNOW_FRAG = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.1, d);
    gl_FragColor = vec4(uColor, a * vAlpha * 0.72);
  }
`;

export interface Snowfall {
  group: Group;
  update(time: number, camPos: Vector3): void;
  setPointScale(scale: number): void;
}

/** Снегопад: облако точек-снежинок, которое летит вместе с камерой и бесконечно зациклено. */
export function createSnowfall(count: number): Snowfall {
  const rng = mulberry32(2027);
  const HALF = 36;
  const HEIGHT = 46;

  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    positions[i * 3] = range(rng, -HALF, HALF);
    positions[i * 3 + 1] = range(rng, 0, HEIGHT);
    positions[i * 3 + 2] = range(rng, -HALF, HALF);
    sizes[i] = range(rng, 0.05, 0.12);
    phases[i] = rng();
    speeds[i] = range(rng, 1.1, 2.6);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new BufferAttribute(phases, 1));
  geometry.setAttribute('aSpeed', new BufferAttribute(speeds, 1));

  const material = new ShaderMaterial({
    vertexShader: SNOW_VERT,
    fragmentShader: SNOW_FRAG,
    transparent: true,
    depthWrite: false,
    blending: NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 1000 },
      uHeight: { value: HEIGHT },
      uColor: { value: new Color(0.84, 0.9, 1.0) },
    },
  });

  const points = new Points(geometry, material);
  points.frustumCulled = false;

  const group = new Group();
  group.add(points);

  return {
    group,
    update(time: number, camPos: Vector3) {
      material.uniforms.uTime.value = time;
      group.position.set(camPos.x, camPos.y, camPos.z);
    },
    setPointScale(scale: number) {
      material.uniforms.uScale.value = scale;
    },
  };
}

