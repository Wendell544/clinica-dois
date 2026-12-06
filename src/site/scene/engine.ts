/**
 * Cena 3D única do site (Three.js), fixa atrás de todo o conteúdo.
 *
 * Um dente de cristal (reflexos de estúdio feitos com "lightformers" — sem HDR externo — e
 * refração do fundo calculada no próprio shader) que, conforme a rolagem, gira, se desfaz em
 * partículas brilhantes, vira explosão → poeira → arcada (que se alinha) → órbitas → e se
 * remonta no rodapé.
 *
 * Leveza: 3 draw calls (fundo, dente, partículas), ~25 mil triângulos, sem passe extra de
 * transmissão nem antisserrilhado pesado; parado, desenha a 30 qps. Só move uniforms por quadro;
 * nenhuma leitura de layout durante a rolagem (posições em cache, medidas só quando o layout
 * muda — e sem depender de transformações, que mudam durante as animações).
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Points,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three'
import { gsap, haptic, ScrollTrigger } from '@/site/motion/gsap'
import type { ToothMesh } from '@/site/webgl/tooth-geometry'
import type { SceneControls } from './store'
import { buildParticles } from './shapes'
import { DISSOLVE } from './glsl'
import { fitArch, prepareArch, type Slot } from './arch-fit'
import { ARCH_TILT, ARCH_YAWS, createArch3D, type ArchState } from './arch3d'
import { createJourney3D } from './journey3d'

export type EngineOptions = {
  reducedMotion: boolean
  /** toque (celular/tablet): menos partículas, inclinação do aparelho, sem antisserrilhado */
  touch: boolean
  lowEnd: boolean
  /** WebGL sem placa de vídeo (só testes automatizados) */
  allowSoftware: boolean
  /** Regulador de desempenho ligado (os testes desligam para fotografar em qualidade máxima) */
  governor: boolean
  /** Posição da rolagem suave (Lenis), quando ativa — evita ler o DOM a cada quadro */
  getScrollY: () => number | null
  onFail: () => void
}

export type SceneEngine = SceneControls & {
  /** Resolve depois de compilar os shaders e desenhar o 1º quadro */
  ready: Promise<void>
  /** Entrada: as partículas convergem e o cristal se forma */
  appear: () => void
  destroy: () => void
}

// ---------------------------------------------------------------------------
// GLSL compartilhado: o "mapa de dissolução" do dente. O mesmo cálculo roda no
// cristal (que some) e nas partículas (que se soltam exatamente ali).
// ---------------------------------------------------------------------------

// O fundo é procedural: a mesma função desenha a tela e é "vista através" do cristal
const BACKDROP_FN = /* glsl */ `
uniform vec3 uBase;
uniform vec3 uGlow;
uniform float uGlowI;
uniform vec3 uIce;
uniform float uIceI;
uniform vec3 uCursor;
uniform vec4 uHalo;
uniform vec2 uRes;
vec3 dcBackdrop(vec2 uv) {
  float aspect = uRes.x / uRes.y;
  vec2 g = (uv - uGlow.xy) * vec2(aspect, 1.0);
  vec2 i = (uv - uIce.xy) * vec2(aspect, 1.0);
  vec2 c = (uv - uCursor.xy) * vec2(aspect, 1.0);
  vec3 champ = vec3(0.839, 0.71, 0.51);
  // a "luz fria" do modelo virou rubi (a cor do ponto do nome)
  vec3 ice = vec3(0.91, 0.47, 0.54);
  vec3 col = uBase;
  col = mix(col, champ, exp(-dot(g, g) / (uGlow.z * uGlow.z)) * uGlowI * 0.16);
  col = mix(col, ice, exp(-dot(i, i) / (uIce.z * uIce.z)) * uIceI * 0.075);
  col = mix(col, champ, exp(-dot(c, c) * 26.0) * uCursor.z * 0.08);
  vec2 h = (uv - uHalo.xy) * vec2(aspect, 1.0);
  float halo = exp(-dot(h, h) / (uHalo.z * uHalo.z));
  col = mix(col, vec3(0.97, 0.93, 0.85), halo * halo * uHalo.w * 0.3 + halo * uHalo.w * 0.12);
  vec2 v = uv - 0.5;
  return col * (1.0 - dot(v, v) * 0.32);
}
`

/**
 * Acabamentos da peça em cada estação da "Jornada" (0 Agendamento · 1 Avaliação · 2 Plano ·
 * 3 Tratamento · 4 Acompanhamento). Cada um muda a cor do corpo do cristal, o quanto ele acende,
 * o acetinado e um detalhe próprio desenhado na superfície. Precisa de `dcNoise`/`dcHash` e `uTime`.
 */
const JOURNEY_LOOKS = /* glsl */ `
struct DcLook { vec3 tint; float gain; float rough; vec3 add; };
// linha fina e antisserrilhada a cada inteiro de x (largura em pixels)
float dcLine(float x, float w) {
  float d = abs(fract(x - 0.5) - 0.5) / max(fwidth(x), 1e-4);
  return 1.0 - clamp(d / w, 0.0, 1.0);
}
DcLook dcLook(float i, vec3 p, float h, float rim) {
  DcLook l;
  if (i < 0.5) {
    // Agendamento: marfim natural, acetinado; ondas suaves saem da frente da coroa (o primeiro contato)
    l.tint = vec3(1.0, 0.88, 0.72);
    l.gain = 0.92;
    l.rough = 0.36;
    float r = length(p - vec3(0.0, 0.12, 0.3));
    float w = fract(r * 3.4 - uTime * 0.4);
    float ring = smoothstep(0.0, 0.025, w) * (1.0 - smoothstep(0.025, 0.11, w)) * exp(-r * 1.1);
    l.add = vec3(1.0, 0.82, 0.55) * ring * (0.16 + 0.3 * rim) + vec3(1.0, 0.86, 0.66) * rim * 0.12;
  } else if (i < 1.5) {
    // Avaliação: o exame — holograma rubi, com cortes e um feixe de leitura
    l.tint = vec3(1.0, 0.62, 0.68);
    l.gain = 0.32;
    l.rough = 0.2;
    float grid = max(dcLine(p.y * 22.0, 1.2), dcLine(p.x * 9.0, 1.0) * 0.55);
    float scan = exp(-pow((h - fract(uTime * 0.22)) * 16.0, 2.0));
    l.add = vec3(1.0, 0.56, 0.64) * (grid * (0.55 + 0.9 * scan) + scan * 0.3 + rim * 0.65);
  } else if (i < 2.5) {
    // Plano: pérola acesa, com aura branco-champanhe pulsando de leve (o plano "faz sentido")
    l.tint = vec3(1.0, 0.97, 0.93);
    l.gain = 1.3;
    l.rough = 0.07;
    float pulse = 0.5 + 0.5 * sin(uTime * 2.1);
    l.add = vec3(1.0, 0.9, 0.72) * (rim * (1.1 + 0.5 * pulse) + 0.06 * pulse);
  } else if (i < 3.5) {
    // Tratamento: porcelana com filigrana champanhe (linhas orgânicas que correm devagar)
    l.tint = vec3(1.0, 0.94, 0.84);
    l.gain = 1.0;
    l.rough = 0.12;
    float n = dcNoise(p * 4.2 + vec3(0.0, uTime * 0.06, 0.0)) * 0.7 + dcNoise(p * 9.0 - 1.7) * 0.3;
    l.add = vec3(1.0, 0.74, 0.36) * (dcLine(n * 9.0, 1.1) * 1.25 + rim * 0.45);
  } else {
    // Acompanhamento: branco polido, com pontos de luz que piscam (o cuidado que continua)
    l.tint = vec3(1.0, 0.995, 0.985);
    l.gain = 1.32;
    l.rough = 0.04;
    vec3 q = p * 12.0;
    float rnd = dcHash(floor(q));
    float tw = pow(max(0.0, sin(uTime * 2.6 + rnd * 40.0)), 8.0);
    float star = step(0.82, rnd) * tw * (1.0 - smoothstep(0.0, 0.32, length(fract(q) - 0.5)));
    l.add = vec3(1.0, 0.96, 0.88) * star * 2.4 + vec3(1.0, 0.82, 0.5) * rim * 0.6;
  }
  return l;
}
`

const BACKDROP_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`

// Fundo: a noite da marca (#120B0E) + brilho champanhe atrás do foco, luz rubi e a "lanterna" do cursor.
// Calculado em sRGB (bate com o CSS) e convertido para linear: o cristal refrata o fundo certo.
const BACKDROP_FRAGMENT = /* glsl */ `
${BACKDROP_FN}
uniform float uTime;
varying vec2 vUv;
void main() {
  gl_FragColor = sRGBTransferEOTF(vec4(dcBackdrop(vUv), 1.0));
  #include <colorspace_fragment>
  // pontilhado de 1/255: degradês escuros sem "faixas"
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
}`

const POINTS_VERTEX = /* glsl */ `
${DISSOLVE}
uniform mat4 uToothM;
uniform vec3 uToothPos;
uniform float uToothSize;
uniform float uThreshold;
uniform vec4 uFromA;
uniform float uFromB;
uniform vec4 uToA;
uniform float uToB;
uniform float uMix;
uniform vec3 uShape;
uniform vec2 uView;
uniform float uTime;
uniform float uMotion;
uniform vec3 uMouse;
uniform float uAspect;
uniform float uKick;
uniform float uSize;
uniform float uPR;
uniform float uOpacity;
uniform float uDensity;
uniform float uRingMax;
// Jornada: as 5 estações (centro e raio no mundo; cor e brilho) e o trecho percorrido do caminho
uniform vec4 uOrb[5];
uniform vec4 uOrbCol[5];
uniform float uOrbOn;
uniform vec2 uPath;
uniform vec2 uDrawRes;
attribute vec3 aBurst;
attribute vec3 aHeart;
attribute vec3 aOrbit;
attribute vec3 aField;
attribute vec4 aRand;
varying vec3 vColor;
varying float vAlpha;
varying float vOrb;
varying float vOrbGlow;

mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }

