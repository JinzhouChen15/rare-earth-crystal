import * as THREE from 'three';
import { ADD } from './shaders.js';

const CUBE_LAYER = 1;
const SAMPLES_WIDE = 288;
const SAMPLES_HIGH = 96;

const VERTEX = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

function gaussianMaterial(image, x, y, extractHighlights) {
  return new THREE.ShaderMaterial({
    defines: extractHighlights ? { EXTRACT_HIGHLIGHTS: 1 } : {},
    uniforms: {
      image: { value: image },
      stepSize: { value: new THREE.Vector2(x / SAMPLES_WIDE, y / SAMPLES_HIGH) },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: VERTEX,
    fragmentShader: /* glsl */`
uniform sampler2D image;
uniform vec2 stepSize;
varying vec2 vUv;

vec3 sampleLight(vec2 uv) {
  vec3 pixel = texture2D(image, uv).rgb;
#ifdef EXTRACT_HIGHLIGHTS
  float luminance = dot(pixel, vec3(.2126, .7152, .0722));
  return pixel * smoothstep(.085, .36, luminance);
#else
  return pixel;
#endif
}

void main() {
  vec3 blur = sampleLight(vUv) * .227027;
  blur += (sampleLight(vUv + stepSize * 1.384615)
        +  sampleLight(vUv - stepSize * 1.384615)) * .316216;
  blur += (sampleLight(vUv + stepSize * 3.230769)
        +  sampleLight(vUv - stepSize * 3.230769)) * .070270;
  gl_FragColor = vec4(blur, 1.0);
}`,
  });
}

// Capture the lower part of the live cube and blur its highlights in two
// passes. The resulting pool of light stays fixed as the cube hovers.
export function createReflection(renderer, scene, camera, cube, width, height) {
  const capture = new THREE.WebGLRenderTarget(SAMPLES_WIDE, SAMPLES_HIGH);
  const horizontalBlur = new THREE.WebGLRenderTarget(SAMPLES_WIDE, SAMPLES_HIGH, { depthBuffer: false });
  const gaussian = new THREE.WebGLRenderTarget(SAMPLES_WIDE, SAMPLES_HIGH, { depthBuffer: false });
  const blurX = gaussianMaterial(capture.texture, 2.5, 0, true);
  const blurY = gaussianMaterial(horizontalBlur.texture, 0, 3.7, false);
  const filterPass = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurX);
  const filterScene = new THREE.Scene();
  filterScene.add(filterPass);
  const filterCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 10);
  filterCamera.position.z = 1;

  const captureCamera = camera.clone();
  captureCamera.layers.set(CUBE_LAYER);
  cube.traverse(object => {
    if (object.isMesh) object.layers.enable(CUBE_LAYER);
  });

  const sampleWidth = Math.round(width * .74);
  const sampleLeft = (width - sampleWidth) / 2;
  const sampleHeight = 426;
  const floorOffset = 530;
  const visibleHeight = 185;
  const material = new THREE.ShaderMaterial({
    uniforms: {
      image: { value: gaussian.texture },
      opacity: { value: 0 },
    },
    ...ADD,
    depthTest: false,
    vertexShader: VERTEX,
    fragmentShader: /* glsl */`
uniform sampler2D image;
uniform float opacity;
varying vec2 vUv;

void main() {
  float distanceFromFoot = 1.0 - vUv.y;
  vec3 reflected = texture2D(image, vec2(vUv.x, distanceFromFoot)).rgb;
  reflected = mix(reflected, texture2D(image, vec2(vUv.x, distanceFromFoot * .73)).rgb, .29);
  float brightness = max(reflected.b, max(reflected.r, reflected.g));
  float fade = smoothstep(0.0, .085, distanceFromFoot)
             * (1.0 - smoothstep(.16, 1.0, distanceFromFoot));
  float cyanBalance = clamp((reflected.g - reflected.r) / max(.025, brightness), 0.0, 1.0);
  vec3 color = sqrt(reflected / max(.025, brightness)) * mix(vec3(.83, .95, 1.0), vec3(.74, 1.0, 1.0), cyanBalance);
  float light = 1.0 - exp(-(3.35 + .36 * cyanBalance) * brightness);
  gl_FragColor = vec4(color, opacity * fade * light);
}`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(sampleWidth, visibleHeight), material);
  const composite = new THREE.Scene();
  composite.add(quad);
  const screen = new THREE.OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, .1, 10);
  screen.position.z = 1;

  function place(cubeCenterY) {
    const foot = Math.round(cubeCenterY + floorOffset);
    captureCamera.setViewOffset(width, height, sampleLeft, foot - sampleHeight, sampleWidth, sampleHeight);
    quad.position.y = height / 2 - foot - visibleHeight / 2;
  }

  function render(cubeCenterY, opacity) {
    if (opacity <= .01) return;
    place(cubeCenterY);
    material.uniforms.opacity.value = opacity;
    renderer.setRenderTarget(capture);
    renderer.clear();
    renderer.render(scene, captureCamera);

    filterPass.material = blurX;
    renderer.setRenderTarget(horizontalBlur);
    renderer.render(filterScene, filterCamera);
    filterPass.material = blurY;
    renderer.setRenderTarget(gaussian);
    renderer.render(filterScene, filterCamera);

    renderer.setRenderTarget(null);
    renderer.render(composite, screen);
  }

  return { render };
}
