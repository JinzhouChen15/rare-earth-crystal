// Materials for the cube and its light. Everything shares one set of uniforms so the
// seams, tiles, particles and floor all react to the same pulse of energy.
import * as THREE from 'three';

export const U = {
  uThemeProgress: { value: 1 },
  uTime: { value: 0 },
  uFlow: { value: 0 }, // phase of the energy wave: rises while light travels outward, falls while it converges
  uEnergy: { value: 0 }, // 0 at rest … 1 while layers are turning
  uApart: { value: 0 }, // 0 assembled … 1 fully apart
  uFlash: { value: 0 }, // short flare when a face locks in
  uSweep: { value: -9 }, // position of the glint that travels across the glass
  uGlow: { value: 0 }, // 1 while drawing the glow buffer (only light sources stay lit)
  uAmt: { value: 0 }, // how strongly the particles stream instead of hovering
  uDir: { value: 1 }, // +1 light flows outward, -1 inward
  uScale: { value: 1 }, // cube scale
  uPx: { value: 1 }, // pixels per world unit at distance 1
  uCenter: { value: new THREE.Vector3() }, // cube centre in view space
  uInvPivot: { value: new THREE.Matrix4() }, // world -> cube space
};

// Light is added to the picture, and also given coverage (alpha). The canvas sits on a web page,
// and a browser discards colour that has no alpha behind it, so pure add-without-alpha stays invisible
// wherever the canvas is still empty.
export const ADD = {
  transparent: true, depthWrite: false,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
};

const HEAD = /* glsl */`
uniform float uThemeProgress, uTime, uFlow, uEnergy, uApart, uFlash, uSweep, uGlow, uAmt, uDir, uScale, uPx;
uniform vec3 uCenter;
uniform mat4 uInvPivot;
const vec3 ICE = vec3(0.40, 0.72, 1.0);
// a thin shell of light that expands from the cube's core (or contracts into it)
float shell(vec3 p) {
  float w = fract(length(p) * 0.40 - uFlow);
  return pow(1.0 - abs(w - 0.5) * 2.0, 9.0);
}
vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
`;

const SURFACE_VERT = /* glsl */`
${HEAD}
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vP;
#ifdef TILE
attribute vec2 aTile; varying vec2 vTile;
attribute vec2 aOldUv; varying vec2 vOldUv;
attribute float aRevealDelay; varying float vRevealDelay;
#endif
void main() {
  vUv = uv;
  #ifdef TILE
  vTile = aTile; vOldUv = aOldUv; vRevealDelay = aRevealDelay;
  #endif
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = (uInvPivot * w).xyz;
  vec4 mv = viewMatrix * w;
  vV = mv.xyz;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;

// ---- picture tile: a glass panel with a chamfer line, rim light and a travelling glint
export function tileMaterial(map, half, radius) {
  return new THREE.ShaderMaterial({
    defines: { TILE: 1 },
    uniforms: { ...U, map: { value: map }, oldMap: { value: map } },
    vertexShader: SURFACE_VERT,
    fragmentShader: /* glsl */`
