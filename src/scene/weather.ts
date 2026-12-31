import {
  BufferAttribute, BufferGeometry, Color, LineSegments, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial,
} from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import type { Atmosphere } from './places/place';
import { paint } from './signs';

/** 濕馬路：倒映街景，依水窪深淺決定清晰程度。 */
export function wetRoad(width: number, depth: number): { object: Reflector; update(time: number): void } {
  const object = new Reflector(new PlaneGeometry(width, depth), {
    textureWidth: 768,
    textureHeight: 768,
    clipBias: 0.002,
    shader: {
      name: 'WetRoad',
      uniforms: {
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        time: { value: 0 },
        asphalt: { value: new Color(0x0b141b) },
      },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 vUv4;
        varying vec3 vWorld;
        void main() {
          vUv4 = textureMatrix * vec4(position, 1.0);
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse;
        uniform vec3 asphalt;
        uniform float time;
        varying vec4 vUv4;
        varying vec3 vWorld;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec2 p = vWorld.xz;
          float puddle = smoothstep(0.35, 0.7, noise(p * vec2(0.55, 0.9)) * 0.7 + noise(p * 2.3) * 0.3);
          float grain = hash(floor(p * 60.0));
          vec2 uv = vUv4.xy / vUv4.w;
          uv += (vec2(noise(p * 9.0 + time * 0.6), noise(p * 9.0 - time * 0.5)) - 0.5) * 0.012;
          float blur = mix(0.03, 0.006, puddle);
          vec3 reflection = vec3(0.0);
          float total = 0.0;
          for (int i = -4; i <= 4; i++) {
            float weight = 1.0 - abs(float(i)) / 5.0;
            reflection += min(texture2D(tDiffuse, uv + vec2(float(i) * blur * 0.15, float(i) * blur)).rgb, vec3(2.0)) * weight;
            total += weight;
          }
          vec3 base = asphalt * (0.8 + grain * 0.5);
          // 車道虛線
          float line = step(abs(p.y - 5.4), 0.05) * step(fract(p.x * 0.4), 0.55);
          base += line * vec3(0.16, 0.15, 0.1);
          gl_FragColor = vec4(base + reflection / total * mix(0.28, 0.75, puddle), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  object.rotation.x = -Math.PI / 2;
  const { uniforms } = object.material as ShaderMaterial;
  return { object, update: (time) => void (uniforms.time!.value = time) };
}

const DROPS = 420;

export function rain(): { object: LineSegments; update(time: number): void } {
  const positions = new Float32Array(DROPS * 6);
  const tails = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) {
    const drop = [(Math.random() - 0.5) * 18, Math.random() * 9, Math.random() * 9 - 1];
    positions.set([...drop, ...drop], i * 6);
    tails[i * 2 + 1] = 1;
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('tail', new BufferAttribute(tails, 1));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float tail;
      uniform float time;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y - time * 7.0, 9.0) + tail * 0.22;
        p.x += tail * 0.02;
        vAlpha = 0.05 + tail * 0.16;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      void main() { gl_FragColor = vec4(0.7, 0.85, 0.95, vAlpha); }`,
  });
  const object = new LineSegments(geometry, material);
  object.frustumCulled = false;
  return { object, update: (time) => void (material.uniforms.time!.value = time) };
}

/** 遠方的天空。 */
export function backdrop(colors: Atmosphere['sky']): Mesh {
  const sky = paint(2, 2, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, 0, h);
    for (const [offset, color] of colors) gradient.addColorStop(offset, color);
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
  });
  const mesh = new Mesh(new PlaneGeometry(80, 26), new MeshBasicMaterial({ map: sky, fog: false }));
  mesh.position.set(0, 9, -20);
  return mesh;
}
