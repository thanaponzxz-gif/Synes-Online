// DES-045 §7: the VFX atlas of the current tier, loaded once and shared by every batch that draws the DES-045 layers.
// PNG = straight alpha, RGB white everywhere. Uploaded as it is (premultiplyAlpha false); the materials that use it set
// premultipliedAlpha, so three.js multiplies colour by the final alpha ONCE in the shader (texture x vertex colour x opacity) and
// blends ONE / ONE_MINUS_SRC_ALPHA. No mipmaps, linear min / mag, clamp to edge, sRGB colour. A tier change loads the other atlas and
// frees the old one once every user has moved over (`fxAtlas()` is asked every frame).
import { ClampToEdgeWrapping, LinearFilter, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import { FX_ATLAS } from './fxAtlasCells.ts';

let cur: { low: boolean; tex: Texture } | null = null;
const loader = new TextureLoader();

/** the atlas for this tier (Low 512 px, else 1024 px); the first call starts the load (it draws clear until the PNG arrives) */
export function fxAtlas(low: boolean): Texture {
  if (cur && cur.low === low) return cur.tex;
  const old = cur?.tex;
  const f = low ? FX_ATLAS.low.file : FX_ATLAS.med.file;
  const tex = loader.load(`${import.meta.env.BASE_URL}${FX_ATLAS.dir}${f}`);
  tex.name = low ? 'fx-atlas-low' : 'fx-atlas';
  tex.colorSpace = SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = LinearFilter; tex.magFilter = LinearFilter;
  tex.wrapS = tex.wrapT = ClampToEdgeWrapping; tex.premultiplyAlpha = false;
  cur = { low, tex };
  // the batches pick the new texture up on their next frame; free the old one after that frame
  if (old) setTimeout(() => old.dispose(), 0);
  return tex;
}
