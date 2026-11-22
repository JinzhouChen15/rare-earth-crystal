import * as THREE from 'three';
import { ADD, U } from './shaders.js';

const STEPS = 12;
const MAX_ARCS = 64;
const VERTICES_PER_ARC = (STEPS + 1) * 2;
export const THEME_BURST_SECONDS = 1.9;
export const THEME_APEX_SECONDS = .80;

function noise(seed) {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function makeArcs() {
  const geometry = new THREE.BufferGeometry();
  const count = MAX_ARCS * VERTICES_PER_ARC;
  const position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const power = new THREE.BufferAttribute(new Float32Array(count), 1).setUsage(THREE.DynamicDrawUsage);
  const edge = new Float32Array(count);
  const indices = new Uint16Array(MAX_ARCS * STEPS * 6);
  for (let arc = 0; arc < MAX_ARCS; arc++) {
    const start = arc * VERTICES_PER_ARC;
    for (let vertex = 0; vertex < VERTICES_PER_ARC; vertex++) edge[start + vertex] = vertex % 2 ? 1 : -1;
    for (let step = 0; step < STEPS; step++) {
      const offset = (arc * STEPS + step) * 6;
      const vertex = start + step * 2;
      indices.set([vertex, vertex + 1, vertex + 2, vertex + 1, vertex + 3, vertex + 2], offset);
    }
  }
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
  float filament = exp(-x * x * 29.0);
  float corona = exp(-x * x * 5.5) * (1.0 - smoothstep(.66, 1.0, x));
  vec3 colour = mix(vec3(.12, .62, 1.0), vec3(.89, .99, 1.0), filament);
  gl_FragColor = vec4(colour, power * (.85 * filament + .25 * corona));
}`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return { mesh, geometry, position, power };
}

function makeCore() {
  const material = new THREE.ShaderMaterial({
    ...ADD,
    uniforms: { charge: { value: 0 }, phase: { value: 0 }, flash: { value: 0 } },
    vertexShader: /* glsl */ `
varying vec2 field;
void main() {
  field = 2.0 * uv - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float charge, phase, flash;
varying vec2 field;
void main() {
  float r = length(field);
  float focus = exp(-r * r * 105.0);
  float spill = exp(-r * r * 7.0);
  float slit = exp(-abs(field.y) * 31.0 - abs(field.x) * 4.7);
  float flicker = .97 + .03 * sin(phase * 58.0);
  float ignition = exp(-r * r * 39.0);
  float glint = exp(-abs(field.y) * 52.0 - abs(field.x) * 3.2);
  float spillFlash = exp(-r * r * 11.0);
  vec3 colour = mix(vec3(.08, .65, 1.0), vec3(.97, 1.0, 1.0), clamp(focus + flash * ignition, 0.0, 1.0));
  float light = charge * flicker * (.86 * focus + .19 * spill + .29 * slit);
  gl_FragColor = vec4(colour, light + flash * (1.54 * ignition + .34 * spillFlash + .64 * glint));
}`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.05), material);
  mesh.renderOrder = 3;
  return mesh;
}

function makeHaze() {
  const material = new THREE.ShaderMaterial({
    ...ADD,
    uniforms: { charge: { value: 0 }, phase: { value: 0 }, uGlow: U.uGlow },
    vertexShader: /* glsl */ `
varying vec2 field;
void main() {
  field = 2.0 * uv - 1.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float charge, phase, uGlow;
varying vec2 field;
float cloud(vec2 p, vec2 radius) {
  p /= radius;
  return exp(-dot(p, p));
}
void main() {
  vec2 p = field;
  p.y -= .15 * p.x;
  float drift = sin(phase * 3.4) * .05;
  float blue = cloud(p - vec2(.13, .08 + drift), vec2(.47, .51));
  float cyan = cloud(p + vec2(.22, .14), vec2(.39, .32));
  float fade = 1.0 - smoothstep(.71, 1.0, max(abs(field.x), abs(field.y)));
  vec3 colour = mix(vec3(.09, .29, .69), vec3(.21, .49, .81), cyan);
  gl_FragColor = vec4(colour, fade * charge * (.17 * blue + .13 * cyan) * mix(1.0, .20, uGlow));
}`,
  });
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 7.8), material);
  mist.renderOrder = -1;
  return mist;
}

export function createThemeBurstLight(scene, pieces) {
  const arcs = makeArcs();
  const core = makeCore();
  const haze = makeHaze();
  scene.add(haze, arcs.mesh, core);
  haze.visible = arcs.mesh.visible = core.visible = false;

  const centers = pieces.map(() => new THREE.Vector3());
  const inverses = pieces.map(() => new THREE.Matrix4());
  const groups = Array.from({ length: 4 }, () => []);
  const path = Array.from({ length: STEPS + 1 }, () => new THREE.Vector3());
  const start = new THREE.Vector3();
  const end = new THREE.Vector3();
  const arcStart = new THREE.Vector3();
  const arcEnd = new THREE.Vector3();
  const sparkStart = new THREE.Vector3();
  const sparkEnd = new THREE.Vector3();
  const selfSource = new THREE.Vector3();
  const localDirection = new THREE.Vector3();
  const reactions = U.uCubieReaction.value;
  const links = [];
  const selfFlashes = [];
  const ramp = THREE.MathUtils.smoothstep;
  let count = 0;

  // Touch the actual oriented glass surface, even as a cubie rolls in flight.
  function contact(index, from, result) {
    result.copy(from).applyMatrix4(inverses[index]);
    const edge = Math.max(Math.abs(result.x), Math.abs(result.y), Math.abs(result.z), .001);
    return result.multiplyScalar(.509 / edge).applyMatrix4(pieces[index].matrixWorld);
  }

  function addArc(a, b, width, strength, seed, lift = 0, packet = -1) {
    if (count === MAX_ARCS || strength < .008) return;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy);
    if (length < .025) return;
    const normalX = -dy / length;
    const normalY = dx / length;
    const roughness = Math.min(.18, length * .23);
    for (let i = 0; i <= STEPS; i++) {
      const t = i / STEPS;
      const envelope = Math.sin(Math.PI * t);
      const jitter = (2 * noise(seed + i * 1.37) - 1) * envelope * roughness;
      const progress = t + (noise(seed + i * 2.59) - .5) * envelope * .065;
      path[i].lerpVectors(a, b, progress);
      path[i].x += normalX * jitter;
      path[i].y += normalY * jitter;
      path[i].z += lift * envelope;
    }
    for (let i = 0; i <= STEPS; i++) {
      const previous = path[Math.max(0, i - 1)];
      const next = path[Math.min(STEPS, i + 1)];
      const point = path[i];
      const tangentX = next.x - previous.x;
      const tangentY = next.y - previous.y;
      const inverseLength = width / (Math.hypot(tangentX, tangentY) || 1);
      const sideX = -tangentY * inverseLength;
      const sideY = tangentX * inverseLength;
      const vertex = count * VERTICES_PER_ARC + i * 2;
      arcs.position.setXYZ(vertex, point.x - sideX, point.y - sideY, point.z);
      arcs.position.setXYZ(vertex + 1, point.x + sideX, point.y + sideY, point.z);
      const t = i / STEPS;
      const pulse = Math.max(0, 1 - 4.5 * Math.abs(t - packet));
      const intensity = strength * (.64 + .22 * Math.sin(Math.PI * t) + .83 * pulse * pulse);
      arcs.power.setX(vertex, intensity);
      arcs.power.setX(vertex + 1, intensity);
    }
    count++;
  }

  function shedSparks(point, age, strength, seed) {
    if (age < 0 || age > .22) return;
    for (let i = 0; i < 4; i++) {
      const life = Math.max(0, (age - i * .010) / (.122 + i * .018));
      if (life >= 1) continue;
      const angle = 2 * Math.PI * noise(seed + i * 1.57 + 6);
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const travel = .055 + (.35 + .34 * noise(seed + i * 7.1)) * life;
      sparkStart.copy(point);
      sparkStart.x += dx * travel;
      sparkStart.y += dy * travel - .11 * life * life;
      sparkStart.z += .09 + .33 * life;
      sparkEnd.copy(sparkStart);
      const length = (.075 + .17 * noise(seed + i * 2.6 + 14)) * (1 - .62 * life);
      sparkEnd.x += dx * length;
      sparkEnd.y += dy * length;
      const glow = ramp(life, 0, .15) * (1 - life) ** 1.4;
      addArc(sparkStart, sparkEnd, .015 + .012 * (1 - life), strength * glow, seed + i);
    }
  }

  function chargePiece(index, source, strength, travel = 0) {
    const reaction = reactions[index];
    if (strength <= reaction.w) return;
    // xyz packs the incoming direction and how far its flash has crossed the glass.
    localDirection.copy(source).applyMatrix4(inverses[index]).normalize().multiplyScalar(1 + travel);
    reaction.set(localDirection.x, localDirection.y, localDirection.z, strength);
  }

  // Fix four outward routes once the cloud opens. Later pulses use the same
  // surfaces, so the light on a piece leads into its outgoing arc.
  function planLinks(seed) {
    for (let branch = 0; branch < groups.length; branch++) {
      const candidates = groups[branch];
      let from = -1;
      const route = [];
      for (let hop = 0; hop < 3 && candidates.length; hop++) {
        const source = from < 0 ? core.position : centers[from];
        const radius = source.distanceTo(core.position);
        let best = Infinity;
        let selected = -1;
        for (let i = 0; i < candidates.length; i++) {
          const index = candidates[i];
          const target = centers[index];
          const gain = target.distanceTo(core.position) - radius;
          const reach = source.distanceTo(target);
          const score = Math.abs(gain - (from < 0 ? 1.35 : .94)) + .25 * reach
            + 2.2 * Math.max(0, .2 - gain) + .55 * Math.max(0, .9 - reach)
            - .29 * target.z + .37 * noise(seed + index * 2.3 + hop);
          if (score >= best) continue;
          best = score;
          selected = i;
        }
        const [to] = candidates.splice(selected, 1);
        const launch = .215 + hop * .162 + branch * .027;
        route.push({ from, to, hop, seed: seed + to * 5.9, launch });
        from = to;
      }
      route.forEach((link, hop) => {
        link.recall = THEME_APEX_SECONDS + (route.length - hop - 1) * .10 + branch * .018;
        links.push(link);
      });
      if (!candidates.length) continue;
      const first = candidates[Math.floor(noise(seed + branch * 27 + 6) * candidates.length)];
      const second = candidates[Math.floor(noise(seed + branch * 27 + 9) * candidates.length)];
      const piece = centers[first].z > centers[second].z ? first : second;
      selfFlashes.push({
        piece,
        start: .24 + branch * .105 + noise(seed + piece * 2.9) * .067,
        strength: .81 + .19 * noise(seed + piece + 8.7),
        side: noise(seed + piece * 4.3) - .5,
      });
    }
  }

  function transmit(link, elapsed, discharge, sparks) {
    const { from, to, hop, seed, launch, recall } = link;
    const sending = from < 0 ? core.position : centers[from];
    const receiving = centers[to];
    const contactOut = from < 0 ? core.position : contact(from, receiving, start);
    const contactIn = contact(to, sending, end);
    const age = elapsed - launch;
    const heat = ramp(age, .071, .108) * (1 - ramp(age, .163, .278));
    chargePiece(to, sending, heat * (.89 + .35 * discharge), ramp(age, .071, .218));
    if (from >= 0) chargePiece(from, receiving, .42 * ramp(age, 0, .042) * (1 - ramp(age, .084, .136)));

    const conduit = ramp(age, 0, .052) * (1 - ramp(age, .155, .325))
      * (1 - ramp(elapsed, THEME_APEX_SECONDS - .014, THEME_APEX_SECONDS + .094));
    if (conduit > .009) {
      const reach = ramp(age, 0, .104);
      arcEnd.lerpVectors(contactOut, contactIn, reach);
      const packet = 1 + .32 * ramp(age, .108, .19);
      const jitter = seed + Math.floor(elapsed * 19 + hop * .27);
      const lift = from < 0 ? .34 : .24;
      const width = from < 0 ? .058 : .038;
      const strength = conduit * (.48 + .50 * discharge);
      addArc(contactOut, arcEnd, width, strength, jitter, lift, packet);
      // A brief fork at full charge adds detail between the glass edges.
      addArc(contactOut, arcEnd, width * .62, strength * sparks * .36, jitter + 8.9, lift + .14, packet);
      shedSparks(contactIn, age - .096, .78 + .62 * sparks, seed + 4);
    }

    const returnAge = elapsed - recall;
    if (returnAge < 0 || returnAge > .26) return;
    const travel = ramp(returnAge, 0, .187);
    const retreat = ramp(returnAge, .022, .183);
    const strength = ramp(returnAge, 0, .041) * (1 - ramp(returnAge, .147, .26));
    arcStart.lerpVectors(contactIn, contactOut, retreat);
    addArc(arcStart, contactOut, .026, .65 * strength, seed + 7.4, .17 * (1 - retreat), travel);
    chargePiece(to, sending, .35 * strength * (1 - retreat));
    if (from >= 0) chargePiece(from, receiving, .37 * ramp(travel, .32, .94) * strength, travel);
  }

  return {
    update(center, active, elapsed, spread, startedAt) {
      for (const reaction of reactions) reaction.w = 0;
      if (!active) {
        haze.visible = arcs.mesh.visible = core.visible = false;
        U.uBurstLight.value = 0;
        links.length = 0;
        selfFlashes.length = 0;
        return;
      }

      const gather = ramp(elapsed, .022, .37);
      const moving = Math.sqrt(spread);
      const discharge = ramp(elapsed, .13, .68) *
        (1 - ramp(elapsed, THEME_APEX_SECONDS, THEME_APEX_SECONDS + .26)) * moving;
      const sparks = ramp(elapsed, .25, .68) *
        (1 - ramp(elapsed, THEME_APEX_SECONDS, THEME_APEX_SECONDS + .14)) * moving;
      const flash = ramp(elapsed, .488, .575) * (1 - ramp(elapsed, .60, .754));
      const recall = elapsed >= THEME_APEX_SECONDS ? 1 - spread : 0;
      const returning = ramp(elapsed, THEME_APEX_SECONDS, THEME_APEX_SECONDS + .18) * moving *
        (1 - ramp(elapsed, THEME_BURST_SECONDS - .33, THEME_BURST_SECONDS - .04));
      const coreCharge = .31 * gather * (1 - recall) + .56 * discharge + .45 * returning;
      const hazeCharge = .18 * gather * (1 - recall) + .52 * discharge + .12 * returning;
      U.uBurstLight.value = .14 * gather * (1 - recall) + .30 * discharge;
      haze.visible = hazeCharge > .008;
      core.visible = coreCharge > .008;
      arcs.mesh.visible = elapsed >= .205 && elapsed < THEME_BURST_SECONDS - .055;
      if (haze.visible) {
        haze.scale.setScalar(.68 + .32 * discharge - .36 * recall);
        haze.position.set(center.x, center.y - .15 * (1 - recall), center.z - 2.8);
        haze.material.uniforms.charge.value = hazeCharge;
        haze.material.uniforms.phase.value = elapsed;
      }
      core.position.copy(center);
      core.position.z += .73 + .24 * flash;
      core.scale.setScalar(1 - .34 * recall);
      core.material.uniforms.charge.value = coreCharge;
      core.material.uniforms.phase.value = elapsed;
      core.material.uniforms.flash.value = flash;
      if (elapsed < .058 || elapsed >= THEME_BURST_SECONDS - .055) return;

      const planning = arcs.mesh.visible && links.length === 0;
      if (planning) for (const group of groups) group.length = 0;
      for (let i = 0; i < pieces.length; i++) {
        const position = centers[i].setFromMatrixPosition(pieces[i].matrixWorld);
        inverses[i].copy(pieces[i].matrixWorld).invert();
        const radius = position.distanceTo(core.position);
        const primer = ramp(elapsed, .033 + radius * .031, .23 + radius * .047);
        chargePiece(i, core.position, primer * (.10 + .14 * discharge) * (1 - recall));
        if (!planning || radius < .49) continue;
        groups[(position.x >= center.x ? 1 : 0) + (position.y >= center.y ? 2 : 0)].push(i);
      }
      if (!arcs.mesh.visible) return;
      count = 0;
      const seed = startedAt * 11 + 1;
      if (planning) planLinks(seed);
      for (const link of links) transmit(link, elapsed, discharge, sparks);
      for (const highlight of selfFlashes) {
        const age = elapsed - highlight.start;
        const power = ramp(age, 0, .074) * (1 - ramp(age, .133, .218)) * highlight.strength;
        if (power < .006) continue;
        selfSource.copy(centers[highlight.piece]);
        selfSource.x += highlight.side;
        selfSource.y += .25;
        selfSource.z += .60;
        chargePiece(highlight.piece, selfSource, power, ramp(age, .031, .17));
      }
      shedSparks(core.position, elapsed - .535, 1.38 * sparks, seed + 5.6);
      arcs.geometry.setDrawRange(0, count * STEPS * 6);
      arcs.position.needsUpdate = true;
      arcs.power.needsUpdate = true;
    },
  };
}