${HEAD}
uniform sampler2D map, oldMap;
varying float vRevealDelay; varying vec2 vOldUv;
varying vec2 vUv; varying vec2 vTile; varying vec3 vN; varying vec3 vV; varying vec3 vP;
const float HALF = ${half.toFixed(4)};
const float RAD = ${radius.toFixed(4)};
void main() {
  float reveal = smoothstep(.28 + vRevealDelay, .56 + vRevealDelay, uThemeProgress);
  vec3 img = mix(texture2D(oldMap, vOldUv).rgb, texture2D(map, vUv).rgb, reveal);
  img /= 1.0 + 0.16 * img * img; // soft shoulder: near-white areas keep some headroom for the highlights
  vec3 N = normalize(vN);
  vec3 V = normalize(-vV);
  float ndv = clamp(dot(N, V), 0.0, 1.0);

  // distance from the rounded edge of the tile (0 at the edge, growing inward)
  vec2 q = abs(vTile) - (HALF - RAD);
  float dist = RAD - (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
  float rim = 1.0 - smoothstep(0.0, 0.018, dist);
  float sideEdge = 1.0-smoothstep(.52,.86,ndv);
  float line = 1.0 - smoothstep(mix(.0014,.0028,sideEdge), mix(.0042,.009,sideEdge), abs(dist-.0028));

  float fres = pow(1.0 - ndv, 3.0);
  vec2 c = (vV.xy - uCenter.xy) / uScale;
  float bx = c.x * 0.78 + c.y * 0.62 - uSweep;
  float band = 0.6 * exp(-pow(bx / 0.14, 2.0)) + 0.4 * exp(-pow(bx / 0.5, 2.0)); // bright core, wide soft falloff
  float gloss = pow(clamp(dot(N, normalize(V + normalize(vec3(-0.4, 0.8, 0.5)))), 0.0, 1.0), 20.0);
  float wave = shell(vP);

  vec3 col = img * (0.99 + 0.12 * N.z + 0.08 * N.y);
  col *= 1.0 - 0.07 * rim;
  col *= 1.0 + 0.14 * uFlash;
  // highlights are screened in, so they never burn out a pale picture
  vec3 hi = ICE * line * (0.20 + .42*sideEdge + 0.07 * uEnergy + 0.25 * uApart + 0.16 * uFlash + .45 * band)
          + ICE * fres * 0.29
          + ICE * wave * (0.006 + 0.012 * uEnergy + .04*uApart)
          + vec3(0.72, 0.87, 1.0) * (band * 0.18 * ndv * ndv + gloss * 0.07);
  col += hi * (1.0 - clamp(col, 0.0, 1.0) * 0.85);
  col += ICE * .012 * exp(-pow((vTile.y + HALF) / .04, 2.0));

  if (uGlow > 0.5) {
    col = img * (0.10 * uFlash) + ICE * line * (0.025 + .07*sideEdge + .10 * band + .10 * uApart + .06 * uFlash) + vec3(0.8, 0.9, 1.0) * band * 0.12 * ndv * ndv;
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`,
  });
}

// ---- cubie body: dark glass whose edges carry the light. Assembled, only its rim shows (the seams);
//      apart, each piece is an edge-lit block with a fine inner frame.
export function bodyMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: SURFACE_VERT,
    fragmentShader: /* glsl */`
${HEAD}
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  vec2 p = abs(vUv - 0.5);
  float d = 0.5 - max(p.x, p.y);
  float edge = 1.0 - smoothstep(.001, .006, d);
  float lit = exp(-d * 12.0);
  float corner = smoothstep(0.30, 0.36, min(p.x, p.y));
  float inset = (1.0 - smoothstep(0.0, 0.005, abs(d - 0.085))) * mix(0.2, 1.0, corner) * (gl_FrontFacing ? 1.0 : 0.0);
  float wave = shell(vP);
  float face = gl_FrontFacing ? 1.0 : 0.5;
  vec3 N = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  float fres = pow(1.0 - clamp(dot(N, normalize(-vV)), 0.0, 1.0), 2.5);

  float power = 0.055 + 0.06 * uEnergy + 0.40 * uApart + 0.22 * uFlash;
  vec3 light = ICE * edge * (power + wave * (.025 + .04 * uEnergy + .6 * uApart))
             + ICE * lit * (.015 + .08 * uApart + wave * .15 * uApart)
             + ICE * inset * (.30 * uApart + wave * .3 * uApart)
             + ICE * fres * 0.12;
  light *= face;
  vec3 col = vec3(0.010, 0.026, 0.075) + light;
  float a = clamp(0.30 + edge * 0.7 + lit * 0.15 + inset * 0.3, 0.0, 1.0) * mix(0.7, 1.0, face);
  if (uGlow > 0.5) { col = light * 0.5; a = 1.0; }
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`,
  });
}

// ---- particles: a quiet shell of sparks at rest, a spiral stream out of (or into) the core at work
const SPARK_PATH = /* glsl */`
vec3 path(vec3 dir, float s) { return rotY(dir, s * 1.4) * (0.2 + 3.3 * pow(s, 0.8)); }
float fadeAlong(float s) { return sin(3.14159 * s) * (1.0 - 0.75 * s) * 1.5; }
`;

export function sparkMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    ...ADD,
    vertexShader: /* glsl */`
${HEAD}
${SPARK_PATH}
attribute vec4 aSeed; // rest radius, phase, speed, size
varying float vA;
void main() {
  float s = fract(uFlow * aSeed.z * 1.3 + aSeed.y);
  vec3 rest = rotY(position, uTime * 0.06 * aSeed.z + aSeed.y * 6.2832) * aSeed.x;
  vec3 p = mix(rest, path(position, s), uAmt);
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.8 + aSeed.z) + aSeed.y * 50.0);
  float few = step(0.66, fract(aSeed.y * 7.31));
  vA = mix(0.30 * twinkle * few, fadeAlong(s), uAmt);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSeed.w * uPx / -mv.z * (1.0 + 0.2 * uAmt);
}`,
    fragmentShader: /* glsl */`
${HEAD}
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - d), 2.4);
  gl_FragColor = vec4(ICE * 1.25, a * vA * 0.85);
  #include <colorspace_fragment>
}`,
  });
}

export function streakMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    ...ADD,
    vertexShader: /* glsl */`
