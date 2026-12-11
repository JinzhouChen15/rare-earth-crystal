// Materials for the cube and its light. Everything shares one set of uniforms so the
// seams and tiles react to the same motion.
import * as THREE from 'three';

const CUBIE_COUNT = 27;

export const U = {
  uTime: { value: 0 }, // seconds; drives the floor ripples
  uBackdrop: { value: null },
  uHasBackdrop: { value: 0 },
  uFullProjection: { value: new THREE.Matrix4() },
  uAccentFinish: { value: 1 },
  uThemeProgress: { value: 1 },
  uFlow: { value: 0 }, // phase of the energy wave: rises while light travels outward, falls while it converges
  uEnergy: { value: 0 }, // 0 at rest … 1 while layers are turning
  uApart: { value: 0 }, // 0 assembled … 1 fully apart
  uFlash: { value: 0 }, // short flare when a face locks in
  uBurstLight: { value: 0 }, // charge along bevels during a theme transition
  uCubieReaction: { value: Array.from({ length: CUBIE_COUNT }, () => new THREE.Vector4()) },
  uSweep: { value: -9 }, // position of the glint that travels across the glass
  uGlow: { value: 0 }, // 1 while drawing the glow buffer (only light sources stay lit)
  uScale: { value: 1 }, // cube scale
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
uniform float uTime, uThemeProgress, uFlow, uEnergy, uApart, uFlash, uBurstLight, uSweep, uGlow, uScale;
uniform vec3 uCenter;
uniform mat4 uInvPivot;
const vec3 ICE = vec3(0.40, 0.72, 1.0);
// a thin shell of light that expands from the cube's core (or contracts into it)
float shell(vec3 p) {
  float w = fract(length(p) * 0.40 - uFlow);
  return pow(1.0 - abs(w - 0.5) * 2.0, 9.0);
}
`;

const REACTION = /* glsl */`
varying vec3 vCubiePosition;
varying vec4 vReaction;
vec3 reactionLight(vec2 cell, float rim, float innerRim) {
  float charge = vReaction.w;
  if (charge < .002) return vec3(0.0);
  float directionLength = max(1.0, length(vReaction.xyz));
  float travel = directionLength - 1.0;
  float facingCharge = dot(vCubiePosition, vReaction.xyz) / directionLength;
  float litSide = smoothstep(-.4, .38, facingCharge);
  float passing = exp(-7.0 * abs(facingCharge - mix(.45, -.45, travel)));
  float pocket = exp(-6.0 * dot(cell, cell));
  float fissure = cell.y + .68 * cell.x + .11 * sin(cell.x * 14.0 + facingCharge * 7.0 + travel * 2.7);
  float plasma = exp(-abs(fissure) * 23.0) * pocket;
  float bright = smoothstep(.25, .98, charge);
  vec3 depth = vec3(.035, .29, .65) * pocket * (.18 + .48 * litSide + .24 * passing);
  vec3 thread = vec3(.44, .91, 1.0) * plasma * bright * (.33 + .28 * litSide + .39 * passing);
  vec3 glass = mix(vec3(.08, .50, .92), vec3(.64, .93, 1.0), bright * litSide);
  return charge * (depth + thread + glass * (rim * (.18 + .49 * litSide + .33 * passing) + .38 * innerRim));
}
`;

const SURFACE_VERT = /* glsl */`
${HEAD}
varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vP;
attribute float aPiece;
uniform vec4 uCubieReaction[${CUBIE_COUNT}];
varying vec3 vCubiePosition;
varying vec4 vReaction;
#ifdef TILE
attribute vec2 aTile; varying vec2 vTile;
attribute vec3 aCubiePosition;
attribute vec2 aOldUv; varying vec2 vOldUv;
attribute float aRevealDelay;
uniform mat4 uFullProjection;
uniform float uAccentMask, uOldAccentMask;
varying float vRevealDelay;
varying vec2 vAccents;
varying vec3 vRight, vUp;
varying vec4 vScreen;

float accentAt(vec2 faceUv, float mask) {
  vec2 cell = clamp(floor(faceUv * 3.0), 0.0, 2.0);
  // The atlas is drawn top-down, while UV rows count from the bottom.
  float index = cell.x + 3.0 * (2.0 - cell.y);
  return mod(floor(mask / exp2(index)), 2.0);
}
#endif
void main() {
  vUv = uv;
  vReaction = uCubieReaction[int(aPiece)];
  #ifdef TILE
  vCubiePosition = aCubiePosition;
  vTile = aTile; vOldUv = aOldUv; vRevealDelay = aRevealDelay;
  vAccents = vec2(accentAt(aOldUv, uOldAccentMask), accentAt(uv, uAccentMask));
  vRight = normalize(normalMatrix * vec3(1, 0, 0));
  vUp = normalize(normalMatrix * vec3(0, 1, 0));
  #else
  vCubiePosition = position;
  #endif
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = (uInvPivot * w).xyz;
  vec4 mv = viewMatrix * w;
  #ifdef TILE
  vScreen = uFullProjection * mv;
  #endif
  vV = mv.xyz;
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;

// Each face refracts the backdrop and reflects broad lights along its bevel.
export function tileMaterial(map, half, radius, accentMask, oldAccentMask = accentMask) {
  return new THREE.ShaderMaterial({
    defines: { TILE: 1 },
    uniforms: { ...U, map: { value: map }, oldMap: { value: map }, uAccentMask: accentMask, uOldAccentMask: oldAccentMask },
    vertexShader: SURFACE_VERT,
    fragmentShader: /* glsl */`
${HEAD}
${REACTION}
uniform sampler2D map, oldMap, uBackdrop;
uniform float uHasBackdrop, uAccentFinish;
varying float vRevealDelay;
varying vec2 vAccents;
varying vec2 vUv, vTile, vOldUv;
varying vec3 vN, vV, vP, vRight, vUp;
varying vec4 vScreen;
const float HALF = ${half.toFixed(4)};
const float RAD = ${radius.toFixed(4)};

void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(-vV);
  float facing = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 3.0);
  vec2 q = abs(vTile) - (HALF - RAD);
  float inset = RAD - (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0));
  float lip = 1.0 - smoothstep(.0025, .008, abs(inset - .005));
  float bevel = exp(-max(0.0, inset) * 31.0);
  float innerEdge = exp(-abs(inset - .048) * 62.0);
  vec2 slopes = sign(vTile) * exp(-max(vec2(0.0), HALF - abs(vTile)) * 18.0);
  vec3 bevelNormal = normalize(N + .82 * (slopes.x * vRight + slopes.y * vUp));

  // Distinct studio sources for the top, left bevel and right-facing glass.
  vec3 topLight = normalize(vec3(-.46, .82, .48));
  vec3 sideLight = normalize(vec3(.85, .32, .41));
  vec3 floorLight = normalize(vec3(-.35, -.60, .72));
  float sheen = pow(max(0.0, dot(bevelNormal, normalize(topLight + V))), 23.0);
  float strip = pow(max(0.0, dot(bevelNormal, normalize(sideLight + V))), 46.0);
  float bounce = pow(max(0.0, dot(bevelNormal, normalize(floorLight + V))), 29.0);
  vec2 local = (vV.xy - uCenter.xy) / uScale;
  float sweep = exp(-pow((local.x * .78 + local.y * .62 - uSweep) / .26, 2.0));
  float corner = smoothstep(.28, HALF, min(abs(vTile.x), abs(vTile.y)));

  float reveal = smoothstep(.28 + vRevealDelay, .56 + vRevealDelay, uThemeProgress);
  float accent = mix(vAccents.x, vAccents.y, reveal);
  vec3 tint = mix(texture2D(oldMap, vOldUv).rgb, texture2D(map, vUv).rgb, reveal);
  float inlay = smoothstep(.13, .72, dot(tint, vec3(.21, .72, .07)));
  // The face art is engraved in its own hue (the module icons are a cyan gradient), at a fixed brightness.
  vec3 inlayHue = tint / max(max(tint.r, tint.g), max(tint.b, .001)) * .82;
  vec3 engraving = mix(vec3(.39, .62, .77), inlayHue, .8) * inlay * (.65 + .35 * facing);
  vec2 stageUV = vScreen.xy / vScreen.w * .5 + .5;
  vec2 refracted = stageUV + bevelNormal.xy * (.016 + .027 * fresnel) - vTile * .023;
  vec2 innerRay = refracted - slopes * vec2(.029, .022) + N.xy * vec2(.024, .016);
  vec3 backdrop = texture2D(uBackdrop, clamp(refracted, 0.0, 1.0)).rgb;
  vec3 secondary = texture2D(uBackdrop, clamp(innerRay, 0.0, 1.0)).rgb;
  vec3 transmitted = mix(backdrop, secondary * vec3(.69, .99, 1.17), .27 + .41 * bevel) * uHasBackdrop;

  // The narrow internal facet catches light differently across each view angle.
  float facet = smoothstep(-.08, .045, vTile.y + .72 * vTile.x);
  float faceLight = max(0.0, dot(N, topLight));
  vec3 base = tint * (.14 + .46 * max(N.y, 0.0)) + transmitted * .48 + vec3(.001, .006, .015);
  base *= .68 + .42 * smoothstep(-HALF, HALF, vTile.y) + .23 * facet;
  base += vec3(.012, .028, .058) * (fresnel + .27 * faceLight);
  base += vec3(.027, .063, .112) * innerEdge * facet * (.28 + .72 * faceLight);

  const vec3 cyan = vec3(.0015, .72, .88);
  vec2 coreOffset = (vTile - vec2(-.20, -.14)) / vec2(.42, .56);
  float core = exp(-dot(coreOffset, coreOffset));
  vec2 innerPool = (vTile - vec2(.21, .13)) / vec2(.32, .40);
  float depthGlow = exp(-dot(innerPool, innerPool));
  float accentFinish = accent * uAccentFinish;
  float accentIntensity = 1.0 - .30 * uApart * (1.0 - step(1.0, uThemeProgress));
  // Keep the refracted image as a layer over the colored inner light.
  base *= 1.0 - .15 * accent;
  float volume = .14 + .21 * facing + .64 * core + .095 * depthGlow + .20 * bevel;
  vec3 innerLight = cyan * (volume / (1.0 + .20 * volume));
  vec2 hotOffset = (vTile - vec2(-.15, .14)) / vec2(.31, .38);
  float hotCore = exp(-dot(hotOffset, hotOffset));
  float refractedRibbon = exp(-abs(vTile.y + .54 * vTile.x - .24) * 19.0)
                        * smoothstep(-.38, -.12, vTile.x) * (1.0 - smoothstep(.08, .38, vTile.x));
  float blueDepth = smoothstep(-.38, .18, vTile.x - .46 * vTile.y);
  vec3 brightVolume = vec3(.002, .29, .51) * (.78 + .30 * facing + .12 * depthGlow)
                    + vec3(.021, .50, .57) * hotCore
                    + vec3(.014, .16, .23) * refractedRibbon
                    - vec3(0.0, .065, .008) * blueDepth;
  base += accentIntensity * accent * mix(innerLight, brightVolume, uAccentFinish) + engraving;

  float glint = (sheen * 1.27 + strip * .94 + bounce * .66) * (bevel + .22 * corner);
  float mirror = (.42 * pow(sheen, 2.75) + .50 * pow(strip, 2.15) + .29 * pow(bounce, 2.25))
               * (lip * .83 + bevel * .48);
  float frame = lip * (.37 + .31 * fresnel)
              + bevel * (.07 + .15 * corner)
              + innerEdge * (.036 + .17 * strip + .10 * faceLight * facet);
  vec3 mirrorCore = vec3(.82, .95, 1.0) * mirror;
  vec3 edgeLight = ICE * frame + vec3(.83, .94, 1.0) * glint + mirrorCore;
  vec3 charge = vec3(0.0);
  if (uBurstLight > .001) {
    charge = vec3(.09, .72, 1.0) * uBurstLight * (.52 * lip + .19 * bevel)
           * (.35 + .65 * shell(vP));
  }
  charge += reactionLight(vTile, .73 * lip + .49 * bevel, innerEdge);
  edgeLight += charge;
  edgeLight += ICE * bevel * (.24 * sweep + .13 * uApart + .08 * uFlash);
  edgeLight += accentIntensity * cyan * accent * (lip * .49 + innerEdge * .33);
  float upperRim = smoothstep(.34, HALF, vTile.y) * (1.0 - smoothstep(.03, .43, vTile.x));
  float leftRim = (1.0 - smoothstep(-HALF, -.35, vTile.x)) * smoothstep(-.18, .39, vTile.y);
  float rimSpecular = max(upperRim, leftRim) * (.46 + .54 * max(sheen, strip));
  vec3 accentGlint = vec3(.94, .99, 1.0) * (lip * (1.28 * rimSpecular + .48 * mirror)
                    + bevel * .16 * rimSpecular)
                   + vec3(.034, .72, .97) * (innerEdge * (.21 + .28 * rimSpecular) + bevel * .13);
  edgeLight += accentIntensity * accentFinish * accentGlint;

  vec2 upperGlass = (local - vec2(-1.22, 1.70)) / vec2(.36, .23);
  vec2 lowerGlass = (local - vec2(-1.35, -1.30)) / vec2(.29, .38);
  vec2 rightGlass = (local - vec2(1.15, .20)) / vec2(.20, .38);
  float caustic = .92 * exp(-dot(upperGlass, upperGlass))
                + .76 * exp(-dot(lowerGlass, lowerGlass))
                + .55 * exp(-dot(rightGlass, rightGlass));
  vec3 causticLight = vec3(.65, .87, 1.0) * caustic * (.095 + .97 * bevel + .37 * innerEdge);
  float innerScatter = innerEdge * (.25 + .75 * facet) * (.38 * strip + .25 * bounce);
  vec3 scatterLight = vec3(.37, .72, 1.0) * innerScatter
                    + max(secondary - backdrop * .71, vec3(0.0)) * (uHasBackdrop * innerEdge * .67);
  edgeLight += causticLight + scatterLight;
  vec3 color = base + edgeLight * (1.0 - min(base, vec3(.65)));
  // Roll off clipping above the bright end so colored cores keep their detail.
  vec3 excess = max(color - vec3(.78), vec3(0.0));
  color = min(color, vec3(.78)) + excess / (1.0 + 2.8 * excess);

  if (uGlow > .5) {
    vec3 emission = vec3(.78, .94, 1.0) * glint * .78
                  + causticLight * .67 + scatterLight * .73 + mirrorCore * .72 + charge * .84 + engraving * .16
                  + accentIntensity * (cyan * accent * (.27 * lip + .15 * innerEdge)
                  + accentFinish * (accentGlint * .38 + vec3(.009, .30, .39) * hotCore * .44));
    float peak = max(emission.b, max(emission.r, emission.g));
    color = emission * smoothstep(.045, .24, peak);
  }
  gl_FragColor = vec4(color, 1.0);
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
${REACTION}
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

  float power = 0.23 + 0.06 * uEnergy + 0.34 * uApart + 0.19 * uFlash;
  vec3 light = ICE * edge * (power + wave * (.025 + .04 * uEnergy + .6 * uApart))
             + ICE * lit * (.015 + .08 * uApart + wave * .15 * uApart)
             + ICE * inset * (.30 * uApart + wave * .3 * uApart)
             + ICE * fres * 0.18;
  vec3 reaction = reactionLight(vUv - .5, .85 * edge + .39 * lit, inset);
  light += reaction;
  light *= face;
  vec3 col = vec3(0.010, 0.026, 0.075) + light;
  float a = clamp(0.30 + edge * 0.7 + lit * 0.15 + inset * 0.3, 0.0, 1.0) * mix(0.7, 1.0, face);
  if (uGlow > 0.5) { col = (light * .34 + reaction * .20) * smoothstep(.07, .28, light.b); a = 1.0; }
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`,
  });
}

// ---- floor: a pool of light under the cube with hairline rings that ripple outward
// (restored from the earlier exhibit version), plus a shockwave fired when the cube changes module
export function floorMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uShock: { value: -1 }, uShockPower: { value: 0 } },
    ...ADD,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
${HEAD}
varying vec2 vUv;
uniform float uShock, uShockPower;
float ln(float r, float R, float w) { float aa = fwidth(r) * 1.2; return 1.0 - smoothstep(w, w + aa, abs(r - R)); }
void main() {
  vec2 p = (vUv - 0.5) * 2.0;
  float r = length(p);
  float fade = 1.0 - smoothstep(.94, 1.0, r);
  float pool = exp(-r * r * 4.8);
  float breathe = .93 + .07 * sin(uTime * .85);
  float rings = ln(r, .90, .0026) * .92 + ln(r, .72, .0015) * .12;
  float p1 = fract(uTime * .135), p2 = fract(uTime * .135 + .5);
  float ripple = ln(r, .44 + .50 * p1, .0022) * sin(p1 * 3.1415926)
               + ln(r, .44 + .50 * p2, .0022) * sin(p2 * 3.1415926);
  float power = .72 + .24 * uEnergy + .28 * uApart + .4 * uFlash;
  float light = (rings * power * breathe + ripple * .16) * .65 * mix(1.0, .5, uGlow);
  if (uGlow < .5) light += pool * (.10 + .07 * uEnergy + .1 * uApart);
  // shockwave: a bright front with a soft wake, and a fainter echo just behind it
  if (uShock >= 0.0) {
    float e = 1.0 - pow(1.0 - uShock, 3.0);
    float front = .10 + .92 * e;
    float d = r - front;
    float wave = exp(-d * d / .0009) + .45 * exp(-d * d / .012) * step(d, 0.0);
    float echo = ln(r, front * .80, .003) * .55;
    float flash = exp(-r * r * 6.0) * (1.0 - smoothstep(0.0, .35, uShock));
    light += uShockPower * pow(1.0 - uShock, 1.2) * (wave * 1.25 + echo) + uShockPower * flash * .55;
  }
  gl_FragColor = vec4(mix(ICE, vec3(.85, .97, 1.0), clamp(light - .6, 0.0, .6)), light * fade);
  #include <colorspace_fragment>
}`,
  });
}
