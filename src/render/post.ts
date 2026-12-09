// Proof-week post chain (Medium/High, look.ts): scene -> HDR target (MSAA) -> light bloom -> tone map + sRGB (OutputPass) -> grade.
// The grade works in display space: a little more saturation and contrast, a warm lift and a soft vignette. Low never builds this.
import { HalfFloatType, ShaderMaterial, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { LOOK } from './look.ts';
import { FR_GRADE, FR_VIG, vigGlsl } from './forestRef.ts';

export const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null }, uSat: { value: LOOK.grade.sat }, uCon: { value: LOOK.grade.contrast },
    uWarm: { value: [...LOOK.grade.warm] }, uVig: { value: LOOK.grade.vignette }, uAspect: { value: 16 / 9 },
    // forest-ref-A4 (forestRef.ts): the new vignette: strength 0..1 (0 = off, the default), colour, ellipse (centre x, centre y from the bottom, radius x, radius y)
    uVN: { value: 0 }, uVC: { value: [((FR_VIG.color >> 16) & 255) / 255, ((FR_VIG.color >> 8) & 255) / 255, (FR_VIG.color & 255) / 255] }, uVE: { value: [FR_VIG.center[0], 1 - FR_VIG.center[1], FR_VIG.radius[0], FR_VIG.radius[1]] },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uSat; uniform float uCon; uniform vec3 uWarm; uniform float uVig; uniform float uAspect; uniform float uVN; uniform vec3 uVC; uniform vec4 uVE;
    varying vec2 vUv;
    ${vigGlsl()}
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 col = mix(vec3(l), c.rgb, uSat);
      col = (col - 0.5) * uCon + 0.5;
      col *= uWarm;
      vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0) * 0.9;
      col *= 1.0 - uVig * smoothstep(0.35, 1.0, dot(d, d) * 2.2);
      if (uVN > 0.0) col = mix(col, uVC, frVig(length((vUv - uVE.xy) / uVE.zw)) * uVN); // forest-ref-A4 (off unless ?forestref=4)
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

export class PostChain {
  readonly composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private grade: ShaderPass;
  private base: number = LOOK.bloom.strength;
  constructor(renderer: WebGLRenderer, scene: Scene, camera: Camera, msaa: number, high = false) {
    const size = renderer.getDrawingBufferSize(new Vector2());
    const rt = new WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: HalfFloatType, samples: msaa });
    rt.texture.name = 'look.rt';
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    const b = LOOK.bloom;
    this.base = high ? b.high.strength : b.strength;
    this.bloom = new UnrealBloomPass(new Vector2(size.x, size.y), this.base, high ? b.high.radius : b.radius, b.threshold);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.grade = new ShaderPass(new ShaderMaterial({ ...GRADE_SHADER, uniforms: structuredCloneUniforms() }));
    this.composer.addPass(this.grade);
  }
  /** CSS size + pixel ratio, as the renderer */
  setSize(w: number, h: number, ratio: number) {
    this.composer.setPixelRatio(ratio); this.composer.setSize(w, h);
    (this.grade.material as ShaderMaterial).uniforms.uAspect.value = w / Math.max(1, h);
  }
  /** forest-ref-A3/A4: `field` = 1 in the meadow and 0 in the boss arena (the arena keeps the old grade and the old vignette), `vig` = the
   *  warning gate (0 while a warning ring is on screen). Level < 3 writes the old values back, so the default picture is the one before. */
  setForestRef(level: number, field: number, vig: number) {
    const u = (this.grade.material as ShaderMaterial).uniforms, g = LOOK.grade, f = level >= 3 ? field : 0, mixk = (a: number, b: number) => a + (b - a) * f;
    u.uSat.value = mixk(g.sat, FR_GRADE.sat); u.uCon.value = mixk(g.contrast, FR_GRADE.contrast);
    for (let i = 0; i < 3; i++) u.uWarm.value[i] = mixk(g.warm[i], FR_GRADE.warm[i]);
    u.uVig.value = level >= 4 ? g.vignette * (1 - field) : g.vignette; // the old formula is off in the field at A4, kept in the arena
    u.uVN.value = level >= 4 ? field * vig : 0;
  }
  /** bloom fades with the arena weight (the boss arena has its own glow pass) */
  setBloom(k: number) { this.bloom.strength = this.base * k; }
  render(dt: number) { this.composer.render(dt); }
  dispose() { this.composer.renderTarget1.dispose(); this.composer.renderTarget2.dispose(); this.bloom.dispose(); this.grade.material.dispose(); }
}
function structuredCloneUniforms() {
  const u = GRADE_SHADER.uniforms;
  return { tDiffuse: { value: null }, uSat: { value: u.uSat.value }, uCon: { value: u.uCon.value }, uWarm: { value: [...u.uWarm.value] }, uVig: { value: u.uVig.value }, uAspect: { value: u.uAspect.value }, uVN: { value: u.uVN.value }, uVC: { value: [...u.uVC.value] }, uVE: { value: [...u.uVE.value] } };
}
