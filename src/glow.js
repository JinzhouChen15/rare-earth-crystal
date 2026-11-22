// Soft bloom. The scene is drawn a second time at quarter resolution with only its light
// sources lit, blurred at four radii, and added back over the sharp picture. The main
// picture keeps its full resolution and anti-aliasing; the glow costs very little.
import * as THREE from 'three';

const VERT = /* glsl */`
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export function createGlow(renderer) {
  const float = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const type = float ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const target = (depthBuffer) => new THREE.WebGLRenderTarget(4, 4, {
    type, depthBuffer, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  const sceneRT = target(true);
  const levels = [0, 1, 2, 3].map(() => [target(false), target(false)]);

  const tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));

  const blur = new THREE.ShaderMaterial({
    uniforms: { tex: { value: null }, dir: { value: new THREE.Vector2() } },
    depthTest: false, depthWrite: false,
    vertexShader: VERT,
    fragmentShader: /* glsl */`
uniform sampler2D tex; uniform vec2 dir; varying vec2 vUv;
void main() {
  vec4 c = texture2D(tex, vUv) * 0.2270270270;
  c += (texture2D(tex, vUv + dir * 1.3846153846) + texture2D(tex, vUv - dir * 1.3846153846)) * 0.3162162162;
  c += (texture2D(tex, vUv + dir * 3.2307692308) + texture2D(tex, vUv - dir * 3.2307692308)) * 0.0702702703;
  gl_FragColor = c;
}`,
  });

  const mix = new THREE.ShaderMaterial({
    uniforms: {
      t0: { value: levels[0][1].texture }, t1: { value: levels[1][1].texture },
      t2: { value: levels[2][1].texture }, t3: { value: levels[3][1].texture },
      uStrength: { value: 1 },
    },
    depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, // see ADD in shaders.js
    vertexShader: VERT,
    fragmentShader: /* glsl */`
uniform sampler2D t0, t1, t2, t3; uniform float uStrength; varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  // Favor compact halos. The wide levels only soften the farthest falloff.
  vec3 g = texture2D(t0, vUv).rgb * 0.73 + texture2D(t1, vUv).rgb * 0.52
         + texture2D(t2, vUv).rgb * 0.15 + texture2D(t3, vUv).rgb * 0.035;
  g *= uStrength * vec3(0.76, 0.90, 1.0);
  g = 1.0 - exp(-g);                // soft shoulder instead of clipping
  g = pow(g, vec3(0.85));           // a little toward display space
  g += (hash(gl_FragCoord.xy) - 0.5) * smoothstep(0.0, .025, g.b) / 255.0; // dither: no banding in the wide, dim falloff
  g = max(g, 0.0);
  gl_FragColor = vec4(g, clamp(max(g.r, max(g.g, g.b)), 0.0, 1.0));
}`,
  });

  const quad = new THREE.Mesh(tri, blur);
  quad.frustumCulled = false;
  const quadScene = new THREE.Scene();
  quadScene.add(quad);
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function setSize(w, h) {
    let lw = Math.max(2, Math.ceil(w / 4));
    let lh = Math.max(2, Math.ceil(h / 4));
    sceneRT.setSize(lw, lh);
    for (const [a, b] of levels) {
      a.setSize(lw, lh); b.setSize(lw, lh);
      lw = Math.max(2, Math.ceil(lw / 2)); lh = Math.max(2, Math.ceil(lh / 2));
    }
  }

  // before(height) switches the scene to "light sources only"; after() switches it back
  function render(scene, camera, before, after) {
    before(sceneRT.height);
    renderer.setRenderTarget(sceneRT);
    renderer.clear();
    renderer.render(scene, camera);
    after();

    quad.material = blur;
    let src = sceneRT;
    for (const [a, b] of levels) {
      blur.uniforms.tex.value = src.texture;
      blur.uniforms.dir.value.set(1 / src.width, 0);
      renderer.setRenderTarget(a);
      renderer.render(quadScene, quadCam);
      blur.uniforms.tex.value = a.texture;
      blur.uniforms.dir.value.set(0, 1 / a.height);
      renderer.setRenderTarget(b);
      renderer.render(quadScene, quadCam);
      src = b;
    }

    quad.material = mix;
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);
  }

  return { setSize, render, strength: mix.uniforms.uStrength };
}
