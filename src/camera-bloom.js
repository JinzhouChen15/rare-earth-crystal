import * as THREE from 'three';

const VERTEX = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// Sample the already composed WebGL image so the glass, seams, lights and
// ground reflection all contribute. The DOM artwork stays outside this pass.
export function createCameraBloom(renderer) {
  const copy = new THREE.FramebufferTexture(1, 1);
  copy.minFilter = copy.magFilter = THREE.LinearFilter;
  const halfFloat = renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float');
  const options = { depthBuffer: false, type: halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType };
  const highlights = new THREE.WebGLRenderTarget(1, 1, options);
  const blurred = new THREE.WebGLRenderTarget(1, 1, options);
  const material = (uniforms, fragmentShader, settings = {}) => new THREE.ShaderMaterial({
    uniforms, vertexShader: VERTEX, fragmentShader,
    depthTest: false, depthWrite: false, ...settings,
  });

  const extract = material({
    sceneImage: { value: copy },
    offset: { value: new THREE.Vector2() },
  }, /* glsl */`
uniform sampler2D sceneImage;
uniform vec2 offset;
varying vec2 vUv;
vec3 highlight(vec2 uv) {
  vec3 color = texture2D(sceneImage, uv).rgb;
  float peak = max(color.r, max(color.g, color.b));
  float luma = dot(color, vec3(.2126, .7152, .0722));
  float brightness = mix(luma, peak, .42);
  return color * smoothstep(.65, .92, brightness) * max(0.0, brightness - .48);
}
void main() {
  vec3 sum = highlight(vUv + offset) + highlight(vUv - offset)
           + highlight(vUv + vec2(offset.x, -offset.y))
           + highlight(vUv + vec2(-offset.x, offset.y));
  gl_FragColor = vec4(.25 * sum, 1.0);
}`);

  const blur = material({
    image: { value: null },
    direction: { value: new THREE.Vector2() },
  }, /* glsl */`
uniform sampler2D image;
uniform vec2 direction;
varying vec2 vUv;
void main() {
  vec3 sum = texture2D(image, vUv).rgb * .227027;
  sum += (texture2D(image, vUv + direction * 1.384615).rgb
        + texture2D(image, vUv - direction * 1.384615).rgb) * .316216;
  sum += (texture2D(image, vUv + direction * 3.230769).rgb
        + texture2D(image, vUv - direction * 3.230769).rgb) * .070270;
  gl_FragColor = vec4(sum, 1.0);
}`);

  const composite = material({ image: { value: highlights.texture } }, /* glsl */`
uniform sampler2D image;
varying vec2 vUv;
void main() {
  vec3 light = texture2D(image, vUv).rgb * .67;
  float peak = max(light.r, max(light.g, light.b));
  gl_FragColor = vec4(light, peak);
}`, {
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    // Screen blending preserves headroom in the existing colored highlights.
    blendSrc: THREE.OneMinusDstColorFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });

  const triangle = new THREE.BufferGeometry();
  triangle.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  triangle.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const mesh = new THREE.Mesh(triangle, extract);
  mesh.frustumCulled = false;
  const passScene = new THREE.Scene();
  passScene.add(mesh);
  const passCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  function draw(pass, target) {
    mesh.material = pass;
    renderer.setRenderTarget(target);
    renderer.render(passScene, passCamera);
  }

  function render(width, height) {
    if (copy.image.width !== width || copy.image.height !== height) {
      copy.dispose();
      copy.image = { width, height };
      copy.needsUpdate = true;
      // Keep the blur radius proportional to the exhibit canvas at every size.
      const w = Math.max(1, Math.ceil(width / 4));
      const h = Math.max(1, Math.ceil(height / 4));
      highlights.setSize(w, h);
      blurred.setSize(w, h);
      extract.uniforms.offset.value.set(.25 / w, .25 / h);
    }

    renderer.copyFramebufferToTexture(copy);
    draw(extract, highlights);
    blur.uniforms.image.value = highlights.texture;
    blur.uniforms.direction.value.set(.0059, 0);
    draw(blur, blurred);
    blur.uniforms.image.value = blurred.texture;
    blur.uniforms.direction.value.set(0, .00335);
    draw(blur, highlights);
    draw(composite, null);
  }

  return { render };
}
