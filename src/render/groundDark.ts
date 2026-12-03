// DES-029 par.2 (team A): the dark ground under a skill is a tint inside the scene's own ground + grass materials, by world XZ.
// No plate is lifted above the grass and depth is untouched, so blades never cover it and it never covers a character.
// The effect code writes up to 4 areas per frame (strongest first); overlaps keep the max alpha, capped at 0.68.
import { Color, Vector3, Vector4, type Material } from 'three';

export const GROUND_DARK = { max: 4, cap: 0.68, hex: 0x100d2a, inner: 0.7 } as const;
export interface DarkArea { x: number; z: number; R: number; a: number; /** cone: middle angle + half angle (rad); omit for a full circle */ th?: number; half?: number }

const col = new Color(GROUND_DARK.hex); // Color(hex) is linear already
const U = {
  uGD: { value: Array.from({ length: GROUND_DARK.max }, () => new Vector4(0, 0, 1, 0)) }, // x, z, R, alpha
  uGDC: { value: Array.from({ length: GROUND_DARK.max }, () => new Vector3(1, 0, -2)) }, // cone dir x, dir z, cos(half); -2 = full circle
  uGDCol: { value: new Vector3(col.r, col.g, col.b) },
};
let used = 0;

/** this frame's dark areas (any order; the 4 strongest are kept). Call with [] to clear. */
export function setGroundDark(list: readonly DarkArea[]) {
  const top = list.length > GROUND_DARK.max ? [...list].sort((p, q) => q.a - p.a) : list, n = Math.min(GROUND_DARK.max, top.length);
  for (let i = 0; i < Math.max(n, used); i++) {
    const d = i < n ? top[i] : null, v = U.uGD.value[i], c = U.uGDC.value[i];
    if (!d) { v.w = 0; continue; }
    v.set(d.x, d.z, Math.max(d.R, 1e-3), Math.min(GROUND_DARK.cap, Math.max(0, d.a)));
    if (d.th === undefined || d.half === undefined || d.half >= Math.PI - 1e-3) c.set(1, 0, -2); else c.set(Math.cos(d.th), Math.sin(d.th), Math.cos(d.half));
  }
  used = n;
}
/** true once any material carries the tint: the effect then stops drawing its own dark plate */
export const groundDark = { patched: false };

/** adds the tint to a lit material (ground, instanced grass / flowers); keeps earlier onBeforeCompile hooks */
export function patchGroundDark<T extends Material>(m: T): T {
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec2 vGDP;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 gdW = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          gdW = instanceMatrix * gdW;
        #endif
        vGDP = ( modelMatrix * gdW ).xz; }`);
    sh.fragmentShader = `uniform vec4 uGD[${GROUND_DARK.max}]; uniform vec3 uGDC[${GROUND_DARK.max}]; uniform vec3 uGDCol; varying vec2 vGDP;\n` + sh.fragmentShader.replace('#include <opaque_fragment>', `{
        float gdA = 0.0;
        for ( int i = 0; i < ${GROUND_DARK.max}; i++ ) {
          vec4 d = uGD[ i ];
          if ( d.w <= 0.0 ) continue;
          vec2 q = vGDP - d.xy; float r = length( q );
          float k = 1.0 - smoothstep( ${GROUND_DARK.inner.toFixed(2)} * d.z, d.z, r );
          vec3 c = uGDC[ i ];
          if ( c.z > -1.5 ) k *= smoothstep( c.z - 0.03, c.z + 0.03, dot( q / max( r, 1e-4 ), c.xy ) ) + ( 1.0 - smoothstep( 0.0, 0.25, r ) );
          gdA = max( gdA, d.w * min( k, 1.0 ) );
        }
        outgoingLight = mix( outgoingLight, uGDCol, min( gdA, ${GROUND_DARK.cap.toFixed(2)} ) );
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => prevKey() + '|gdark';
  m.needsUpdate = true; groundDark.patched = true;
  return m;
}