void main() {
  vOrb = 0.0;
  vOrbGlow = 0.0;
  // os 5 primeiros vértices são as estações da Jornada: uma pérola cada (esfera desenhada no ponto)
  if (gl_VertexID < 5) {
    vec4 ob = uOrb[gl_VertexID];
    vec4 omv = viewMatrix * vec4(ob.xyz, 1.0);
    gl_Position = projectionMatrix * omv;
    vOrb = 1.0;
    vColor = uOrbCol[gl_VertexID].rgb;
    vOrbGlow = uOrbCol[gl_VertexID].w;
    vAlpha = uOrbOn;
    // diâmetro projetado (px do desenho) × 1,6 para caber o halo
    float dia = ob.w * projectionMatrix[1][1] * uDrawRes.y / max(0.1, -omv.z);
    gl_PointSize = uOrbOn < 0.004 ? 0.0 : clamp(dia * 1.6, 2.0, 256.0);
    return;
  }
  float t = uTime * uMotion;
  float S = uShape.z;
  vec3 center = vec3(uShape.xy, 0.0);

  // ---- formas livres
  vec3 pB = center + rotY(t * 0.06) * aBurst * S * (1.0 + 0.05 * sin(t * 0.7 + aRand.z * 6.2832));

  // coração: balança devagar e "bate" (duas pulsações curtas e uma pausa)
  float beatPh = fract(t * 0.42);
  float beat = exp(-pow((beatPh - 0.08) * 22.0, 2.0)) + 0.55 * exp(-pow((beatPh - 0.24) * 22.0, 2.0));
  vec3 pA = center + rotY(sin(t * 0.31) * 0.55) * rotX(-0.08) * aHeart * S * (1.0 + 0.055 * beat);

  float ring = min(aOrbit.x, uRingMax);
  float ang = aOrbit.y + t * (0.17 - ring * 0.04);
  float R = (0.62 + ring * 0.3) * S;
  vec3 o = vec3(cos(ang) * R * 1.5, aOrbit.z * 0.035 * S, sin(ang) * R);
  vec3 pO = center + rotZ(-0.16 + ring * 0.15) * rotX(1.22 - ring * 0.1) * o;

  float fy = fract(aField.y + t * (0.01 + 0.018 * aRand.z));
  float fk = (9.0 - aField.z) / 9.0;
  vec3 pF = vec3(aField.x * uView.x * fk * 1.06, (fy * 2.0 - 1.0) * uView.y * fk * 1.1, aField.z);
  float fieldFade = smoothstep(0.0, 0.14, fy) * smoothstep(1.0, 0.86, fy);
  // densidade: cada capítulo mostra só uma parte das partículas (some/aparece suave na transição)
  float dens = 1.0 - smoothstep(uDensity - 0.06, uDensity, aRand.y);

  float ha = aRand.z * 6.2832 + t * (0.2 + aRand.x * 0.32);
  float hr = (0.36 + aRand.w * aRand.w * 0.5) * uToothSize;
  vec3 pH = uToothPos + vec3(cos(ha) * hr, (aRand.x - 0.5) * 1.05 * uToothSize + sin(ha * 2.0 + aRand.w * 6.0) * 0.04 * uToothSize, sin(ha) * hr * 0.8);

  // ---- mistura escalonada entre o capítulo anterior e o próximo
  float tt = clamp((uMix - aRand.x * 0.4) / 0.6, 0.0, 1.0);
  tt = tt * tt * (3.0 - 2.0 * tt);
  float k = mix(step(0.5, uMix), tt, uMotion);
  vec4 wA = mix(uFromA, uToA, k);
  float wB = mix(uFromB, uToB, k);
  vec3 freeP = pB * wA.x + pA * wA.y + pO * wA.z + pF * wA.w + pH * wB;
  float fade = mix(1.0, fieldFade, wA.w) * dens;
  float sw = sin(k * 3.14159) * uMotion;
  freeP += vec3(sin(aRand.z * 40.0 + t * 1.3), cos(aRand.x * 37.0 + t), sin(aRand.w * 23.0 + t * 0.7)) * sw * 0.32 * S;
  float morphAlpha = mix(abs(uMix * 2.0 - 1.0), 1.0, uMotion);

  // ---- o dente: cada ponto se solta onde o cristal se desfaz (e volta para lá)
  float n = dcDissolve(position);
  float sat = step(aRand.y, 0.07);
  float r = max(sat, smoothstep(n, n + 0.22, uThreshold));
  float er = r * r * (3.0 - 2.0 * r);
  vec3 toothW = (uToothM * vec4(position, 1.0)).xyz;
  vec3 p = mix(toothW, freeP, er);
  p += (toothW - uToothPos) * sin(er * 3.14159) * 0.85;
  p = mix(freeP, p, uMotion);
  p += (p - uToothPos) * uKick * sat * 0.55;

  vec4 mv = viewMatrix * vec4(p, 1.0);

  // ---- o mouse (ou o dedo) abre caminho entre as partículas
  vec4 clip = projectionMatrix * mv;
  vec2 d = (clip.xy / clip.w - uMouse.xy) * vec2(uAspect, 1.0);
  float f = exp(-dot(d, d) * 16.0) * uMouse.z * uMotion;
  mv.xy += normalize(d + 1e-5) * f * 0.6 * (-mv.z / 9.0);
  gl_Position = projectionMatrix * mv;

  // ---- cor: implante → champanhe, coroa → pérola, um pouco de rubi
  float root = smoothstep(0.05, -0.35, position.y);
  vec3 col = mix(vec3(1.0, 0.965, 0.91), vec3(0.98, 0.62, 0.68), step(0.7, aRand.w));
  col = mix(col, vec3(1.0, 0.79, 0.47), max(root * 0.9, step(aRand.w, 0.14)));
  // Jornada: a poeira do caminho já percorrido acende em champanhe, com um brilho na ponta
  float prel = mod(ang - uPath.x, 6.2831853);
  float pdone = step(prel, uPath.y + 0.001) * (1.0 - step(0.5, ring)) * wA.z * uOrbOn;
  float phead = exp(-pow((prel - uPath.y) * 6.0, 2.0)) * pdone;
  col = mix(col, vec3(1.0, 0.82, 0.55) * (1.15 + 0.9 * phead), pdone);
  float visible = max(sat, smoothstep(n - 0.004, n + 0.012, uThreshold));
  float flash = (1.0 - er) * visible * (1.0 - sat) * uMotion;
  float twinkle = 0.78 + 0.22 * sin(t * (1.2 + aRand.z * 2.4) + aRand.x * 40.0);
  vColor = col * (1.0 + flash * 1.6 + f * 0.8) * twinkle;
  vAlpha = uOpacity * visible * fade * morphAlpha * mix(r, 1.0, uMotion);
  float size = uSize * (0.5 + aRand.w * aRand.w * 1.35) * (1.0 + flash * 0.6 + f * 1.2);
  gl_PointSize = vAlpha < 0.004 ? 0.0 : clamp(size * uPR / -mv.z, 1.0, 40.0);
}`

const POINTS_FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
varying float vOrb;
varying float vOrbGlow;
void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(c, c);
  if (d2 > 1.0) discard;
  if (vOrb > 0.5) {
    // estação da Jornada: pérola (esfera com luz própria) + halo champanhe na da vez
    vec2 q = c / 0.625;
    float r2 = dot(q, q);
    vec3 champ = vec3(1.0, 0.76, 0.42);
    vec3 col = champ * vOrbGlow * 0.32 * exp(-max(0.0, sqrt(r2) - 1.0) * 4.0);
    if (r2 < 1.0) {
      vec3 n = vec3(q.x, -q.y, sqrt(1.0 - r2));
      vec3 L = normalize(vec3(-0.45, 0.65, 0.62));
      float dif = clamp(dot(n, L), 0.0, 1.0);
      float spec = pow(clamp(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0, 1.0), 42.0);
      float rim = pow(1.0 - n.z, 2.5);
      vec3 pearl = vColor * (0.2 + 0.72 * dif) + vec3(1.0, 0.97, 0.93) * spec * 0.75 + vColor * rim * 0.3;
      pearl += champ * vOrbGlow * 0.38;
      col = mix(col, pearl, smoothstep(1.0, 0.9, r2));
    }
    gl_FragColor = vec4(col * vAlpha, 1.0);
    return;
  }
  float glow = exp(-d2 * 3.8) - 0.022 + exp(-d2 * 20.0) * 0.55;
  gl_FragColor = vec4(vColor * glow * vAlpha, 1.0);
}`

// ---------------------------------------------------------------------------
// Capítulos: cada seção da página pede uma "pose" da cena (data-scene="...")
// ---------------------------------------------------------------------------
type Weights = [burst: number, heart: number, orbit: number, field: number, halo: number]

type Pose = {
  /** onde fica o dente: 0 âncora do topo · 1 âncora do rodapé · 2 livre (`at`) */
  anchor: number
  /** 0 = cristal inteiro · 1 = só partículas */
  dissolve: number
  w: Weights
  /** giro extra do dente (rad) */
  spin: number
  toothScale: number
  opacity: number
  size: number
  density: number
  /** centro das formas e do dente "livre" (0–1 da tela, y para baixo) */
  at: UV
  /** escala das formas (× menor metade da tela) */
  scale: number
  base: [number, number, number]
  glow: number
  ice: number
  /** onde fica o brilho dourado; null = segue o dente */
  focus: UV | null
  /** quanto a arcada de porcelana aparece (1 = capítulo "Reabilitação") */
  archW: number
  /** quanto a órbita da "Jornada" aparece (1 = capítulo "Como funciona") */
  jW: number
  /** anéis de partículas usados pela forma "órbita" (2 = os 3 anéis; 0 = só o caminho) */
  rings: number
  /** progresso da seção com história (Reabilitação: 0 = início · 1 = sorriso completo; Jornada: estações) */
  story: number
}

/** noite #120B0E e noite-950 #0C0709 (as mesmas do CSS) */
const NOITE_900: [number, number, number] = [18 / 255, 11 / 255, 14 / 255]
const NOITE_950: [number, number, number] = [12 / 255, 7 / 255, 9 / 255]
type UV = [number, number]
const uv = (u: number, v: number): UV => [u, v]
const AT = {
  center: uv(0.5, 0.45),
  hero: uv(0.5, 0.42),
  burst: uv(0.5, 0.46),
  corner: uv(0.86, 0.14),
  orbitWide: uv(0.5, 0.66),
  orbitTall: uv(0.5, 0.62),
  orbitFocus: uv(0.5, 0.62),
  left: uv(0.18, 0.3),
  calm: uv(0.85, 0.1),
  // no computador, acima do parágrafo de abertura (à direita) — a poeira não passa por trás do texto
  introWide: uv(0.88, 0.075),
  introTall: uv(0.8, 0.15),
  introFocusWide: uv(0.88, 0.075),
  introFocusTall: uv(0.8, 0.15),
  footer: uv(0.5, 0.5),
  /** apresentação de abertura: onde o dente se forma (centro, um pouco acima do meio) */
  opening: uv(0.5, 0.375),
}

/**
 * Apresentação de abertura (k: 0 → 1 ao longo de ~3,4 s): a poeira surge como uma nebulosa redonda
 * e se fecha num halo em volta do centro; o cristal se forma ali com bordas douradas, girando até se
 * encaixar. A posição/tamanho do dente vêm à parte (centro da tela).
 */
function fillIntroPose(o: Pose, k: number) {
  resetPose(o)
  o.anchor = 5
  // começa além de "todo desfeito" (nenhum grão preso nas pontas da raiz) e se remonta entre 30% e 75%
  o.dissolve = 1 - smooth((k - 0.3) / 0.45) + 0.3 * (1 - smooth(k / 0.3))
  // nebulosa ("explosão" bem aberta, mais densa no meio, bordas suaves) que se fecha em volta do
  // centro enquanto o dente a absorve; só no fim os grãos que sobram viram o halo — antes disso o
  // halo (um cilindro) com todos os grãos soltos pareceria uma caixa
  const h = smooth((k - 0.5) / 0.32)
  setW(o, 1 - h, 0, 0, 0, h)
  o.scale = 1.05 - 0.42 * smooth((k - 0.04) / 0.62)
  o.density = 1
  o.opacity = smooth(k / 0.12)
  o.size = 1.1
  o.spin = (1 - smooth((k - 0.2) / 0.7)) * 3.2
  o.glow = 1.15
  o.ice = 0.9
  o.focus = null
  o.at = AT.opening
}

const blankPose = (): Pose => ({
  archW: 0,
  jW: 0,
  rings: 2,
  story: 0,
  anchor: 2,
  dissolve: 1,
  w: [0, 0, 0, 1, 0],
  spin: 0,
  toothScale: 1,
  opacity: 1,
  size: 1,
  density: 1,
  at: AT.center,
  scale: 1,
  base: [...NOITE_900],
  glow: 0.5,
  ice: 0.5,
  focus: AT.corner,
})

const setW = (o: Pose, ...w: Weights) => {
  for (let i = 0; i < 5; i++) o.w[i] = w[i]
}
const setBase = (o: Pose, c: [number, number, number]) => {
  o.base[0] = c[0]
  o.base[1] = c[1]
  o.base[2] = c[2]
}
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

/** Onde a arcada cabe (medido a partir do conteúdo real da seção, a cada quadro) */
type ArchPlace = {
  /** centro visual (0–1 da tela) e largura do espaço reservado (mundo) */
  at: UV
  w: number
  /** origem e escala da arcada de porcelana (mundo) */
  x: number
  y: number
  S: number
  /** 0–1: some se o espaço não existe (tela baixa) */
  vis: number
}

/** Onde fica a órbita da "Jornada": centro (0–1 da tela), escala das partículas e visibilidade */
type JourneyPlace = { at: UV; scale: number; vis: number }

/** Onde fica o coração do rodapé (espaço reservado ao lado dos botões): centro, escala e visibilidade */
type HeartPlace = { at: UV; scale: number; vis: number }

type PoseCtx = {
  /** progresso (0–1) da rolagem dentro da própria seção */
  p: number
  /** quanto a seção já subiu, em telas (0 = topo da seção no topo da tela) */
  q: number
  wide: boolean
  arch: ArchPlace
  journey: JourneyPlace
  heart: HeartPlace
}

/**
 * Estação da "Jornada" (0–4, contínua) pelo avanço da seção: gira entre as estações e descansa um
 * pouco em cada uma (dá tempo de ler a etapa — e de ver o dente com o acabamento dela)
 */
function journeyStage(p: number) {
  const raw = Math.min(4, Math.max(0, p * 4))
  const base = Math.min(3, Math.floor(raw))
  return raw >= 4 ? 4 : base + smooth((raw - base - 0.18) / 0.64)
}
/** luz champanhe e luz rubi do fundo em cada estação (Avaliação é a mais rubi, Plano a mais acesa) */
const STAGE_GLOW = [0.85, 0.62, 1.2, 1.1, 1]
const STAGE_ICE = [0.45, 0.95, 0.5, 0.4, 0.6]
const stageValue = (table: number[], s: number) => {
  const i = Math.min(3, Math.floor(s))
  return lerp(table[i], table[i + 1], s - i)
}

