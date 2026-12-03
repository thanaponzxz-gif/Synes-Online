// Rock shatter VFX: the big rock chunk from KayKit Forest Nature Pack 1.0 (CC0, Kay Lousberg; owner 2026-12-04 "use the downloaded
// free packs"). Packs `Rock_1_A_Color1` (48 tris) into one small GLB with the shape only: POSITION + NORMAL + indices. The pack's
// texture, UVs and material are left out (the game tints each chunk itself), so the GLB loads no image.
//   node tools/exp/rockBurst/pack-kaykit-rock.mjs [<extracted pack dir>]
// The pack zip is C:/SYNES_ASSETS/ASSET_LIBRARY/Environments/KayKit/KayKit_Forest_Nature_Pack_1.0_FREE.zip; extract
// `Assets/gltf/Rock_1_A_Color1.*` into an empty folder first.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';

const SRC = resolve(process.argv[2] ?? 'C:/SYNES_ASSETS/_work/kaykit_rock_eval_2026-12-04/KayKit_Forest_Nature_Pack_1.0_FREE');
const NAME = 'Rock_1_A_Color1';
const OUT = resolve('public/assets/fx/kaykit/fx_rock_chunk_kaykit_v01.glb');
const sha = (b) => createHash('sha256').update(b).digest('hex');
const gltfFile = join(SRC, 'Assets/gltf', NAME + '.gltf'), gltf = JSON.parse(readFileSync(gltfFile, 'utf8'));
const bin = readFileSync(join(SRC, 'Assets/gltf', gltf.buffers[0].uri));
const prim = gltf.meshes[0].primitives[0], keep = [prim.attributes.POSITION, prim.attributes.NORMAL, prim.indices];
// copy only the bufferViews the shape needs, packed one after another (4-byte aligned)
const views = [], parts = []; let off = 0;
const acc = keep.map((ai) => {
  const a = gltf.accessors[ai], v = gltf.bufferViews[a.bufferView];
  const bytes = bin.subarray((v.byteOffset ?? 0), (v.byteOffset ?? 0) + v.byteLength);
  const pad = (4 - (bytes.length % 4)) % 4;
  views.push({ buffer: 0, byteOffset: off, byteLength: bytes.length, ...(v.byteStride ? { byteStride: v.byteStride } : {}), ...(v.target ? { target: v.target } : {}) });
  parts.push(bytes, Buffer.alloc(pad)); off += bytes.length + pad;
  return { ...a, bufferView: views.length - 1 };
});
const body = Buffer.concat(parts);
const json = {
  asset: { version: '2.0', generator: 'Synes pack-kaykit-rock.mjs (shape of KayKit Forest Nature Pack 1.0 Rock_1_A, CC0 Kay Lousberg)' },
  scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'fx_rock_chunk_kaykit', mesh: 0 }],
  meshes: [{ name: 'fx_rock_chunk_kaykit', primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, mode: 4 }] }],
  accessors: acc, bufferViews: views, buffers: [{ byteLength: body.length }],
};
let js = Buffer.from(JSON.stringify(json)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + body.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
const glb = Buffer.concat([head, ch(js.length, 0x4e4f534a), js, ch(body.length, 0x004e4942), body]);
mkdirSync(dirname(OUT), { recursive: true }); writeFileSync(OUT, glb);
console.log(`${OUT} ${glb.length} B sha256 ${sha(glb)} · source ${NAME}.gltf sha256 ${sha(readFileSync(gltfFile))} .bin sha256 ${sha(bin)} · tris ${acc[2].count / 3}`);
