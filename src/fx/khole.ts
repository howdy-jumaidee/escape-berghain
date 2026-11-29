// K-hole wormhole post effect (issue #226).
// Polar spiral tunnel rushing toward the centre, drifting with the trip hue,
// ramping in over 0.6 s on khole:in and flashing white-to-normal on khole:out.
// Every division is clamped so near-zero radii can never produce NaN (see #172).
import * as THREE from 'three';
import { Effect, EffectAttribute } from 'postprocessing';

const kholeShader = /* glsl */ `
uniform float intensity;
uniform float flash;
uniform float time;
uniform float hue;
uniform float aspect;

vec3 kholePalette(float t, float h) {
  vec3 a = vec3(0.14, 0.09, 0.24);
  vec3 b = vec3(0.42, 0.34, 0.48);
  vec3 c = vec3(1.0, 1.0, 1.0);
  vec3 d = vec3(0.08 + h, 0.34 + h * 0.7, 0.68 + h * 0.4);
  return clamp(a + b * cos(6.28318 * (c * t + d)), vec3(0.0), vec3(1.0));
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  if (intensity <= 0.001 && flash <= 0.001) {
    outputColor = inputColor;
    return;
  }

  vec2 centered = uv - vec2(0.5);
  vec2 p = vec2(centered.x * max(aspect, 0.5), centered.y);
  float r = max(length(p), 0.003);
  float ang = atan(p.y, p.x + 0.00001);

  // Warp the live scene inward along a spiral as the K-hole pulls you under.
  float twist = intensity * (1.8 / (r + 0.28) + sin(time * 2.1) * 0.35);
  float cs = cos(twist);
  float sn = sin(twist);
  vec2 rotP = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
  float pull = 1.0 - intensity * 0.35 * smoothstep(0.95, 0.05, r);
  vec2 warpedUv = clamp(
    vec2(0.5) + vec2(rotP.x / max(aspect, 0.5), rotP.y) * pull,
    vec2(0.002),
    vec2(0.998)
  );
  vec3 sceneCol = max(texture2D(inputBuffer, warpedUv).rgb, vec3(0.0));

  // Polar tunnel: spiral rings rushing inward toward the vanishing point.
  float invR = clamp(0.42 / r, 0.0, 20.0);
  float spiralA = 0.5 + 0.5 * sin(invR * 5.4 - time * 9.0 + ang * 2.0);
  float spiralB = 0.5 + 0.5 * sin(invR * 10.5 - time * 14.5 - ang * 3.0);
  float spokes = 0.5 + 0.5 * sin(ang * 6.0 + invR * 1.4 - time * 3.2);
  float ringBand = pow(clamp(spiralA, 0.0, 1.0), 2.2) * 0.72 + pow(clamp(spiralB, 0.0, 1.0), 3.0) * 0.45;

  vec3 pal = kholePalette(invR * 0.16 - time * 0.35 + spokes * 0.14, hue * 0.18);
  vec3 coreGlow = kholePalette(time * 0.25 + 0.5, hue * 0.22);

  // Dark abyss at the exact centre framed by bright rushing rings so it reads crisply on phones.
  float centreHole = smoothstep(0.025, 0.17, r);
  float depthFade = smoothstep(0.03, 0.65, r);
  vec3 tunnel = pal * (0.28 + ringBand * 1.15) * (0.45 + 0.55 * depthFade) * centreHole;
  tunnel += coreGlow * smoothstep(0.24, 0.04, r) * smoothstep(0.012, 0.055, r) * 0.85;

  // Blend warped scene into the full wormhole over the 0.6 s ramp.
  vec3 col = mix(sceneCol, mix(sceneCol * 0.28, tunnel, 0.88), clamp(intensity, 0.0, 1.0));

  // White-to-normal flash on khole:out.
  col = mix(col, vec3(0.97, 0.98, 1.0), clamp(flash, 0.0, 1.0));
  outputColor = vec4(clamp(col, vec3(0.0), vec3(1.0)), inputColor.a);
}
`;

export class KholeEffect extends Effect {
  constructor() {
    super('KholeEffect', kholeShader, {
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([
        ['intensity', new THREE.Uniform(0)],
        ['flash', new THREE.Uniform(0)],
        ['time', new THREE.Uniform(0)],
        ['hue', new THREE.Uniform(0)],
        ['aspect', new THREE.Uniform(1.6)],
      ]),
    });
  }

  set(intensity: number, flash: number, time: number, hue: number, aspect: number): void {
    this.uniforms.get('intensity')!.value = intensity;
    this.uniforms.get('flash')!.value = flash;
    this.uniforms.get('time')!.value = time;
    this.uniforms.get('hue')!.value = hue;
    this.uniforms.get('aspect')!.value = Math.max(0.5, Number.isFinite(aspect) ? aspect : 1.6);
  }
}