const POSES: Record<string, (o: Pose, c: PoseCtx) => void> = {
  // Topo: o cristal flutua na área do herói (acompanha o conteúdo) e se desfaz ao subir
  hero(o, c) {
    o.anchor = 0
    o.dissolve = smooth((c.q - 0.04) / (c.wide ? 0.46 : 0.5))
    o.spin = 3.2 * smooth(c.q / 0.55)
    setW(o, 0, 0, 0, 0, 1)
    o.glow = 1
    o.ice = 0.8
    o.focus = null
    o.at = AT.hero
  },
  // Ao sair do topo: gira rápido e explode em partículas
  burst(o, c) {
    o.anchor = 2
    o.dissolve = 1
    o.spin = 3.4
    o.toothScale = 1.05
    o.opacity = c.wide ? 1 : 0.75
    setW(o, 1, 0, 0, 0, 0)
    o.at = AT.burst
    o.scale = 1.05 + c.p * 0.25
    o.glow = 0.75
    o.ice = 0.6
    o.focus = AT.burst
  },
  // Tratamentos: poeira que sobe devagar atrás dos cartões
  field(o, c) {
    setW(o, 0, 0, 0, 1, 0)
    o.opacity = 0.85
    o.density = c.wide ? 0.75 : 0.45
    o.glow = 0.55
    o.ice = 0.7
    o.focus = AT.corner
  },
  // Tratamentos (trilho 3D): poeira calma e mais rala, para os cartões serem o destaque
  rail(o, c) {
    setW(o, 0, 0, 0, 1, 0)
    o.opacity = 0.7
    o.density = c.wide ? 0.5 : 0.32
    o.glow = 0.55
    o.ice = 0.7
    o.focus = AT.corner
  },
  // Reabilitação: a arcada de porcelana 3D conta a história (ver arch3d.ts); as partículas viram
  // um brilho em órbita em volta dela, que se acende na etapa "sorriso completo"
  arch(o, c) {
    setW(o, 0, 0, 0, 0, 1)
    o.anchor = 3
    o.archW = 1
    o.story = c.p
    o.density = c.wide ? 0.22 : 0.16
    o.size = 0.78
    o.opacity = (0.38 + 0.5 * smooth((c.p - 0.74) / 0.16)) * c.arch.vis
    o.glow = 0.95
    o.ice = 0.45
    o.focus = c.arch.at
    setBase(o, NOITE_950)
  },
  // Como funciona (jornada): o dente de cristal se remonta no centro da órbita 3D de 5 estações
  // (ver journey3d.ts) e a poeira corre exatamente sobre o caminho
  journey(o, c) {
    o.anchor = 4
    o.dissolve = 0
    setW(o, 0, 0, 1, 0, 0)
    o.rings = 0
    o.jW = 1
    o.story = c.p
    o.at = c.journey.at
    o.scale = c.journey.scale
    o.opacity = 0.5 * c.journey.vis
    // a poeira é o próprio caminho da órbita: densa o bastante para ler como uma linha de brilho
    o.density = c.wide ? 0.55 : 0.45
    o.size = 0.8
    const s = journeyStage(c.p)
    o.glow = stageValue(STAGE_GLOW, s)
    o.ice = stageValue(STAGE_ICE, s)
    o.focus = c.journey.at
  },
  // Como funciona: anéis em órbita, como o "chão" da Órbita
  orbit(o, c) {
    setW(o, 0, 0, 1, 0, 0)
    o.at = c.wide ? AT.orbitWide : AT.orbitTall
    o.scale = c.wide ? 1.25 : 1.05
    o.opacity = 0.6
    o.glow = 0.6
    o.ice = 0.55
    o.focus = AT.orbitFocus
  },
  // Doutor e seções de leitura: poeira calma, discreta
  drift(o, c) {
    setW(o, 0, 0, 0, 1, 0)
    o.opacity = 0.6
    o.density = c.wide ? 0.55 : 0.35
    o.size = 0.9
    o.glow = 0.4
    o.ice = 0.45
    o.focus = AT.left
    setBase(o, NOITE_950)
  },
  // Agendamento: quase parado, para não disputar atenção com o formulário
  calm(o, c) {
    setW(o, 0, 0, 0, 1, 0)
    o.opacity = 0.4
    o.density = c.wide ? 0.4 : 0.28
    o.size = 0.85
    o.glow = 0.35
    o.ice = 0.4
    o.focus = AT.calm
  },
  // Abertura das páginas internas: uma nebulosa no canto
  intro(o, c) {
    setW(o, 1, 0, 0, 0, 0)
    o.at = c.wide ? AT.introWide : AT.introTall
    o.scale = 0.36
    o.density = c.wide ? 0.42 : 0.32
    o.opacity = 0.75
    o.glow = 0.9
    o.ice = 0.6
    o.focus = c.wide ? AT.introFocusWide : AT.introFocusTall
  },
  // Rodapé (chamada final): a poeira desenha um coração que balança e bate devagar — o cuidado
  heart(o, c) {
    setW(o, 0, 1, 0, 0, 0)
    o.at = c.heart.at
    o.scale = c.heart.scale
    o.opacity = (c.wide ? 0.85 : 0.75) * c.heart.vis
    o.density = c.wide ? 0.7 : 0.6
    o.size = 0.8
    o.glow = 0.75
    o.ice = 0.8
    o.focus = c.heart.at
    setBase(o, NOITE_950)
  },
  // Rodapé ("contato final"): as partículas voltam e o dente se remonta
  assemble(o) {
    o.anchor = 1
    o.dissolve = 0
    setW(o, 0, 0, 0, 0, 1)
    o.glow = 1
    o.ice = 0.6
    o.focus = null
    o.at = AT.footer
    setBase(o, NOITE_950)
  },
}

const BLANK = blankPose()
function resetPose(o: Pose) {
  const b = BLANK
  o.anchor = b.anchor
  o.dissolve = b.dissolve
  setW(o, ...b.w)
  o.spin = b.spin
  o.toothScale = b.toothScale
  o.opacity = b.opacity
  o.size = b.size
  o.density = b.density
  o.at = b.at
  o.scale = b.scale
  setBase(o, b.base)
  o.glow = b.glow
  o.ice = b.ice
  o.focus = b.focus
  o.archW = b.archW
  o.jW = b.jW
  o.rings = b.rings
  o.story = b.story
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const easeInOutCubic = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

/** out = mistura de a e b (t) — `out.at` precisa ser um vetor próprio (não uma constante AT) */
function lerpPose(out: Pose, a: Pose, b: Pose, t: number) {
  out.anchor = t < 0.5 ? a.anchor : b.anchor
  out.dissolve = lerp(a.dissolve, b.dissolve, t)
  for (let i = 0; i < 5; i++) out.w[i] = lerp(a.w[i], b.w[i], t)
  out.spin = lerp(a.spin, b.spin, t)
  out.toothScale = lerp(a.toothScale, b.toothScale, t)
  out.opacity = lerp(a.opacity, b.opacity, t)
  out.size = lerp(a.size, b.size, t)
  out.density = lerp(a.density, b.density, t)
  out.at[0] = lerp(a.at[0], b.at[0], t)
  out.at[1] = lerp(a.at[1], b.at[1], t)
  out.scale = lerp(a.scale, b.scale, t)
  for (let i = 0; i < 3; i++) out.base[i] = lerp(a.base[i], b.base[i], t)
  out.glow = lerp(a.glow, b.glow, t)
  out.ice = lerp(a.ice, b.ice, t)
  out.focus = t < 0.5 ? a.focus : b.focus
  out.archW = lerp(a.archW, b.archW, t)
  out.jW = lerp(a.jW, b.jW, t)
  out.rings = lerp(a.rings, b.rings, t)
  out.story = t < 0.5 ? a.story : b.story
}
function copyPose(out: Pose, a: Pose) {
  lerpPose(out, a, a, 0)
}
const damp = (current: number, target: number, lambda: number, dt: number) => current + (target - current) * (1 - Math.exp(-lambda * dt))
const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3)

type Rect = { top: number; left: number; width: number; height: number }
type Chapter = { pose: string; top: number; height: number; span: number }

/** Posição no documento SEM transformações (animações de entrada/saída não distorcem a medida) */
function docOffset(el: HTMLElement) {
  let top = 0
  let left = 0
  let e: HTMLElement | null = el
  while (e) {
    top += e.offsetTop
    left += e.offsetLeft
    e = e.offsetParent as HTMLElement | null
  }
  return { top, left }
}

// ---------------------------------------------------------------------------

