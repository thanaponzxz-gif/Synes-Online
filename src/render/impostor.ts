// Wide camera plan step 3 (docs/team/2026-12-05-wide-camera-plan.md): far trees as flat cards ("impostors").
// No new file: at load the forest's own tree models (forest_v1, the meshes and materials the forest draws) are drawn once into an
// atlas from 8 directions around each kind, at a low elevation, lit like the scene (hemisphere + the sun from the camera's right as
// in the game). Far trees then draw as camera-facing cards that pick the atlas frame nearest to the direction they are seen from:
// all of them in ONE instanced draw call (+1 call), no shadow. Between FAR_FADE[0] and FAR_FADE[1] m from the eye the model and the
// card swap through the same screen-door dither pattern (one leaves the pixels the other takes), so there is no pop.
// Distances are measured from the eye to each tree's base, the same in the culler (instanceCull.ts), the model's fade and the card.
// The card's kind (atlas row) rides in an unused corner of its instance matrix (element 3: only read here; the culler's spheres and
// the base point never use it, the card quad's bounding sphere is centred on x = 0), so the culler can compact cards like any mesh.
// Render only: the sim never sees any of this. Team B numbers (frame size, elevation, fade band) for team A's review.
import {
  Color, DoubleSide, HemisphereLight, DirectionalLight, InstancedMesh, LinearMipmapLinearFilter, LinearFilter, Matrix4, MeshBasicMaterial,
  OrthographicCamera, PlaneGeometry, Quaternion, Scene, SRGBColorSpace, Vector3, Vector4, WebGLRenderTarget, type Material, type WebGLRenderer, type Group,
} from 'three';
import type { ForestSet } from './forest.ts';

/** the tree kinds that get cards (forest.ts FILES keys) */
export const CARD_KINDS = ['tree_a', 'tree_b', 'tree_c', 'tree_s', 'birch', 'pine', 'pine_w'] as const;
/** model -> card swap band (m from the eye to the tree's base) */
export const FAR_FADE: readonly [number, number] = [26, 32];
/** atlas frame size (px) per tier: Low 64 (atlas 512x448, ~1.2 MB with mips), Medium/High 128 (~4.9 MB) */
export const CARD_PX = { low: 64, medium: 128, high: 128 } as const;
const ANGLES = 8, ELEV = (26 * Math.PI) / 180;
/** baked at half light so the 8-bit atlas keeps the sunlit tops (the card doubles it back) */
const BAKE_GAIN = 0.5;

export interface CardAtlas {
  target: WebGLRenderTarget;
  /** per kind row: card side length at scale 1 (m) and the height of the frame's centre above the base (m) */
  size: Map<string, { side: number; mid: number; row: number }>;
  dispose(): void;
}

/** sun offset as in the game (look.ts LOOK.sun: from the right, above, a little toward the camera), the camera looking along -z */
export interface BakeLight { hemiSky: Color; hemiGround: Color; hemiI: number; sun: Color; sunI: number; sunDir: Vector3 }

/** Draw every card kind from 8 directions into one atlas. `mats(k, i)` = the material the forest uses for part i of kind k (with its
 *  shader touches); the forest's far fade must be off while baking (FarFade.bake). */
