import { CylinderGeometry, Mesh, Quaternion, Vector3, type Material } from 'three';

const UP = new Vector3(0, 1, 0);

/**
 * Цилиндр-«конечность» между двумя точками пространства.
 * rFrom — радиус в точке from, rTo — радиус в точке to.
 */
export function limb(
  from: Vector3,
  to: Vector3,
  rFrom: number,
  rTo: number,
  material: Material,
  radial = 6,
): Mesh {
  const dir = new Vector3().subVectors(to, from);
  const len = dir.length();
  const mesh = new Mesh(new CylinderGeometry(rTo, rFrom, len, radial), material);
  mesh.position.copy(from).addScaledVector(dir, 0.5);
  mesh.quaternion.copy(new Quaternion().setFromUnitVectors(UP, dir.normalize()));
  return mesh;
}
