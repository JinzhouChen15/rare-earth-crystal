// Light trails behind the glass pieces while the cube flies apart and reassembles.
// Each piece leaves a tapered, additive ribbon along the path it travelled over the last few frames.
import * as THREE from 'three';
import { ADD } from './shaders.js';

const SAMPLES = 14; // positions remembered per piece (one per frame)

export function createBurstTrails(scene, pieces) {
  const count = pieces.length;
  const vertices = count * SAMPLES * 2;
  const position = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const power = new THREE.BufferAttribute(new Float32Array(vertices), 1).setUsage(THREE.DynamicDrawUsage);
  const edge = new Float32Array(vertices);
  const indices = new Uint16Array(count * (SAMPLES - 1) * 6);
  for (let piece = 0; piece < count; piece++) {
    for (let s = 0; s < SAMPLES; s++) {
      edge[(piece * SAMPLES + s) * 2] = -1;
      edge[(piece * SAMPLES + s) * 2 + 1] = 1;
    }
    for (let s = 0; s < SAMPLES - 1; s++) {
      const v = (piece * SAMPLES + s) * 2;
      indices.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], (piece * (SAMPLES - 1) + s) * 6);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', position);
  geometry.setAttribute('aPower', power);
  geometry.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    ...ADD,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
attribute float aEdge, aPower;
varying float across, power;
void main() {
  across = aEdge;
  power = aPower;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
varying float across, power;
void main() {
  float x = abs(across);
  float core = exp(-x * x * 18.0);
  float halo = exp(-x * x * 3.5);
  vec3 colour = mix(vec3(.16, .66, 1.0), vec3(.90, .99, 1.0), core * power);
  gl_FragColor = vec4(colour, power * (.75 * core + .3 * halo));
}`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.visible = false;
  scene.add(mesh);

  const history = pieces.map(() => Array.from({ length: SAMPLES }, () => new THREE.Vector3()));
  const point = new THREE.Vector3();
  let primed = false;

  return {
    // strength: 0 hides the trails; 1 is full brightness. width is in world units at the head.
    update(strength, width) {
      if (strength < .01) {
        mesh.visible = false;
        primed = false;
        return;
      }
      mesh.visible = true;
      for (let piece = 0; piece < count; piece++) {
        const trail = history[piece];
        point.setFromMatrixPosition(pieces[piece].matrixWorld);
        if (!primed) trail.forEach(sample => sample.copy(point));
        else {
          for (let s = SAMPLES - 1; s > 0; s--) trail[s].copy(trail[s - 1]);
          trail[0].copy(point);
        }
        // Faster pieces leave brighter trails; a piece at rest leaves none.
        const speed = Math.min(1, trail[0].distanceTo(trail[SAMPLES - 1]) / .8);
        for (let s = 0; s < SAMPLES; s++) {
          const a = trail[Math.max(0, s - 1)], b = trail[Math.min(SAMPLES - 1, s + 1)];
          const tx = b.x - a.x, ty = b.y - a.y;
          const length = Math.hypot(tx, ty) || 1;
          const k = s / (SAMPLES - 1);
          const half = width * (1 - k) * (.35 + .65 * speed);
          const nx = -ty / length * half, ny = tx / length * half;
          const v = (piece * SAMPLES + s) * 2;
          const p = trail[s];
          position.setXYZ(v, p.x - nx, p.y - ny, p.z);
          position.setXYZ(v + 1, p.x + nx, p.y + ny, p.z);
          const glow = strength * speed * Math.pow(1 - k, 1.6);
          power.setX(v, glow);
          power.setX(v + 1, glow);
        }
      }
      primed = true;
      position.needsUpdate = true;
      power.needsUpdate = true;
    },
  };
}