export function bakeCards(renderer: WebGLRenderer, set: ForestSet, mats: (k: string, i: number) => Material | undefined, light: BakeLight, px: number): CardAtlas {
  const kinds = CARD_KINDS.filter((k) => set.parts.has(k) && set.parts.get(k)!.every((_, i) => !!mats(k, i))); // (kinds this stage draws)
  const W = px * ANGLES, H = px * kinds.length;
  const target = new WebGLRenderTarget(W, H, { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, depthBuffer: true });
  target.texture.colorSpace = SRGBColorSpace;
  const scene = new Scene(), hemi = new HemisphereLight(light.hemiSky, light.hemiGround, light.hemiI * BAKE_GAIN), sun = new DirectionalLight(light.sun, light.sunI * BAKE_GAIN);
  scene.add(hemi, sun, sun.target);
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const prevRT = renderer.getRenderTarget(), prevClear = renderer.getClearColor(new Color()), prevAlpha = renderer.getClearAlpha(), prevAuto = renderer.autoClear;
  const prevShadow = renderer.shadowMap.enabled, prevVp = renderer.getViewport(new Vector4()), prevSc = renderer.getScissor(new Vector4()), prevScT = renderer.getScissorTest();
  renderer.setRenderTarget(target); renderer.shadowMap.enabled = false;
  renderer.setClearColor(0x335a2a, 0); renderer.autoClear = false; renderer.clear(true, true, true); // a leaf green under the cut-out edges (mips fade to green, not black)
  const size = new Map<string, { side: number; mid: number; row: number }>(), I = new Matrix4(), white = new Color(1, 1, 1);
  kinds.forEach((k, row) => {
    const dm = set.dims.get(k)!, parts = set.parts.get(k)!;
    const meshes = parts.map((p, i) => { const im = new InstancedMesh(p.geometry, mats(k, i)!, 1); im.setMatrixAt(0, I.copy(p.matrix)); im.setColorAt(0, white); im.frustumCulled = false; return im; });
    scene.add(...meshes);
    // the tree seen from the elevation ELEV in an orthographic frame centred on its mid-height point
    const mid = dm.h / 2, side = Math.max(2 * dm.r, dm.h * Math.cos(ELEV) + 2 * dm.r * Math.sin(ELEV)) * 1.08;
    size.set(k, { side, mid, row });
    Object.assign(cam, { left: -side / 2, right: side / 2, top: side / 2, bottom: -side / 2 }); cam.updateProjectionMatrix();
    for (let a = 0; a < ANGLES; a++) {
      const ang = (a / ANGLES) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
      cam.position.set(s * Math.cos(ELEV) * 60, mid + Math.sin(ELEV) * 60, c * Math.cos(ELEV) * 60); cam.lookAt(0, mid, 0);
      // the sun keeps its place relative to the viewer (the game camera looks along -z: turn the offset by the frame's angle)
      const d = light.sunDir; sun.position.set(d.x * c + d.z * s, d.y, -d.x * s + d.z * c).multiplyScalar(30); sun.target.position.set(0, mid, 0);
      sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
      target.viewport.set(a * px, (kinds.length - 1 - row) * px, px, px); target.scissor.copy(target.viewport); target.scissorTest = true;
      renderer.setRenderTarget(target); renderer.render(scene, cam);
    }
    scene.remove(...meshes); for (const m of meshes) m.dispose();
  });
  target.scissorTest = false; target.viewport.set(0, 0, W, H); target.scissor.set(0, 0, W, H);
  renderer.setRenderTarget(prevRT); renderer.setClearColor(prevClear, prevAlpha); renderer.autoClear = prevAuto; renderer.shadowMap.enabled = prevShadow;
  renderer.setViewport(prevVp); renderer.setScissor(prevSc); renderer.setScissorTest(prevScT);
  return { target, size, dispose() { target.dispose(); } };
}

/** The far-fade dither on the forest's own tree materials: past FAR_FADE[0] the model leaves the pixels the card takes. One shared
 *  uniform; `bake()` turns it off while the atlas is drawn. */
export class FarFade {
  readonly u = { value: new Vector3(FAR_FADE[0], FAR_FADE[1], 0) };
  private done = new Set<Material>();
  patch(m: Material) {
    if (this.done.has(m)) return; this.done.add(m);
    const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m), u = this.u;
    m.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      sh.uniforms.uFarFade = u;
      sh.vertexShader = 'varying float vFarD;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vFarD = length( ( modelViewMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz );
      #else
        vFarD = length( ( modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz );
      #endif`);
      sh.fragmentShader = 'uniform vec3 uFarFade; varying float vFarD;\n' + sh.fragmentShader.replace('void main() {', `void main() {
      { float ffT = clamp( ( vFarD - uFarFade.x ) / ( uFarFade.y - uFarFade.x ), 0.0, 1.0 );
        if ( ffT > 0.0 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) < ffT ) discard; }`);
    };
    m.customProgramCacheKey = () => prevKey() + 'farfade';
    m.needsUpdate = true;
  }
  /** run `f` with the fade off (the bake camera stands far away) */
  bake<T>(f: () => T): T { const x = this.u.value.x, y = this.u.value.y; this.u.value.set(1e6, 1e6 + 6, 0); try { return f(); } finally { this.u.value.set(x, y, 0); } }
}

/** One instanced mesh of cards for every tree of the card kinds in `group` (the forest's instanced meshes, named `forest_<kind>`,
 *  still holding all their instances: call before the culler compacts them). Each card copies its tree's place, turn, scale and
 *  the colour of its foliage part. */