${HEAD}
${SPARK_PATH}
attribute vec4 aSeed;
attribute float aEnd; // 0 head, 1 tail
varying float vA;
void main() {
  float s = fract(uFlow * aSeed.z * 1.3 + aSeed.y);
  float at = clamp(s - aEnd * 0.09 * uDir, 0.0, 1.0);
  vA = fadeAlong(s) * (1.0 - aEnd) * uAmt;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(path(position, at), 1.0);
}`,
    fragmentShader: /* glsl */`
${HEAD}
varying float vA;
void main() {
  gl_FragColor = vec4(ICE * 1.1, vA * 0.8);
  #include <colorspace_fragment>
}`,
  });
}

// ---- tethers: beams from the core to each floating piece, with pulses running along them
export function tetherMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    ...ADD,
    vertexShader: /* glsl */`
attribute float aT; attribute float aSeed;
varying float vT; varying float vS;
void main() { vT = aT; vS = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
${HEAD}
varying float vT; varying float vS;
void main() {
  float h = fract(vT * 0.9 - uFlow * 1.2 + vS);
  float pulse = exp(-pow((h - 0.5) * 7.0, 2.0));
  float a = uApart * (0.07 + 0.85 * pulse) * smoothstep(0.0, 0.07, vT);
  gl_FragColor = vec4(ICE * 1.15, a);
  #include <colorspace_fragment>
}`,
  });
}

// ---- thin orbit around the core with a comet running along it
export function orbitMaterial(seed, speed) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uSeed: { value: seed }, uSpeed: { value: speed }, uOpacity: { value: 0 } },
    ...ADD,
    vertexShader: /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
${HEAD}
uniform float uSeed, uSpeed, uOpacity;
varying vec2 vUv;
void main() {
  float h = fract(vUv.x - uTime * uSpeed + uSeed);
  float comet = pow(h, 12.0);
  gl_FragColor = vec4(ICE * (1.0 + comet), (0.14 + 0.86 * comet) * uOpacity);
  #include <colorspace_fragment>
}`,
  });
}

const FLAT_VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

// ---- pulse: a hairline ring with a dashed companion, expanding when a face locks in
export function pulseMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uR: { value: 0 }, uOpacity: { value: 0 } },
    ...ADD,
    vertexShader: FLAT_VERT,
    fragmentShader: /* glsl */`
${HEAD}
uniform float uR, uOpacity;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float ang = atan(p.y, p.x) / 6.2831853 + 0.5;
  float aa = fwidth(r) * 1.2;
  float crisp = 1.0 - smoothstep(0.0012, 0.0012 + aa, abs(r - uR));
  float wake = exp(-pow((r - uR) / 0.03, 2.0)) * 0.14 * step(r, uR);
  float dash = (1.0 - smoothstep(0.0010, 0.0010 + aa, abs(r - uR * 0.90)))
             * step(0.55, fract(ang * 36.0 + uTime * 0.12)) * 0.40;
  gl_FragColor = vec4(ICE * 1.1, (crisp + wake + dash) * uOpacity * mix(1.0, 0.35, uGlow));
  #include <colorspace_fragment>
}`,
  });
}

// ---- floor: a pool of light under the cube with hairline rings that ripple with the energy
export function floorMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    ...ADD,
    side: THREE.DoubleSide,
    vertexShader: FLAT_VERT,
    fragmentShader: /* glsl */`
${HEAD}
varying vec2 vUv;
float ln(float r, float R, float w) { float aa = fwidth(r) * 1.2; return 1.0 - smoothstep(w, w + aa, abs(r - R)); }
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float ang = atan(p.y, p.x) / 6.2831853 + 0.5;
  float fade = 1.0-smoothstep(.94,1.0,r);
  float pool = exp(-r*r*4.8);
  float breathe = .93+.07*sin(uTime*.85);
  float rings = ln(r,.90,.0026)*.92 + ln(r,.72,.0015)*.12;
  float p1=fract(uTime*.135),p2=fract(uTime*.135+.5);
  float ripple=ln(r,.44+.50*p1,.0022)*sin(p1*3.1415926)
             + ln(r,.44+.50*p2,.0022)*sin(p2*3.1415926);
  float power=.72+.24*uEnergy+.28*uApart+.4*uFlash;
  float light=(rings*power*breathe+ripple*.16)*.65*mix(1.0,.5,uGlow);
  if(uGlow<.5)light+=pool*(.10+.07*uEnergy+.1*uApart);
  gl_FragColor = vec4(ICE, light * fade);
  #include <colorspace_fragment>
}`,
  });
}
