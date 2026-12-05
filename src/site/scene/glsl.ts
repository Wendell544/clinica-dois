/** Mapa de dissolução: o mesmo cálculo roda no cristal, na arcada e nas partículas (que se soltam exatamente ali). */
export const DISSOLVE = /* glsl */ `
uniform vec2 uDissolveY;
float dcHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float dcNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dcHash(i), dcHash(i + vec3(1.0, 0.0, 0.0)), f.x),
                 mix(dcHash(i + vec3(0.0, 1.0, 0.0)), dcHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
             mix(mix(dcHash(i + vec3(0.0, 0.0, 1.0)), dcHash(i + vec3(1.0, 0.0, 1.0)), f.x),
                 mix(dcHash(i + vec3(0.0, 1.0, 1.0)), dcHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
// 0 → some primeiro · 1 → some por último (a coroa se desfaz antes das raízes)
float dcDissolve(vec3 p) {
  float h = clamp((p.y - uDissolveY.x) * uDissolveY.y, 0.0, 1.0);
  float n = dcNoise(p * 3.1) * 0.65 + dcNoise(p * 7.7 + 3.7) * 0.35;
  return clamp(0.58 * n + 0.42 * (1.0 - h), 0.0, 1.0);
}
`