export function buildCards(atlas: CardAtlas, set: ForestSet, group: Group, prefix = 'forest_'): InstancedMesh | null {
  const items: { m: Matrix4; c: Color; k: string }[] = [];
  const inv = new Matrix4(), M = new Matrix4(), P = new Vector3(), Q = new Quaternion(), S = new Vector3(), C = new Color();
  for (const [k, cell] of atlas.size) {
    const parts = set.parts.get(k)!, ims = group.children.filter((o) => o.name === prefix + k) as InstancedMesh[];
    if (!ims.length) continue;
    const pi = Math.max(0, parts.findIndex((p) => p.look === 'leaf' || p.look === 'pine')), im = ims[Math.min(pi, ims.length - 1)];
    inv.copy(parts[Math.min(pi, parts.length - 1)].matrix).invert();
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, M); M.multiply(inv).decompose(P, Q, S); // the tree's own placement (item matrix)
      const yaw = 2 * Math.atan2(Q.y, Q.w);
      const m = new Matrix4().makeRotationY(yaw).scale(S).setPosition(P.x, P.y, P.z);
      m.elements[3] = cell.row; // the atlas row (read by the card shader only)
      if (im.instanceColor) im.getColorAt(i, C); else C.setRGB(1, 1, 1);
      items.push({ m, c: C.clone(), k });
    }
  }
  if (!items.length) return null;
  const rows = [...atlas.size.values()].length, sides = new Array(8).fill(0), mids = new Array(8).fill(0);
  for (const cell of atlas.size.values()) { sides[cell.row] = cell.side; mids[cell.row] = cell.mid; }
  const geo = new PlaneGeometry(1, 1); // centred quad; the shader turns it to face the eye and sizes it per kind
  geo.boundingSphere = null; geo.computeBoundingSphere(); geo.boundingSphere!.radius = Math.max(...sides) * 0.75; geo.boundingSphere!.center.set(0, Math.max(...mids), 0);
  const mat = new MeshBasicMaterial({ map: atlas.target.texture, alphaTest: 0.35, side: DoubleSide, fog: true }); // (alphaTest 0.35: the mip levels keep the crowns full)
  const uFar = { value: new Vector3(FAR_FADE[0], FAR_FADE[1], 0) };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uCardSide = { value: sides }; sh.uniforms.uCardMid = { value: mids }; sh.uniforms.uCardRows = { value: rows }; sh.uniforms.uFarFade = uFar;
    sh.vertexShader = `uniform float uCardSide[8]; uniform float uCardMid[8]; uniform float uCardRows; uniform vec3 uFarFade; varying float vFarD;\n` + sh.vertexShader
      .replace('#include <uv_vertex>', '') // the atlas frame uv is set below
      .replace('#include <project_vertex>', `
      vec4 mvPosition;
      { vec4 c0 = instanceMatrix[ 0 ]; int row = int( c0.w + 0.5 );
        vec3 sc = vec3( length( c0.xyz ), length( instanceMatrix[ 1 ].xyz ), length( instanceMatrix[ 2 ].xyz ) );
        float yaw = atan( -c0.z, c0.x );
        vec3 base = ( modelMatrix * vec4( instanceMatrix[ 3 ].xyz, 1.0 ) ).xyz;
        float side = uCardSide[ row ] * sc.x, mid = uCardMid[ row ] * sc.y;
        vec3 ctr = base + vec3( 0.0, mid, 0.0 ), toEye = cameraPosition - ctr;
        vFarD = length( ( viewMatrix * vec4( base, 1.0 ) ).xyz );
        float az = atan( toEye.x, toEye.z ) - yaw, step8 = 6.28318530718 / 8.0;
        float f = mod( floor( az / step8 + 0.5 ), 8.0 );
        vec3 fwd = normalize( toEye ), right = normalize( cross( vec3( 0.0, 1.0, 0.0 ), fwd ) ), up = cross( fwd, right );
        vec3 wp = ctr + ( right * position.x + up * position.y ) * side;
        vMapUv = vec2( ( f + uv.x ) / 8.0, ( uCardRows - 1.0 - float( row ) + uv.y ) / uCardRows );
        mvPosition = viewMatrix * vec4( wp, 1.0 );
        gl_Position = projectionMatrix * mvPosition; }`);
    sh.fragmentShader = 'uniform vec3 uFarFade; varying float vFarD;\n' + sh.fragmentShader
      .replace('void main() {', `void main() {
      { float ffT = clamp( ( vFarD - uFarFade.x ) / ( uFarFade.y - uFarFade.x ), 0.0, 1.0 );
        if ( ffT < 1.0 && fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) >= ffT ) discard; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb *= ${(1 / BAKE_GAIN).toFixed(3)};`);
  };
  mat.customProgramCacheKey = () => 'farcard';
  const cards = new InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => { cards.setMatrixAt(i, it.m); cards.setColorAt(i, it.c); });
  cards.name = `${prefix}cards`; cards.castShadow = false; cards.receiveShadow = false;
  cards.computeBoundingSphere();
  return cards;
}