export function createSceneEngine(canvas: HTMLCanvasElement, mesh: ToothMesh, options: EngineOptions): SceneEngine | null {
  const { reducedMotion: reduced, touch, lowEnd } = options
  const debug = options.allowSoftware

  let renderer: WebGLRenderer
  try {
    renderer = new WebGLRenderer({
      canvas,
      // antisserrilhado (MSAA): a cena é desenhada a no máximo 1,25× e, sem ele, as bordas da coroa
      // serrilham nas telas densas (celulares, Mac). Nas placas de vídeo de celular custa pouco;
      // aparelhos modestos ficam sem, e o regulador baixa a resolução se faltar fôlego.
      antialias: !lowEnd,
      alpha: false,
      stencil: false,
      powerPreference: 'high-performance',
      failIfMajorPerformanceCaveat: !options.allowSoftware,
    })
  } catch (error) {
    console.info('[cena 3D] WebGL indisponível:', error)
    return null
  }

  const maxDpr = lowEnd ? 1 : 1.25
  // teto de pixels desenhados: telas enormes (e tablets) não precisam de tudo isso para um fundo de
  // brilho e poeira — a resolução é o que mais pesa na placa de vídeo
  const maxPixels = lowEnd ? 1.6e6 : touch ? 1.5e6 : 3.2e6
  const baseDpr = Math.min(window.devicePixelRatio || 1, maxDpr)
  let dpr = baseDpr
  /** multiplicador do regulador de desempenho (1 = sem restrição) */
  let dprScale = 1
  renderer.setPixelRatio(dpr)
  renderer.setClearColor(new Color().setRGB(...NOITE_900, 'srgb'), 1)
  renderer.toneMapping = NeutralToneMapping
  renderer.toneMappingExposure = 1.02

  const scene = new Scene()
  const camera = new PerspectiveCamera(35, 1, 0.1, 60)
  camera.position.set(0, 0, 9)

  // ---- Iluminação: estúdio com "lightformers" (painéis de luz) → mapa de ambiente
  const pmrem = new PMREMGenerator(renderer)
  const envScene = new Scene()
  const room = new Mesh(
    new SphereGeometry(20, 32, 16),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader:
        'varying vec3 vDir; void main(){ float y = vDir.y; vec3 c = mix(vec3(0.016, 0.008, 0.01), vec3(0.32, 0.26, 0.2), smoothstep(-0.3, 0.02, y)); c = mix(c, vec3(0.22, 0.17, 0.18), smoothstep(0.02, 0.75, y)); gl_FragColor = vec4(c, 1.0); }',
    }),
  )
  envScene.add(room)
  const lightformer = (color: string, intensity: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(intensity), side: DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    envScene.add(m)
  }
  lightformer('#ffffff', 7, 8, 4, -5, 6, 6) // softbox principal (alto, à esquerda)
  lightformer('#fff8ec', 2.4, 10, 6, 0, 0, 10) // rebatedor frontal suave (a frente do cristal "acende")
  lightformer('#ffe1e5', 3, 1.6, 9, 8, 0.5, 2) // faixa rosada (direita)
  lightformer('#f0d2a2', 4, 10, 1.4, 0, -4, -8) // faixa champanhe (atrás, baixa)
  lightformer('#f2c3cb', 2.2, 4, 4, -8, -1, -5) // contraluz rubi
  const ringLight = new Mesh(new TorusGeometry(3.2, 0.12, 8, 48), new MeshBasicMaterial({ color: new Color('#ffffff').multiplyScalar(3.2) }))
  ringLight.position.set(0, 4.5, 7)
  ringLight.lookAt(0, 0, 0)
  envScene.add(ringLight)
  let envTarget = pmrem.fromScene(envScene, 0.035)
  scene.environment = envTarget.texture
  envScene.traverse((obj) => {
    if (obj instanceof Mesh) {
      obj.geometry.dispose()
      ;(obj.material as MeshBasicMaterial).dispose()
    }
  })
  pmrem.dispose()

  // ---- Fundo
  const backdropUniforms = {
    uBase: { value: new Vector3(...NOITE_900) },
    uGlow: { value: new Vector3(0.72, 0.45, 0.42) },
    uGlowI: { value: 1 },
    uIce: { value: new Vector3(0.06, 0.04, 0.6) },
    uIceI: { value: 0.7 },
    uCursor: { value: new Vector3(0.5, 0.5, 0) },
    uHalo: { value: new Vector4(0.7, 0.5, 0.2, 0) },
    uRes: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
  }
  const drawRes = { value: new Vector2(1, 1) }
  const backdrop = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({ uniforms: backdropUniforms, vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT, depthTest: false, depthWrite: false }),
  )
  backdrop.frustumCulled = false
  backdrop.renderOrder = -10
  scene.add(backdrop)

  // ---- Dente de cristal
  const toothGeometry = new BufferGeometry()
  toothGeometry.setAttribute('position', new BufferAttribute(mesh.positions, 3))
  toothGeometry.setAttribute('normal', new BufferAttribute(mesh.normals, 3))
  toothGeometry.setIndex(new BufferAttribute(mesh.indices, 1))
  // Coroa perolada (a cor tinge a luz que atravessa o cristal) sobre implante champanhe (metal)
  const colors = new Float32Array(mesh.positions.length)
  const crown = new Color(1, 0.985, 0.955)
  const champ = new Color().setRGB(0.93, 0.76, 0.52)
  for (let v = 0; v < mesh.positions.length / 3; v++) {
    const k = mesh.metal[v]
    const shade = 0.82 + 0.18 * mesh.ao[v]
    colors[v * 3] = lerp(crown.r, champ.r, k) * shade
    colors[v * 3 + 1] = lerp(crown.g, champ.g, k) * shade
    colors[v * 3 + 2] = lerp(crown.b, champ.b, k) * shade
  }
  toothGeometry.setAttribute('color', new BufferAttribute(colors, 3))
  toothGeometry.setAttribute('aMetal', new BufferAttribute(mesh.metal, 1))
  toothGeometry.computeBoundingSphere()

  const minY = -mesh.height / 2
  const shared = {
    uThreshold: { value: 1.2 },
    uDissolveY: { value: new Vector2(minY, 1 / mesh.height) },
  }
  const toothUniforms = {
    ...shared,
    uShine: { value: -4 },
    uEdge: { value: new Color().setRGB(1, 0.72, 0.36) },
    /** estação da jornada (0–4, contínua) e o quanto os acabamentos dela aparecem (0–1) */
    uStage: { value: 0 },
    uLook: { value: 0 },
  }
  // Sem passe de transmissão (que desenharia a cena duas vezes): o fundo é procedural, então o
  // próprio shader do cristal calcula o que estaria atrás dele, desviado pela curvatura.
  const crystal = new MeshPhysicalMaterial({
    vertexColors: true,
    color: new Color(0.16, 0.16, 0.17),
    metalness: 0,
    roughness: 0.1,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    iridescence: touch || lowEnd ? 0 : 0.28,
    iridescenceIOR: 1.32,
    iridescenceThicknessMinimum: 180,
    iridescenceThicknessMaximum: 520,
    specularIntensity: 1,
    envMapIntensity: 1.7,
  })
  crystal.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, toothUniforms, backdropUniforms, { uDrawRes: drawRes })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aMetal;\nvarying vec3 vObj;\nvarying float vMetal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;\nvMetal = aMetal;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vObj;\nvarying float vMetal;\nuniform float uThreshold;\nuniform float uShine;\nuniform vec3 uEdge;\nuniform vec2 uDrawRes;\nuniform float uStage;\nuniform float uLook;\nuniform float uTime;\n${DISSOLVE}\n${BACKDROP_FN}\n${JOURNEY_LOOKS}`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float dcN = dcDissolve(vObj);
        if (dcN < uThreshold) discard;
        float dcEdge = 1.0 - smoothstep(0.0, 0.045, dcN - uThreshold);`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // implante: metal champanhe (o reflexo vem do estúdio de luz)
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.78, 0.56), vMetal);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 1.0, vMetal);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.3, vMetal);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += uEdge * dcEdge * 3.2;
        // refração: o fundo visto através do cristal, deslocado pela normal (+ leve dispersão)
        vec3 dcNrm = normalize(vNormal);
        float dcFacing = clamp(abs(dot(dcNrm, normalize(vViewPosition))), 0.0, 1.0);
        vec2 dcOff = dcNrm.xy * (0.05 + 0.12 * (1.0 - dcFacing));
        vec2 dcUv = gl_FragCoord.xy / uDrawRes;
        vec3 dcA = sRGBTransferEOTF(vec4(dcBackdrop(dcUv - dcOff), 1.0)).rgb;
        vec3 dcB = sRGBTransferEOTF(vec4(dcBackdrop(dcUv - dcOff * 1.35), 1.0)).rgb;
        vec3 dcBehind = vec3(dcA.r, mix(dcA.g, dcB.g, 0.5), dcB.b);
        vec3 dcBody = dcBehind * vColor.rgb * (1.0 - pow(1.0 - dcFacing, 3.0) * 0.85) * 1.35;
        // luz interna leve (opala): o cristal lê como pérola, não como vidro escuro
        dcBody += vColor.rgb * (0.04 + 0.1 * dcFacing);
        // núcleo rubi discreto no coração da coroa (a cor do ponto do nome)
        dcBody += vec3(0.91, 0.47, 0.54) * pow(dcFacing, 4.0) * 0.07 * smoothstep(-0.2, 0.5, vObj.y);
        // o metal não é cristal: quase sem refração, só um calor próprio para não sumir no escuro
        dcBody = mix(dcBody, vColor.rgb * 0.05, vMetal * 0.9);
        float dcS = dot(vObj, normalize(vec3(1.0, 0.8, 0.3)));
        vec3 dcGlow = vec3(1.0, 0.93, 0.8) * exp(-pow((dcS - uShine) * 2.4, 2.0)) * 0.6;
        // Jornada: o acabamento da estação; na troca, uma faixa dourada desce da coroa às raízes e,
        // por onde passa, o dente já fica com o acabamento da próxima estação
        if (uLook > 0.001) {
          float dcH = clamp((vObj.y - uDissolveY.x) * uDissolveY.y, 0.0, 1.0);
          float dcRim = pow(1.0 - dcFacing, 3.0);
          float dcBase = min(floor(uStage), 3.0);
          float dcF = uStage - dcBase;
          DcLook dcL;
          float dcBand = 0.0;
          if (dcF < 0.0005) dcL = dcLook(dcBase, vObj, dcH, dcRim);
          else if (dcF > 0.9995) dcL = dcLook(dcBase + 1.0, vObj, dcH, dcRim);
          else {
            float dcBp = 1.1 - 1.2 * dcF;
            float dcPass = smoothstep(dcBp - 0.03, dcBp + 0.03, dcH);
            DcLook dcL0 = dcLook(dcBase, vObj, dcH, dcRim);
            DcLook dcL1 = dcLook(dcBase + 1.0, vObj, dcH, dcRim);
            dcL.tint = mix(dcL0.tint, dcL1.tint, dcPass);
            dcL.gain = mix(dcL0.gain, dcL1.gain, dcPass);
            dcL.rough = mix(dcL0.rough, dcL1.rough, dcPass);
            dcL.add = mix(dcL0.add, dcL1.add, dcPass);
            float dcD = dcH - dcBp;
            dcBand = (exp(-pow(dcD * 46.0, 2.0)) + exp(-pow(dcD * 13.0, 2.0)) * 0.3) * (0.75 + 0.5 * dcNoise(vObj * 34.0 + uTime * 2.0));
          }
          dcBody = mix(dcBody, dcBody * dcL.tint * dcL.gain, uLook);
          roughnessFactor = mix(roughnessFactor, dcL.rough, uLook);
          dcGlow += (dcL.add + vec3(1.0, 0.85, 0.55) * dcBand * 2.4) * uLook;
        }
        totalEmissiveRadiance += dcBody + dcGlow;`,
      )
  }
  const tooth = new Mesh(toothGeometry, crystal)
  const pivot = new Group()
  pivot.add(tooth)
  scene.add(pivot)

  // ---- Partículas
  const data = buildParticles(mesh.surface, lowEnd ? 4000 : touch ? 5000 : 10000)
  // os 5 primeiros vértices são as estações da Jornada (o shader os desenha como pérolas)
  const STATIONS = 5
  const withStations = (arr: Float32Array, size: number) => {
    const out = new Float32Array(arr.length + STATIONS * size)
    out.set(arr, STATIONS * size)
    return new BufferAttribute(out, size)
  }
  const pointsGeometry = new BufferGeometry()
  pointsGeometry.setAttribute('position', withStations(data.tooth, 3))
  pointsGeometry.setAttribute('aBurst', withStations(data.burst, 3))
  pointsGeometry.setAttribute('aHeart', withStations(data.heart, 3))
  pointsGeometry.setAttribute('aOrbit', withStations(data.orbit, 3))
  pointsGeometry.setAttribute('aField', withStations(data.field, 3))
  pointsGeometry.setAttribute('aRand', withStations(data.rand, 4))
  const pointUniforms = {
    ...shared,
    uToothM: { value: tooth.matrixWorld },
    uToothPos: { value: pivot.position },
    uToothSize: { value: 2 },
    uFromA: { value: new Vector4(0, 0, 0, 0) },
    uFromB: { value: 1 },
    uToA: { value: new Vector4(0, 0, 0, 0) },
    uToB: { value: 1 },
    uMix: { value: 0 },
    uShape: { value: new Vector3(0, 0, 1) },
    uView: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uMotion: { value: reduced ? 0 : 1 },
    uMouse: { value: new Vector3(0, 0, 0) },
    uAspect: { value: 1 },
    uKick: { value: 0 },
    uSize: { value: touch ? 36 : 33 },
    uPR: { value: dpr },
    uOpacity: { value: 1 },
    uDensity: { value: 1 },
    uRingMax: { value: 2 },
    uOrb: { value: Array.from({ length: STATIONS }, () => new Vector4()) },
    uOrbCol: { value: Array.from({ length: STATIONS }, () => new Vector4()) },
    uOrbOn: { value: 0 },
    uPath: { value: new Vector2() },
    uDrawRes: drawRes,
  }
  const points = new Points(
    pointsGeometry,
    new ShaderMaterial({
      uniforms: pointUniforms,
      vertexShader: POINTS_VERTEX,
      fragmentShader: POINTS_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  )
  points.frustumCulled = false
  points.renderOrder = 10
  scene.add(points)

  // ---- Arcada de porcelana da "Reabilitação" (10 dentes com instâncias: 1 chamada de desenho)
  const arch3d = createArch3D()
  arch3d.group.visible = false
  scene.add(arch3d.group)
  const solidSamples = prepareArch(arch3d.samples.after, arch3d.samples.before, arch3d.samples.count, arch3d.samples.count, {
    tilt: ARCH_TILT,
    yaws: ARCH_YAWS,
  })
  const archLift = new Float32Array(arch3d.count)
  const archBounce = new Float32Array(arch3d.count)
  const archState: ArchState = {
    scan: -9,
    scanI: 0,
    ghost: 0,
    implant: 0,
    crown: 0,
    implantOut: 0,
    shine: -9,
    shineI: 0,
    lift: archLift,
    bounce: archBounce,
    threshold: 1.2,
  }
  /** gestos sobre a arcada: arrastar gira, mouse/dedo levanta dentes, tocar faz uma onda */
  const archGest = { yaw: 0, vel: 0, down: false, dragging: false, hover: false, hx: 0, hy: 0, sx: 0, sy: 0, lastX: 0, lastT: 0, idle: 0, ripple: -1, rippleK: 0, tapShine: 1 }
  const tmpV = new Vector3()

  // ---- Órbita da "Jornada": sem desenho próprio — o caminho é a poeira e as estações são pérolas
  // desenhadas pelo shader das partículas (ver journey3d.ts)
  const journey3d = createJourney3D(STATIONS)
  journey3d.group.visible = false
  pointUniforms.uOrb.value = journey3d.orbs
  pointUniforms.uOrbCol.value = journey3d.orbColors
  pointUniforms.uPath.value = journey3d.path
  const journeyPlace: JourneyPlace = { at: [0.5, 0.5], scale: 1, vis: 0 }
  const heartPlace: HeartPlace = { at: [0.5, 0.5], scale: 0.4, vis: 0 }
  /** centro (mundo) e raio da órbita em px, a cada quadro */
  const jFrame = { x: 0, y: 0, z0: 0, R: 1, Rpx: 1, slotLeft: 0, slotTop: 0, s: 0 }
  const jGest = { hover: false, hx: 0, hy: 0, idx: -1, down: false, sx: 0, sy: 0 }
  const jScreen = Array.from({ length: journey3d.count }, () => ({ x: 0, y: 0, r: 0 }))
  function jNearest(px: number, py: number, reach: number) {
    let best = -1
    let bestD = Infinity
    for (let k = 0; k < journey3d.count; k++) {
      const d = Math.hypot(jScreen[k].x - px, jScreen[k].y - py)
      if (d < bestD && d < Math.max(26, jScreen[k].r * reach)) {
        bestD = d
        best = k
      }
    }
    return best
  }
  function jMove(e: PointerEvent) {
    jGest.hover = true
    jGest.hx = e.clientX
    jGest.hy = e.clientY
    lastActive = performance.now()
  }
  function jDown(e: PointerEvent) {
    jGest.down = true
    jGest.sx = e.clientX
    jGest.sy = e.clientY
    jMove(e)
  }
  function jUp(e: PointerEvent) {
    if (!jGest.down) return
    jGest.down = false
    if (Math.hypot(e.clientX - jGest.sx, e.clientY - jGest.sy) > 10) return
    const k = jNearest(e.clientX, e.clientY, 2.8)
    if (k >= 0) {
      haptic(10)
      ;(e.currentTarget as HTMLElement).dispatchEvent(new CustomEvent('journey:go', { detail: k }))
    }
    if (e.pointerType !== 'mouse') jGest.hover = false
  }
  function jLeave() {
    jGest.hover = false
    jGest.down = false
  }
  function bindJourney(el: HTMLElement) {
    el.addEventListener('pointermove', jMove)
    el.addEventListener('pointerdown', jDown)
    el.addEventListener('pointerup', jUp)
    el.addEventListener('pointercancel', jLeave)
    el.addEventListener('pointerleave', jLeave)
  }
  function unbindJourney(el: HTMLElement) {
    el.removeEventListener('pointermove', jMove)
    el.removeEventListener('pointerdown', jDown)
    el.removeEventListener('pointerup', jUp)
    el.removeEventListener('pointercancel', jLeave)
    el.removeEventListener('pointerleave', jLeave)
  }

  /** último transform/opacity escrito em cada nome de estação */
  const labelCache: { t: string; o: string }[] = []
  /** a órbita a cada quadro: posição/escala pelo espaço reservado, giro pela rolagem, nomes e mouse */
  function updateJourney(dt: number, jW: number) {
    const s = journeyStage(A.jW > 0 ? A.story : B.story)
    jFrame.s = s
    const amount = smooth((jW - 0.05) / 0.8)
    const g = journey3d.group
    g.position.set(jFrame.x, jFrame.y, 0)
    g.scale.setScalar(jFrame.R)
    g.rotation.set(reduced ? 0 : tilt.y * 0.06, reduced ? 0 : tilt.x * 0.12, 0)
    g.updateMatrixWorld(true)
    // mouse/dedo sobre uma estação: ela cresce e o nome acende
    jGest.idx = jGest.hover ? jNearest(jGest.hx, jGest.hy, 2.4) : -1
    journey3d.update({ s, hover: jGest.idx, amount })
    pointUniforms.uOrbOn.value = journey3d.group.visible ? amount : 0
    // nomes ao lado de cada estação (posição projetada na tela)
    const labels = journey?.labels ?? []
    const ringM = journey3d.ring.matrixWorld
    for (let k = 0; k < journey3d.count; k++) {
      journey3d.localPoint(journey3d.angleOf(k, s), tmpV).applyMatrix4(ringM)
      const depth = tmpV.z
      tmpV.project(camera)
      const sx = (tmpV.x * 0.5 + 0.5) * width
      const sy = (0.5 - tmpV.y * 0.5) * height
      const rPx = journey3d.orbRadius(k, s, jGest.idx) * jFrame.Rpx
      jScreen[k].x = sx
      jScreen[k].y = sy
      jScreen[k].r = rPx
      const el = labels[k]
      if (!el) continue
      const front = smooth((depth - jFrame.z0 + jFrame.R * 0.4) / (jFrame.R * 0.8))
      const half = (journey?.labelW[k] ?? 86) / 2 + 6
      const lx = Math.min(Math.max(sx - jFrame.slotLeft, half), Math.max(half, (journey?.w ?? width) - half))
      // só escreve no DOM quando muda (parada na estação, nada é reescrito a cada quadro)
      const c = (labelCache[k] ??= { t: '', o: '' })
      const t = `translate3d(${lx.toFixed(1)}px, ${(sy - jFrame.slotTop + rPx + 9).toFixed(1)}px, 0) translateX(-50%)`
      const o = (amount * (0.3 + 0.7 * front) * (k === jGest.idx ? 1 : 0.92)).toFixed(3)
      if (t !== c.t) el.style.transform = c.t = t
      if (o !== c.o) el.style.opacity = c.o = o
    }
    if (jGest.hover || Math.abs(s - Math.round(s)) > 0.001) {
      lastActive = performance.now()
      dirty = Math.max(dirty, 1)
    }
    void dt
  }

  /** dente mais perto de um ponto da tela (px) */
  function nearestTooth(px: number, py: number) {
    let best = 0
    let bestD = Infinity
    for (let i = 0; i < arch3d.count; i++) {
      tmpV.copy(arch3d.centers[i]).applyMatrix4(arch3d.group.matrixWorld).project(camera)
      const d = Math.hypot((tmpV.x * 0.5 + 0.5) * width - px, (0.5 - tmpV.y * 0.5) * height - py)
      if (d < bestD) {
        bestD = d
        best = i
      }
    }
    return best
  }
  function archDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    archGest.down = true
    archGest.dragging = false
    archGest.sx = archGest.lastX = e.clientX
    archGest.sy = e.clientY
    archGest.lastT = e.timeStamp
    archGest.hover = true
    archGest.hx = e.clientX
    archGest.hy = e.clientY
    lastActive = performance.now()
  }
  function archMove(e: PointerEvent) {
    archGest.hover = true
    archGest.hx = e.clientX
    archGest.hy = e.clientY
    lastActive = performance.now()
    if (!archGest.down) return
    if (!archGest.dragging) {
      const ax = Math.abs(e.clientX - archGest.sx)
      if (ax < 6 || ax < Math.abs(e.clientY - archGest.sy)) return
      archGest.dragging = true
      ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
    }
    const delta = (e.clientX - archGest.lastX) * 0.006
    const dtS = Math.max(8, e.timeStamp - archGest.lastT) / 1000
    archGest.yaw += delta
    archGest.vel = archGest.vel * 0.5 + (delta / dtS) * 0.5
    archGest.lastX = e.clientX
    archGest.lastT = e.timeStamp
    archGest.idle = performance.now()
  }
  function archUp(e: PointerEvent) {
    if (!archGest.down) return
    archGest.down = false
    if (!archGest.dragging) {
      // toque/clique: uma onda percorre os dentes a partir do mais próximo, e um reflexo passa
      archGest.rippleK = nearestTooth(e.clientX, e.clientY)
      archGest.ripple = 0
      archGest.tapShine = 0
      haptic(10)
    }
    archGest.dragging = false
    archGest.idle = performance.now()
    if (e.pointerType !== 'mouse') archGest.hover = false
  }
  function archLeave() {
    archGest.hover = false
    archGest.down = false
    archGest.dragging = false
  }
  function bindArch(el: HTMLElement) {
    el.addEventListener('pointerdown', archDown)
    el.addEventListener('pointermove', archMove)
    el.addEventListener('pointerup', archUp)
    el.addEventListener('pointercancel', archLeave)
    el.addEventListener('pointerleave', archLeave)
  }
  function unbindArch(el: HTMLElement) {
    el.removeEventListener('pointerdown', archDown)
    el.removeEventListener('pointermove', archMove)
    el.removeEventListener('pointerup', archUp)
    el.removeEventListener('pointercancel', archLeave)
    el.removeEventListener('pointerleave', archLeave)
  }

  /** a arcada de porcelana a cada quadro: história (rolagem), giro, dentes levantados e onda */
  function updateArch(dt: number, archW: number) {
    const story = reduced ? 1 : A.archW > 0 ? A.story : B.story
    // avaliação: uma leitura rubi atravessa a arcada e os dentes que faltam aparecem em contorno
    const scanK = Math.min(1, Math.max(0, (story - 0.03) / 0.19))
    archState.scan = -3.8 + 7.6 * scanK
    archState.scanI = 0.9 * Math.sin(Math.PI * scanK)
    archState.ghost = smooth((story - 0.08) / 0.14)
    // implante sobe girando · a coroa se materializa · no fim o implante "entra" no osso
    archState.implant = smooth((story - 0.29) / 0.19)
    archState.crown = smooth((story - 0.53) / 0.17)
    archState.implantOut = smooth((story - 0.78) / 0.12)
    // reflexo: atravessa a arcada uma vez na etapa "sorriso completo" (ou ao tocar)
    const glow = smooth((story - 0.76) / 0.14)
    if (archGest.tapShine < 1) archGest.tapShine = Math.min(1, archGest.tapShine + dt / 0.9)
    const tapOn = archGest.tapShine < 1
    archState.shine = tapOn ? -5 + 10 * easeOutCubic(archGest.tapShine) : -5 + 10 * glow
    archState.shineI = tapOn ? 0.9 * Math.sin(Math.PI * archGest.tapShine) : 0.8 * Math.sin(Math.PI * glow)
    archState.threshold = lerp(1.16, -0.02, smooth((archW - 0.05) / 0.8))
    // giro: um pouco com a rolagem, com o mouse/inclinação do celular e com o arrasto (volta sozinho)
    if (!archGest.dragging) {
      archGest.yaw += archGest.vel * dt
      archGest.vel *= Math.exp(-dt * 3.2)
      if (performance.now() - archGest.idle > 1600) archGest.yaw = damp(archGest.yaw, 0, 1.1, dt)
    }
    archGest.yaw = Math.max(-0.3, Math.min(0.3, archGest.yaw))
    const g = arch3d.group
    g.position.set(archPlace.x, archPlace.y, 0)
    g.scale.setScalar(archPlace.S)
    g.rotation.set(
      ARCH_TILT + (reduced ? 0 : tilt.y * 0.08),
      (story - 0.5) * 0.32 + archGest.yaw + (reduced ? 0 : tilt.x * 0.14 + Math.sin(time * 0.35) * 0.03),
      0,
    )
    g.updateMatrixWorld()
    // dentes sob o mouse/dedo levantam como teclas de piano
    const radius = Math.max(18, (archPlace.S * 0.8 * height) / (2 * halfH))
    if (archGest.ripple >= 0) archGest.ripple += dt
    let moving = archGest.dragging || Math.abs(archGest.vel) > 0.01
    for (let i = 0; i < arch3d.count; i++) {
      let target = 0
      if (archGest.hover && !archGest.dragging) {
        tmpV.copy(arch3d.centers[i]).applyMatrix4(g.matrixWorld).project(camera)
        const d = Math.hypot((tmpV.x * 0.5 + 0.5) * width - archGest.hx, (0.5 - tmpV.y * 0.5) * height - archGest.hy) / radius
        target = Math.exp(-d * d * 0.9)
      }
      archLift[i] = reduced ? 0 : damp(archLift[i], target, 10, dt)
      const tau = archGest.ripple - Math.abs(i - archGest.rippleK) * 0.055
      archBounce[i] = archGest.ripple >= 0 && tau > 0 && !reduced ? 0.16 * Math.exp(-tau * 3.2) * Math.sin(tau * 15) : 0
      if (Math.abs(archLift[i] - target) > 0.01 || archBounce[i] !== 0) moving = true
    }
    if (archGest.ripple > 2.5) archGest.ripple = -1
    if (moving || tapOn) {
      lastActive = performance.now()
      dirty = Math.max(dirty, 1)
    }
    arch3d.update(archState)
  }

  // ---------------------------------------------------------------------------
  // Layout em cache (medido só quando muda) e entrada do usuário
  // ---------------------------------------------------------------------------
  let width = 1, height = 1, viewH = window.innerHeight
  let halfH = 1, halfW = 1
  let chapters: Chapter[] = []
  let covers: { top: number; bottom: number }[] = []
  let heroRect: Rect | null = null
  let heartRect: Rect | null = null
  let docHeight = 1e9
  let footerRect: Rect | null = null
  let nativeY = window.scrollY
  /**
   * "Reabilitação": a seção fica fixa na tela (sticky) por `len` px de rolagem, a partir de `start`.
   * A arcada já vem ajustada ao espaço reservado dela: centro (u, v), escala, altura na tela (px).
   */
  let smile: { start: number; len: number; cx: number; cy: number; sw: number; x: number; y: number; S: number; vis: number } | null = null
  /** "Como funciona": a seção também fica presa na tela; guardamos o espaço da órbita e os nomes */
  let journey: { start: number; len: number; left: number; rel: number; w: number; h: number; labels: HTMLElement[]; labelW: number[] } | null = null
  let observedJourney: HTMLElement | null = null
  const measureJourney = () => {
    const slotEl = document.querySelector<HTMLElement>('[data-scene-anchor="journey"]')
    const pinEl = slotEl?.closest<HTMLElement>('[data-pin]')
    const section = pinEl?.parentElement
    if (observedJourney !== slotEl) {
      if (observedJourney) {
        slotRo.unobserve(observedJourney)
        unbindJourney(observedJourney)
      }
      if (slotEl) {
        slotRo.observe(slotEl)
        bindJourney(slotEl)
      }
      observedJourney = slotEl ?? null
    }
    if (!slotEl || !pinEl || !section) return null
    const pr = pinEl.getBoundingClientRect()
    const sr = slotEl.getBoundingClientRect()
    const sticky = getComputedStyle(pinEl).position === 'sticky'
    return {
      start: docOffset(section).top,
      len: sticky ? Math.max(0, section.offsetHeight - pinEl.offsetHeight) : 0,
      left: sr.left,
      rel: sr.top - pr.top,
      w: sr.width,
      h: sr.height,
      labels: Array.from(slotEl.querySelectorAll<HTMLElement>('[data-orbit-label]')),
      // largura de cada nome: para nunca sair do espaço (nem da tela) quando a estação está na ponta
      labelW: Array.from(slotEl.querySelectorAll<HTMLElement>('[data-orbit-label]')).map((l) => l.offsetWidth || 86),
    }
  }
  let smileKey = ''
  let observedSlot: Element | null = null
  // o espaço reservado muda de tamanho sem a página mudar (fonte que chega, texto de 2 ou 3 linhas)
  const slotRo = new ResizeObserver(() => queueMeasure())

  const rectOf = (el: HTMLElement | null): Rect | null => {
    if (!el) return null
    const o = docOffset(el)
    return { top: o.top, left: o.left, width: el.offsetWidth, height: el.offsetHeight }
  }
  const measureSmile = () => {
    const slotEl = document.querySelector<HTMLElement>('[data-scene-anchor="arch"]')
    const pinEl = slotEl?.closest<HTMLElement>('[data-pin]')
    const section = pinEl?.parentElement
    if (observedSlot !== slotEl) {
      if (observedSlot) {
        slotRo.unobserve(observedSlot)
        unbindArch(observedSlot as HTMLElement)
      }
      if (slotEl) {
        slotRo.observe(slotEl)
        bindArch(slotEl)
      }
      observedSlot = slotEl
    }
    if (!slotEl || !pinEl || !section) return null
    // medidas relativas ao bloco fixo (valem esteja ele fixado ou não)
    const pr = pinEl.getBoundingClientRect()
    const sr = slotEl.getBoundingClientRect()
    const sticky = getComputedStyle(pinEl).position === 'sticky'
    const start = docOffset(section).top
    const len = sticky ? Math.max(0, section.offsetHeight - pinEl.offsetHeight) : 0
    const rel = sr.top - pr.top
    // a conta da arcada só se refaz quando o espaço reservado (ou a tela) muda de verdade
    const key = [Math.round(sr.left), Math.round(rel), Math.round(sr.width), Math.round(sr.height), width, height].join('|')
    if (key === smileKey && smile) return { ...smile, start, len }
    smileKey = key
    const perPx = (2 * halfH) / height
    const cx = sr.left + sr.width / 2
    const cy = rel + sr.height / 2
    if (sr.width < 8 || sr.height < 8) return { start, len, cx, cy, sw: 0, x: 0, y: 0, S: 1, vis: 0 }
    const slot: Slot = { cx, cy, w: sr.width, h: sr.height }
    const fit = fitArch(solidSamples, { width, height, fov: camera.fov, camZ: camera.position.z }, slot)
    return { start, len, cx, cy, sw: sr.width * perPx, x: fit.x, y: fit.y, S: fit.S, vis: smooth((sr.height - 40) / 40) }
  }
  const measure = () => {
    nativeY = window.scrollY
    // altura da cena (100lvh): no celular, `innerHeight` muda a cada vez que a barra do navegador
    // aparece/some durante a rolagem, e isso bagunçava as transições de capítulo
    viewH = Math.max(1, canvas.clientHeight)
    chapters = Array.from(document.querySelectorAll<HTMLElement>('[data-scene]'))
      .map((el) => ({ pose: el.dataset.scene ?? 'drift', top: docOffset(el).top, height: el.offsetHeight, span: el.offsetHeight }))
      .filter((c) => c.height > 0 && POSES[c.pose])
      .sort((a, b) => a.top - b.top)
    // cada capítulo vale até o próximo começar (seções pérola no meio não interrompem a cena)
    const end = document.documentElement.scrollHeight
    chapters.forEach((c, i) => (c.span = Math.max(c.height, (chapters[i + 1]?.top ?? end) - c.top)))
    covers = Array.from(document.querySelectorAll<HTMLElement>('[data-scene-cover]')).map((el) => {
      const top = docOffset(el).top
      return { top, bottom: top + el.offsetHeight }
    })
    docHeight = end
    heroRect = rectOf(document.querySelector<HTMLElement>('[data-scene-anchor="hero"]'))
    heartRect = rectOf(document.querySelector<HTMLElement>('[data-scene-anchor="heart"]'))
    footerRect = rectOf(document.querySelector<HTMLElement>('[data-scene-anchor="footer"]'))
    smile = measureSmile()
    journey = measureJourney()
    labelCache.length = 0
    dirty = 3
    lastActive = performance.now()
  }
  let measureQueued = 0
  const queueMeasure = () => {
    if (measureQueued) return
    measureQueued = requestAnimationFrame(() => {
      measureQueued = 0
      measure()
    })
  }

  const resize = () => {
    width = Math.max(1, canvas.clientWidth)
    height = Math.max(1, canvas.clientHeight)
    // resolução: limite do aparelho, teto de pixels da tela e o fator do regulador de desempenho
    const nextDpr = Math.max(0.6, Math.min(baseDpr, Math.sqrt(maxPixels / (width * height))) * dprScale)
    if (Math.abs(nextDpr - dpr) > 0.01) {
      dpr = nextDpr
      renderer.setPixelRatio(dpr)
    }
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    halfH = camera.position.z * Math.tan((camera.fov * Math.PI) / 360)
    halfW = halfH * camera.aspect
    backdropUniforms.uRes.value.set(width, height)
    renderer.getDrawingBufferSize(drawRes.value)
    pointUniforms.uView.value.set(halfW, halfH)
    pointUniforms.uAspect.value = camera.aspect
    pointUniforms.uPR.value = dpr
    lastActive = performance.now()
    // redimensionar apaga o quadro: redesenha já, para não piscar até o próximo ciclo
    if (compiled && !failed && !lost) renderer.render(scene, camera)
    queueMeasure()
  }

  // Ponteiro: mouse no computador, dedo no celular
  const pointer = { x: 0.5, y: 0.5, ndcX: 0, ndcY: 0, force: 0, target: 0, light: 0, lastX: 0, lastY: 0, lastT: 0, speed: 0 }
  const tilt = { x: 0, y: 0, tx: 0, ty: 0, baseBeta: null as number | null }
  const setPointer = (clientX: number, clientY: number, t: number) => {
    const dtMs = Math.max(8, t - pointer.lastT)
    const v = Math.hypot(clientX - pointer.lastX, clientY - pointer.lastY) / dtMs
    pointer.speed = Math.max(pointer.speed * 0.6, Math.min(3, v))
    pointer.lastX = clientX
    pointer.lastY = clientY
    pointer.lastT = t
    pointer.x = clientX / width
    pointer.y = clientY / height
    dirty = 2
    lastActive = performance.now()
  }
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    setPointer(e.clientX, e.clientY, e.timeStamp)
    pointer.target = 0.55
    pointer.light = 1
    if (!touch) {
      tilt.tx = pointer.x * 2 - 1
      tilt.ty = pointer.y * 2 - 1
    }
  }
  const onTouch = (e: TouchEvent) => {
    const t = e.touches[0]
    if (!t) return
    setPointer(t.clientX, t.clientY, e.timeStamp)
    pointer.target = 0.75
    pointer.light = 0.8
  }
  const onTouchEnd = () => {
    pointer.target = 0
    pointer.light = 0
  }
  const onLeave = () => {
    pointer.target = 0
    pointer.light = 0
  }
  const onOrientation = (e: DeviceOrientationEvent) => {
    if (e.gamma == null || e.beta == null) return
    if (tilt.baseBeta == null) tilt.baseBeta = e.beta
    // a referência acompanha devagar o jeito que a pessoa segura o celular
    tilt.baseBeta += (e.beta - tilt.baseBeta) * 0.02
    tilt.tx = Math.max(-1, Math.min(1, e.gamma / 28))
    tilt.ty = Math.max(-1, Math.min(1, (e.beta - tilt.baseBeta) / 22))
  }
  let orientationOn = false
  const listenOrientation = () => {
    if (orientationOn || reduced) return
    orientationOn = true
    window.addEventListener('deviceorientation', onOrientation, { passive: true })
  }
  const onNativeScroll = () => {
    nativeY = window.scrollY
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true })
  document.documentElement.addEventListener('pointerleave', onLeave)
  window.addEventListener('touchstart', onTouch, { passive: true })
  window.addEventListener('touchmove', onTouch, { passive: true })
  window.addEventListener('touchend', onTouchEnd, { passive: true })
  window.addEventListener('touchcancel', onTouchEnd, { passive: true })
  window.addEventListener('scroll', onNativeScroll, { passive: true })
  // Android entrega a inclinação sem pedir; no iPhone só depois de um toque (enableTilt)
  const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined
  if (touch && DOE && typeof DOE.requestPermission !== 'function') listenOrientation()

  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  const bodyRo = new ResizeObserver(queueMeasure)
  bodyRo.observe(document.body)
  ScrollTrigger.addEventListener('refresh', queueMeasure)
  // no celular o `resize` da janela dispara a cada vez que a barra do navegador aparece/some durante a
  // rolagem: só a mudança de largura (girar a tela) interessa — o tamanho da cena é visto pelo `ro`
  let lastInnerW = window.innerWidth
  const onWindowResize = () => {
    if (touch && window.innerWidth === lastInnerW) return
    lastInnerW = window.innerWidth
    queueMeasure()
  }
  window.addEventListener('resize', onWindowResize, { passive: true })

  // ---------------------------------------------------------------------------
  // Estado e quadro
  // ---------------------------------------------------------------------------
  const A = blankPose()
  const B = blankPose()
  let mixT = 0
  let time = 0
  let dirty = 3
  let lastY = -1
  // sem rolagem/mouse/gesto há um tempo → a animação ambiente desenha em quadros alternados
  let lastActive = 0
  let parity = 0
  const shapeK = touch ? 1 : 0.92
  const archPlace: ArchPlace = { at: [0.5, 0.5], w: 1, x: 0, y: 0, S: 1, vis: 0 }
  const ctx: PoseCtx = { p: 0, q: 0, wide: true, arch: archPlace, journey: journeyPlace, heart: heartPlace }

  // dente
  const idleSpin = reduced ? 0 : 0.3
  let yaw = -0.5
  let yawVel = idleSpin
  let dragging = false
  let dragPitch = 0
  let lastDragVel = 0
  let bounce = 0
  let bounceVel = 0
  let kick = 0
  let shine = -4
  let shineT = 1
  let nextShine = 4
  let appearT = reduced ? 1 : -1
  // apresentação de abertura: a mesma cena faz o "filme" de entrada e depois devolve o dente ao topo
  const INTRO_DUR = 3.4
  const REVEAL_DUR = 1.35
  const introS = { on: false, start: 0, revealAt: 0, amt: 0, k: 0, k0: 0, shone: false }
  const introBlend = blankPose()
  introBlend.at = [0.5, 0.5]
  const introPose = blankPose()
  // vetores próprios: misturar poses nunca pode escrever nas constantes AT (compartilhadas)
  const introAtA: UV = [0.5, 0.5]
  const introAtB: UV = [0.5, 0.5]
  const pos = { x: 0, y: 0, s: 1 }
  const ta = { x: 0, y: 0, h: 1 }
  const tb = { x: 0, y: 0, h: 1 }
  const toothUv = new Vector3()

  const worldX = (u: number) => (u * 2 - 1) * halfW
  const worldY = (v: number) => (1 - v * 2) * halfH

  const resolveAnchor = (pose: Pose, y: number, out: { x: number; y: number; h: number }) => {
    const rect = pose.anchor === 0 ? heroRect : pose.anchor === 1 ? footerRect : null
    if (rect) {
      const perPx = (2 * halfH) / height
      const cx = rect.left + rect.width / 2
      // acompanha o conteúdo exatamente (o dente nunca "escorrega" para fora do lugar); no topo, a
      // peça sobe um pouco para o ápice do implante não encostar no aviso "Arraste para girar"
      const hero = pose.anchor === 0
      const cy = rect.top - y + rect.height * (hero ? 0.47 : 0.5)
      out.x = (cx / width) * 2 * halfW - halfW
      out.y = halfH - cy * perPx
      out.h = Math.min(rect.height, rect.width * 1.25) * perPx * (hero ? 0.75 : 0.78) * pose.toothScale
      return
    }
    if (pose.anchor === 4) {
      // dente no centro da órbita, um pouco maior que o raio vertical dela
      out.x = jFrame.x
      out.y = jFrame.y
      out.h = Math.max(0.4, jFrame.R * 1.25) * pose.toothScale
      return
    }
    if (pose.anchor === 3) {
      // poeira em órbita em volta da arcada (centro e largura do espaço reservado)
      out.x = worldX(archPlace.at[0])
      out.y = worldY(archPlace.at[1])
      out.h = Math.max(0.5, archPlace.w * 0.95)
      return
    }
    out.x = worldX(pose.at[0])
    out.y = worldY(pose.at[1])
    out.h = halfH * (touch ? 0.62 : 0.95) * pose.toothScale
  }

  // Arcada: fica DENTRO do espaço reservado da seção (`.story-arch`), com um tamanho único que não
  // muda durante a rolagem (ver arch-fit.ts). Com a seção fixa na tela a posição também não muda;
  // antes e depois, a arcada acompanha o bloco subindo/descendo com a página.
  const placeArch = (y: number) => {
    const sm = smile
    if (!sm) {
      // sem a seção na página nenhum capítulo usa a arcada: fica escondida (nunca "perdida" na tela)
      archPlace.vis = 0
      return
    }
    // topo do bloco da seção na tela: 0 enquanto fixo; antes/depois ele se move com a página
    const blockTop = y < sm.start ? sm.start - y : y > sm.start + sm.len ? sm.start + sm.len - y : 0
    const perPx = (2 * halfH) / height
    archPlace.at[0] = sm.cx / width
    archPlace.at[1] = (sm.cy + blockTop) / height
    archPlace.w = sm.sw
    archPlace.x = sm.x
    archPlace.y = sm.y - blockTop * perPx
    archPlace.S = sm.S
    archPlace.vis = sm.vis
  }

  const placeJourney = (y: number) => {
    const jm = journey
    if (!jm || jm.w < 8 || jm.h < 8) {
      journeyPlace.vis = 0
      return
    }
    const blockTop = y < jm.start ? jm.start - y : y > jm.start + jm.len ? jm.start + jm.len - y : 0
    const perPx = (2 * halfH) / height
    const cx = jm.left + jm.w / 2
    const cy = blockTop + jm.rel + jm.h / 2
    // a órbita (1,5 × de largura, com as estações) cabe no espaço, com folga para os nomes
    const Rpx = Math.max(20, Math.min(jm.w / 2 / (touch || jm.w < 560 ? 1.98 : 1.78), jm.h / 2 / 1.28))
    jFrame.Rpx = Rpx
    jFrame.R = Rpx * perPx
    jFrame.x = (cx / width) * 2 * halfW - halfW
    jFrame.y = halfH - (cy - Rpx * 0.06) * perPx
    jFrame.z0 = 0
    jFrame.slotLeft = jm.left
    jFrame.slotTop = blockTop + jm.rel
    journeyPlace.at[0] = cx / width
    journeyPlace.at[1] = cy / height
    // anel 0 de partículas tem raio 0,62 · S: a poeira fica exatamente sobre o caminho das estações
    journeyPlace.scale = jFrame.R / 0.62 / (Math.min(halfW, halfH) * shapeK)
    journeyPlace.vis = 1
  }

  // o coração ocupa a altura do espaço reservado no rodapé e sobe junto com o conteúdo
  const placeHeart = (y: number) => {
    const r = heartRect
    if (!r || r.width < 8 || r.height < 8) {
      heartPlace.vis = 0
      return
    }
    const perPx = (2 * halfH) / height
    heartPlace.at[0] = (r.left + r.width / 2) / width
    heartPlace.at[1] = (r.top - y + r.height / 2) / height
    // o coração normalizado vai de −0,9 a 0,9 na vertical
    heartPlace.scale = ((r.height / 2) * perPx) / 0.9 / (Math.min(halfW, halfH) * shapeK)
    heartPlace.vis = 1
  }

  const fillPose = (o: Pose, chapter: Chapter, y: number) => {
    resetPose(o)
    ctx.p = Math.min(1, Math.max(0, (y - chapter.top) / Math.max(1, chapter.height - viewH)))
    // "Reabilitação": a arcada segue exatamente o trecho em que a seção fica fixa na tela — o
    // mesmo que conduz o sorriso 2D — e não a altura da tela (que muda com a barra do navegador)
    if (chapter.pose === 'journey' && journey && journey.len > 0 && Math.abs(chapter.top - journey.start) < 2) {
      ctx.p = Math.min(1, Math.max(0, (y - journey.start) / journey.len))
    }
    if (chapter.pose === 'arch' && smile && smile.len > 0 && Math.abs(chapter.top - smile.start) < 2) {
      ctx.p = Math.min(1, Math.max(0, (y - smile.start) / smile.len))
    }
    ctx.q = Math.max(0, (y - chapter.top) / Math.max(1, viewH))
    ctx.wide = width / height > 1.05
    POSES[chapter.pose](o, ctx)
  }

  const computeBlend = (y: number) => {
    if (!chapters.length) {
      ctx.p = 0
      ctx.q = 0
      ctx.wide = true
      resetPose(A)
      POSES.drift(A, ctx)
      resetPose(B)
      POSES.drift(B, ctx)
      mixT = 0
      return
    }
    const focus = y + viewH * 0.5
    let k = 0
    for (let i = 1; i < chapters.length; i++) if (chapters[i].top <= focus) k = i
    let i0 = k, i1 = k, t = 0
    const half = (a: Chapter, b: Chapter) => Math.max(40, Math.min(viewH * 0.5, a.span * 0.5, b.span * 0.5))
    const maxFocus = docHeight - viewH * 0.5
    /** janela da troca entre dois capítulos (a mesma dos dois lados da borda) */
    const windowFor = (a: Chapter, b: Chapter) => {
      const h = half(a, b)
      let start = b.top - h
      // o último capítulo precisa terminar antes do fim da página (o dente remonta por inteiro;
      // no celular a página acaba antes da janela simétrica)
      const end = Math.max(start + 40, Math.min(b.top + h, maxFocus))
      // rodapé: o dente só se remonta no trecho final da rolagem — no celular as partículas
      // atravessavam os contatos e o endereço enquanto a pessoa lia
      if (b.pose === 'assemble') start = Math.max(start, end - viewH * 0.6)
      return { start, end }
    }
    const next = chapters[k + 1]
    if (next) {
      const w = windowFor(chapters[k], next)
      if (focus > w.start) {
        i1 = k + 1
        t = (focus - w.start) / (w.end - w.start)
      }
    }
    if (i1 === k && k > 0) {
      const w = windowFor(chapters[k - 1], chapters[k])
      if (focus < w.end) {
        i0 = k - 1
        t = (focus - w.start) / (w.end - w.start)
      }
    }
    fillPose(A, chapters[i0], y)
    fillPose(B, chapters[i1], y)
    mixT = smooth(t)
  }

  const isCovered = (y: number) => {
    const bottom = y + viewH
    for (const c of covers) if (c.top <= y + 1 && c.bottom >= bottom - 1) return true
    return false
  }

  const startShine = () => {
    shineT = 0
  }

  // Regulador de desempenho: se o aparelho não sustenta ~40 qps por vários segundos, alivia um pouco
  // (resolução e quantidade de partículas) — no máximo 2 degraus, e a cena NUNCA é desligada por
  // lentidão (antes, o 3º degrau apagava o 3D de vez e a página dava um salto). Nada de recompilar
  // shader no meio da rolagem: o dente mantém o brilho completo em qualquer degrau.
  const LEVELS = [
    { scale: 1, parts: 1 },
    { scale: 0.85, parts: 0.8 },
    { scale: 0.72, parts: 0.62 },
  ]
  let ema = 16.7
  let samples = 0
  let slow = 0
  let level = 0
  let govFrom = 0
  let failed = false
  /** a conexão com a placa de vídeo caiu (celular em segundo plano…) e ainda pode voltar */
  let lost = false
  let lostTimer = 0
  const applyLevel = () => {
    dprScale = LEVELS[level].scale
    pointsGeometry.setDrawRange(0, STATIONS + Math.floor(data.count * LEVELS[level].parts))
    resize()
  }
  const downgrade = () => {
    samples = 0
    slow = 0
    ema = 16.7
    if (level >= LEVELS.length - 1) return
    level++
    applyLevel()
  }
  const govern = (deltaMs: number) => {
    const now = performance.now()
    // aquecimento: carregamento da página, fontes e a animação de entrada não contam
    if (!govFrom) govFrom = now + 5000
    if (now < govFrom) return
    // um tranco isolado (coleta de lixo, troca de página) vale no máximo 2 quadros
    ema += (Math.min(deltaMs, 34) - ema) * 0.06
    if (++samples < 90) return
    slow = ema > 24 ? slow + 1 : Math.max(0, slow - 3)
    if (slow > 150) downgrade()
  }

  let readyResolve: () => void = () => undefined
  const ready = new Promise<void>((resolve) => (readyResolve = resolve))
  let compiled = false
  let running = false

  let tickMs = 0
  const tick = (_t: number, deltaMs: number) => {
    if (!compiled || failed || lost) return
    const t0 = debug ? performance.now() : 0
    const dt = Math.min(deltaMs, 50) / 1000
    if (!reduced) time += dt

    const lenisY = options.getScrollY()
    const y = lenisY ?? nativeY
    if (y !== lastY) {
      lastY = y
      dirty = Math.max(dirty, 2)
      lastActive = performance.now()
    }
    placeArch(y)
    placeJourney(y)
    placeHeart(y)
    computeBlend(y)

    // --- ponteiro e inclinação
    pointer.speed *= Math.exp(-dt * 3)
    pointer.force = damp(pointer.force, pointer.target * (0.55 + Math.min(1, pointer.speed) * 0.9), 6, dt)
    pointer.ndcX = damp(pointer.ndcX, pointer.x * 2 - 1, 10, dt)
    pointer.ndcY = damp(pointer.ndcY, 1 - pointer.y * 2, 10, dt)
    if (!reduced) {
      tilt.x = damp(tilt.x, tilt.tx, 4, dt)
      tilt.y = damp(tilt.y, tilt.ty, 4, dt)
    }
    camera.position.x = tilt.x * 0.32
    camera.position.y = -tilt.y * 0.2
    camera.lookAt(0, 0, 0)
    camera.updateMatrixWorld()

    // --- arcada de porcelana ("Reabilitação")
    const archW = lerp(A.archW, B.archW, mixT)
    const showArch = archW > 0.01 && archPlace.vis > 0.01
    arch3d.group.visible = showArch
    if (showArch) updateArch(dt, archW)

    // --- órbita da "Jornada"
    const jW = lerp(A.jW, B.jW, mixT)
    const showJourney = jW > 0.01 && journeyPlace.vis > 0
    if (showJourney) updateJourney(dt, jW)
    else if (journey3d.group.visible) {
      journey3d.group.visible = false
      pointUniforms.uOrbOn.value = 0
      for (const el of journey?.labels ?? []) el.style.opacity = '0'
      for (const c of labelCache) if (c) c.o = '0'
    }
    // o dente no centro da órbita veste o acabamento da estação (e troca quando a órbita passa)
    const lookOn = showJourney ? smooth((jW - 0.1) / 0.8) : 0
    toothUniforms.uLook.value = lookOn
    toothUniforms.uStage.value = jFrame.s

    // --- dente: posição (âncoras do DOM), giro, arrasto, pulo
    resolveAnchor(A, y, ta)
    resolveAnchor(B, y, tb)
    // sem atraso: a posição já é contínua (a rolagem é que conduz a troca de âncoras)
    pos.x = lerp(ta.x, tb.x, mixT)
    pos.y = lerp(ta.y, tb.y, mixT)
    pos.s = lerp(ta.h, tb.h, mixT)

    // --- apresentação de abertura: a cena vira o "filme" e depois devolve o dente ao lugar dele
    if (introS.on) {
      const now = performance.now()
      let k = (now - introS.start) / 1000 / INTRO_DUR
      if (introS.revealAt) {
        const r = (now - introS.revealAt) / 1000 / REVEAL_DUR
        introS.amt = 1 - easeInOutCubic(r)
        // pulou no meio: o filme acelera de onde estava até o fim (sem saltar), enquanto a página entra
        k = Math.max(k, introS.k0 + (1 - introS.k0) * smooth(r * 1.4))
        if (r >= 1) {
          introS.on = false
          introS.amt = 0
        }
      }
      k = Math.min(1, Math.max(0, k))
      introS.k = k
      if (!introS.shone && k > 0.78) {
        introS.shone = true
        startShine()
      }
      const amt = introS.amt
      pos.x = lerp(pos.x, worldX(0.5), amt)
      pos.y = lerp(pos.y, worldY(touch ? 0.37 : 0.38), amt)
      pos.s = lerp(pos.s, halfH * 2 * (touch ? 0.34 : 0.44), amt)
      // capítulo atual (já misturado) → A · filme de abertura → B
      lerpPose(introBlend, A, B, mixT)
      A.at = introAtA
      copyPose(A, introBlend)
      fillIntroPose(introPose, k)
      B.at = introAtB
      copyPose(B, introPose)
      mixT = amt
      // câmera chega mais perto devagar (como num filme) e volta ao normal ao revelar o site
      camera.position.z = 9 + 4.2 * (1 - smooth(k / 0.75)) * amt
      camera.lookAt(0, 0, 0)
      camera.updateMatrixWorld()
      dirty = 2
      lastActive = now
    } else if (camera.position.z !== 9) {
      camera.position.z = 9
      camera.lookAt(0, 0, 0)
      camera.updateMatrixWorld()
    }

    if (!dragging) {
      yawVel = damp(yawVel, idleSpin, 1.4, dt)
      yaw += yawVel * dt
      dragPitch = damp(dragPitch, 0, 3, dt)
    }
    bounceVel += (-bounce * 180 - bounceVel * 14) * dt
    bounce += bounceVel * dt
    kick = damp(kick, 0, 2.6, dt)
    if (!reduced && time > nextShine) {
      startShine()
      nextShine = time + 7
    }
    if (shineT < 1) {
      shineT = Math.min(1, shineT + dt / 1.1)
      shine = -3.2 + 6.4 * easeOutCubic(shineT)
    }

    let intro = 0
    if (appearT < 0) intro = 1
    else if (appearT < 1) {
      appearT = Math.min(1, appearT + dt / 2.3)
      intro = 1 - easeOutCubic(appearT)
      dirty = 2
      lastActive = performance.now()
    }

    // na troca de estação o dente dá uma volta inteira enquanto a faixa dourada passa por ele
    // (volta inteira: em cada estação ele descansa de frente, como antes)
    const stageF = jFrame.s - Math.min(3, Math.floor(jFrame.s))
    const spin = lerp(A.spin, B.spin, mixT) + (reduced ? 0 : lookOn * Math.PI * 2 * stageF)
    const scale = (pos.s / mesh.height) * (1 + bounce)
    const float = reduced ? 0 : Math.sin(time * 1.1) * 0.035 * pos.s
    pivot.position.set(pos.x, pos.y + float, 0)
    pivot.scale.setScalar(scale)
    pivot.rotation.set(
      0.16 - tilt.y * 0.26 + dragPitch + (reduced ? 0 : Math.sin(time * 0.7) * 0.03),
      yaw + tilt.x * 0.5 + spin,
      -tilt.x * 0.07 + (reduced ? 0 : Math.sin(time * 0.5) * 0.02),
      'YXZ',
    )

    const dissolve = Math.max(lerp(A.dissolve, B.dissolve, mixT), intro)
    const threshold = lerp(-0.02, 1.16, dissolve)
    shared.uThreshold.value = threshold
    tooth.visible = dissolve < 0.995

    // --- partículas
    const pu = pointUniforms
    pu.uFromA.value.set(A.w[0], A.w[1], A.w[2], A.w[3])
    pu.uFromB.value = A.w[4]
    pu.uToA.value.set(B.w[0], B.w[1], B.w[2], B.w[3])
    pu.uToB.value = B.w[4]
    pu.uMix.value = mixT
    pu.uShape.value.set(
      worldX(lerp(A.at[0], B.at[0], mixT)),
      worldY(lerp(A.at[1], B.at[1], mixT)),
      lerp(A.scale, B.scale, mixT) * Math.min(halfW, halfH) * shapeK,
    )
    pu.uToothSize.value = pos.s
    pu.uTime.value = time
    pu.uMouse.value.set(pointer.ndcX, pointer.ndcY, pointer.force)
    pu.uKick.value = kick
    pu.uOpacity.value = lerp(A.opacity, B.opacity, mixT) * (appearT < 0 ? 0 : smooth(appearT * 5))
    pu.uSize.value = (touch ? 36 : 33) * lerp(A.size, B.size, mixT)
    pu.uDensity.value = lerp(A.density, B.density, mixT)
    pu.uRingMax.value = lerp(A.rings, B.rings, mixT)
    toothUniforms.uShine.value = shine

    // --- fundo: cor da seção, brilho champanhe no foco, luz rubi e a lanterna do cursor
    const bu = backdropUniforms
    bu.uBase.value.set(lerp(A.base[0], B.base[0], mixT), lerp(A.base[1], B.base[1], mixT), lerp(A.base[2], B.base[2], mixT))
    toothUv.copy(pivot.position).project(camera)
    const tu = toothUv.x * 0.5 + 0.5
    const tv = toothUv.y * 0.5 + 0.5
    const fax = A.focus ? A.focus[0] : tu
    const fay = A.focus ? 1 - A.focus[1] : tv
    const fbx = B.focus ? B.focus[0] : tu
    const fby = B.focus ? 1 - B.focus[1] : tv
    bu.uGlow.value.set(lerp(fax, fbx, mixT), lerp(fay, fby, mixT), 0.42)
    bu.uGlowI.value = lerp(A.glow, B.glow, mixT) * (appearT < 0 ? 0.6 : 1)
    bu.uIceI.value = lerp(A.ice, B.ice, mixT)
    const perPxH = height / (2 * halfH)
    bu.uHalo.value.set(tu, tv, Math.max(0.06, (pos.s * perPxH * 0.62) / height), tooth.visible ? (1 - dissolve) * (appearT < 0 ? 0 : 1) : 0)
    const light = damp(bu.uCursor.value.z, reduced ? 0 : pointer.light, 3, dt)
    bu.uCursor.value.set(pointer.ndcX * 0.5 + 0.5, pointer.ndcY * 0.5 + 0.5, light)
    bu.uTime.value = reduced ? 0 : time % 100

    // --- desenha (só se algo aparece: seções pérola que cobrem a tela inteira, ou o menu
    // aberto no celular, escondem a cena)
    if (!introS.on && (isCovered(y) || document.documentElement.classList.contains('scroll-locked'))) return
    if (reduced && dirty <= 0 && !dragging && Math.abs(yawVel) < 0.001) return
    // parado (sem rolar, mexer o mouse ou tocar) a animação ambiente roda a 30 qps
    if (!reduced && !dragging && performance.now() - lastActive > 1200 && (parity++ & 1)) return
    dirty--
    renderer.render(scene, camera)
    if (options.governor && running && document.visibilityState === 'visible') govern(deltaMs)
    if (debug) tickMs += (performance.now() - t0 - tickMs) * 0.05
  }

  const start = () => {
    if (running || failed) return
    running = true
    gsap.ticker.add(tick)
  }
  const stop = () => {
    if (!running) return
    running = false
    gsap.ticker.remove(tick)
  }
  const onVisibility = () => (document.visibilityState === 'visible' ? start() : stop())
  document.addEventListener('visibilitychange', onVisibility)

  // Conexão com a placa de vídeo perdida (comum no celular ao voltar de outro app): em vez de
  // desligar o 3D de vez, espera ela voltar, refaz o reflexo do cristal e continua de onde estava.
  // Só se não voltar em alguns segundos é que a página usa a versão sem 3D.
  const onLost = (e: Event) => {
    e.preventDefault()
    lost = true
    window.clearTimeout(lostTimer)
    lostTimer = window.setTimeout(() => lost && fail(), 6000)
  }
  const onRestored = () => {
    if (failed) return
    // gerador novo (o antigo já foi descartado depois da 1ª montagem do reflexo)
    const gen = new PMREMGenerator(renderer)
    try {
      const next = gen.fromScene(envScene, 0.035)
      scene.environment = next.texture
      envTarget.dispose()
      envTarget = next
      lost = false
      window.clearTimeout(lostTimer)
      dirty = 3
      lastActive = performance.now()
    } catch (error) {
      console.info('[cena 3D] não foi possível restaurar a cena:', error)
      fail()
    } finally {
      gen.dispose()
    }
  }
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)

  function fail() {
    if (failed) return
    failed = true
    stop()
    options.onFail()
  }

  resize()
  measure()
  // compila os shaders sem travar a página (quando o navegador permite) e desenha o 1º quadro
  computeBlend(window.scrollY)
  renderer
    .compileAsync(scene, camera)
    .catch(() => undefined)
    .then(() => {
      if (failed) return
      compiled = true
      start()
      tick(0, 16)
      readyResolve()
    })

  if (debug) {
    ;(window as unknown as { sorrirScene?: unknown }).sorrirScene = {
      info: () => ({ ...renderer.info.render, dpr, level, particles: data.count, tickMs: Math.round(tickMs * 100) / 100 }),
    }
  }

  return {
    ready,
    appear: () => {
      // durante a apresentação quem monta o dente é ela
      if (introS.on || introS.start) return
      if (appearT < 0) appearT = 0
    },
    intro: (mode) => {
      const now = performance.now()
      if (mode === 'show' && !introS.on && !introS.start) {
        introS.on = true
        introS.start = now
        introS.amt = 1
        appearT = 1
        lastActive = now
      } else if (mode === 'reveal' && introS.on && !introS.revealAt) {
        introS.revealAt = now
        introS.k0 = introS.k
      }
    },
    refresh: queueMeasure,
    enableTilt: () => {
      if (!touch || orientationOn) return
      const request = DOE?.requestPermission
      if (typeof request === 'function') {
        request
          .call(DOE)
          .then((state) => state === 'granted' && listenOrientation())
          .catch(() => undefined)
      } else listenOrientation()
    },
    dragStart: () => {
      dragging = true
      lastDragVel = 0
    },
    dragMove: (dx, dy, dtMs) => {
      lastActive = performance.now()
      const delta = dx * 0.0095
      yaw += delta
      dragPitch = Math.max(-0.55, Math.min(0.55, dragPitch + dy * 0.004))
      const v = delta / Math.max(dtMs / 1000, 1 / 120)
      lastDragVel = lastDragVel * 0.6 + v * 0.4
      dirty = 2
    },
    dragEnd: () => {
      dragging = false
      yawVel = Math.max(-14, Math.min(14, lastDragVel))
    },
    pulse: () => {
      lastActive = performance.now()
      startShine()
      bounceVel += 1.6
      kick = 1
      nextShine = time + 7
      dirty = 30
    },
    destroy: () => {
      stop()
      failed = true
      cancelAnimationFrame(measureQueued)
      ro.disconnect()
      bodyRo.disconnect()
      ScrollTrigger.removeEventListener('refresh', queueMeasure)
      window.removeEventListener('resize', onWindowResize)
      window.removeEventListener('pointermove', onPointerMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('touchstart', onTouch)
      window.removeEventListener('touchmove', onTouch)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      window.removeEventListener('scroll', onNativeScroll)
      window.removeEventListener('deviceorientation', onOrientation)
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      window.clearTimeout(lostTimer)
      slotRo.disconnect()
      if (observedSlot) unbindArch(observedSlot as HTMLElement)
      arch3d.dispose()
      if (observedJourney) unbindJourney(observedJourney)
      toothGeometry.dispose()
      pointsGeometry.dispose()
      crystal.dispose()
      ;(points.material as ShaderMaterial).dispose()
      backdrop.geometry.dispose()
      ;(backdrop.material as ShaderMaterial).dispose()
      envTarget.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
