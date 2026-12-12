import {
  ADDITIVE_CATEGORIES, ALLOWED_FPS, ALLOWED_LAYERS, ASSET_ID_PATTERN, ATLAS_GROUPS, BLENDS, CATEGORIES, GROUND_ONLY_CATEGORIES,
  MAX_CANVAS_PX, MAX_FRAMES, ROLES, SCHEMA_VERSION, SIM_HZ, SPACES, TIERS, TINT_MODES,
} from './schema.ts';

export interface ManifestError { path: string; code: string; message: string; th: string }
export interface ValidationResult { ok: boolean; errors: ManifestError[] }

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isIsoDate = (v: string): boolean => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
};
const has = (o: Obj, k: string) => Object.prototype.hasOwnProperty.call(o, k);

const ASSET_KEYS = ['assetId', 'category', 'provenance', 'frames', 'fps', 'loop', 'durationTicks', 'space', 'sourceProjection', 'sizes', 'allowedLayers', 'allowedBlends', 'tintMode', 'atlas', 'role', 'reuse'];
const REQUIRED = ['assetId', 'category', 'provenance', 'frames', 'fps', 'loop', 'durationTicks', 'space', 'sizes', 'allowedLayers', 'allowedBlends', 'tintMode', 'atlas', 'role'];

export function validateManifest(input: unknown): ValidationResult {
  const errors: ManifestError[] = [];
  const err = (path: string, code: string, message: string, th: string) => { errors.push({ path, code, message, th }); };

  const checkExtra = (o: Obj, allowed: string[], path: string) => {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) err(`${path}.${k}`, 'UNKNOWN_FIELD', `Unknown field "${k}" (allowed: ${allowed.join(', ')})`, `ฟิลด์ที่ไม่รู้จัก "${k}"`);
  };
  const oneOf = (v: unknown, list: readonly unknown[], path: string, code: string, what: string) => {
    if (!list.includes(v)) { err(path, code, `${what} must be one of ${list.join(', ')}, got ${JSON.stringify(v)}`, `${what} ไม่อยู่ในรายการที่อนุญาต`); return false; }
    return true;
  };

  if (!isObj(input)) { err('$', 'NOT_OBJECT', 'Manifest must be a JSON object', 'manifest ต้องเป็น object'); return { ok: false, errors }; }
  checkExtra(input, ['schemaVersion', 'assets'], '$');
  if (input.schemaVersion !== SCHEMA_VERSION) err('$.schemaVersion', 'BAD_SCHEMA_VERSION', `schemaVersion must be ${SCHEMA_VERSION}, got ${JSON.stringify(input.schemaVersion)}`, 'schemaVersion ไม่ถูกต้อง');
  if (!Array.isArray(input.assets)) { err('$.assets', 'NOT_ARRAY', 'assets must be an array', 'assets ต้องเป็น array'); return { ok: false, errors }; }

  const assets = input.assets as unknown[];
  const ids = new Map<string, number>();
  assets.forEach((a, i) => { if (isObj(a) && typeof a.assetId === 'string' && !ids.has(a.assetId)) ids.set(a.assetId, i); });
  const seen = new Set<string>();

  assets.forEach((a, i) => {
    const p = `$.assets[${i}]`;
    if (!isObj(a)) { err(p, 'NOT_OBJECT', 'Asset entry must be an object', 'รายการ asset ต้องเป็น object'); return; }
    checkExtra(a, ASSET_KEYS, p);
    for (const k of REQUIRED) if (!has(a, k)) err(`${p}.${k}`, 'MISSING_FIELD', `Missing required field "${k}"`, `ขาดฟิลด์ที่จำเป็น "${k}"`);

    if (has(a, 'assetId')) {
      if (typeof a.assetId !== 'string' || !ASSET_ID_PATTERN.test(a.assetId)) err(`${p}.assetId`, 'BAD_ASSET_ID', 'assetId must match vfx_<element>_<skill-or-shared>_<piece>_vNN (lowercase, e.g. vfx_fire_meteor_head_v01)', 'รูปแบบ assetId ไม่ถูกต้อง');
      else if (seen.has(a.assetId)) err(`${p}.assetId`, 'DUPLICATE_ID', `Duplicate assetId "${a.assetId}" (first used at assets[${ids.get(a.assetId)}])`, `assetId ซ้ำ "${a.assetId}"`);
      else seen.add(a.assetId);
    }
    if (has(a, 'category')) oneOf(a.category, CATEGORIES, `${p}.category`, 'BAD_CATEGORY', 'category');

    if (has(a, 'provenance')) {
      const pv = a.provenance;
      if (!isObj(pv)) err(`${p}.provenance`, 'NOT_OBJECT', 'provenance must be an object', 'provenance ต้องเป็น object');
      else {
        checkExtra(pv, ['tool', 'date', 'creator', 'license', 'prompt', 'hash'], `${p}.provenance`);
        for (const k of ['tool', 'date', 'creator', 'license']) {
          if (typeof pv[k] !== 'string' || (pv[k] as string).trim() === '') err(`${p}.provenance.${k}`, 'MISSING_FIELD', `provenance.${k} must be a non-empty string`, `provenance.${k} ต้องเป็นข้อความไม่ว่าง`);
        }
        if (typeof pv.date === 'string' && pv.date.trim() !== '' && !isIsoDate(pv.date)) err(`${p}.provenance.date`, 'BAD_DATE', `provenance.date must be a real ISO date yyyy-mm-dd, got ${JSON.stringify(pv.date)}`, 'provenance.date ต้องเป็นวันที่จริงรูปแบบ yyyy-mm-dd');
        for (const k of ['prompt', 'hash']) if (has(pv, k) && typeof pv[k] !== 'string') err(`${p}.provenance.${k}`, 'BAD_TYPE', `provenance.${k} must be a string`, `provenance.${k} ต้องเป็นข้อความ`);
      }
    }

    let framesOk = false, fpsOk = false;
    if (has(a, 'frames')) {
      if (!isInt(a.frames) || a.frames < 1) err(`${p}.frames`, 'BAD_FRAMES', `frames must be an integer >= 1, got ${JSON.stringify(a.frames)}`, 'frames ต้องเป็นจำนวนเต็ม >= 1');
      else if (a.frames > MAX_FRAMES) err(`${p}.frames`, 'TOO_MANY_FRAMES', `frames must be <= ${MAX_FRAMES}, got ${a.frames}`, `frames เกิน ${MAX_FRAMES}`);
      else framesOk = true;
    }
    if (has(a, 'fps')) {
      if (!isNum(a.fps) || a.fps <= 0) err(`${p}.fps`, 'FPS_NOT_POSITIVE', `fps must be a number > 0, got ${JSON.stringify(a.fps)}`, 'fps ต้องมากกว่า 0');
      else if (!(ALLOWED_FPS as readonly number[]).includes(a.fps)) err(`${p}.fps`, 'FPS_NOT_ALLOWED', `fps must be one of ${ALLOWED_FPS.join(', ')} (fits 30 Hz sim), got ${a.fps}`, 'fps ต้องเป็น 30/15/10/7.5');
      else fpsOk = true;
    }
    if (has(a, 'loop') && typeof a.loop !== 'boolean') err(`${p}.loop`, 'BAD_TYPE', 'loop must be a boolean', 'loop ต้องเป็น true/false');
    if (has(a, 'durationTicks')) {
      if (!isInt(a.durationTicks) || a.durationTicks < 1) err(`${p}.durationTicks`, 'BAD_DURATION', `durationTicks must be an integer >= 1, got ${JSON.stringify(a.durationTicks)}`, 'durationTicks ต้องเป็นจำนวนเต็ม >= 1');
      else if (framesOk && fpsOk && (a.frames as number) > 1) {
        const expect = (a.frames as number) * SIM_HZ / (a.fps as number);
        if (a.durationTicks !== expect) err(`${p}.durationTicks`, 'FRAME_DURATION_MISMATCH', `durationTicks ${a.durationTicks} does not match frames*30/fps = ${expect}`, `durationTicks ไม่ตรงกับ frames/fps (ควรเป็น ${expect})`);
      }
    }

    if (has(a, 'space')) oneOf(a.space, SPACES, `${p}.space`, 'BAD_SPACE', 'space');
    if (a.space === 'screen') err(`${p}.space`, 'SCREEN_NOT_FOR_VFX', 'space "screen" is for UI only; every VFX category must be "ground" or "upright" (VFX_ASSET_SPEC §1/§2)', 'space "screen" ใช้เฉพาะ UI; VFX ต้องเป็น ground หรือ upright');
    if (a.space === 'upright' && typeof a.category === 'string' && GROUND_ONLY_CATEGORIES.includes(a.category)) err(`${p}.space`, 'CATEGORY_NEEDS_GROUND', `category "${a.category}" is a ground effect (VFX_ASSET_SPEC §2): space must be "ground", got "upright"`, `หมวด "${a.category}" เป็นเอฟเฟกต์พื้น ต้องเป็น space "ground"`);
    if (a.space === 'ground') {
      if (a.sourceProjection !== 'flat') err(`${p}.sourceProjection`, 'GROUND_NEEDS_FLAT', 'space "ground" requires sourceProjection "flat" (flat orthographic source, engine projects once; do not bake the ellipse)', 'พื้นต้องมี sourceProjection "flat"');
    } else if (has(a, 'sourceProjection') && a.sourceProjection !== 'flat') err(`${p}.sourceProjection`, 'BAD_PROJECTION', 'sourceProjection must be "flat" when present', 'sourceProjection ต้องเป็น "flat"');

    if (has(a, 'sizes')) {
      const s = a.sizes;
      if (!isObj(s)) err(`${p}.sizes`, 'NOT_OBJECT', 'sizes must be an object with low/medium/high', 'sizes ต้องเป็น object low/medium/high');
      else {
        checkExtra(s, [...TIERS], `${p}.sizes`);
        for (const t of TIERS) {
          const tp = `${p}.sizes.${t}`;
          const ts = s[t];
          if (ts === undefined) { err(tp, 'MISSING_TIER', `Missing size for tier "${t}"`, `ขาดขนาดของ tier "${t}"`); continue; }
          if (!isObj(ts)) { err(tp, 'NOT_OBJECT', 'tier size must be an object', 'ขนาด tier ต้องเป็น object'); continue; }
          checkExtra(ts, ['w', 'h', 'pivotPx', 'trimOffset', 'trimSize'], tp);
          let dimsOk = true;
          for (const d of ['w', 'h']) {
            const v = ts[d];
            if (!isInt(v) || v < 1) { err(`${tp}.${d}`, 'SIZE_NOT_INTEGER', `${d} must be a positive integer (px), got ${JSON.stringify(v)}`, `${d} ต้องเป็นจำนวนเต็มบวก`); dimsOk = false; }
            else if (v > MAX_CANVAS_PX) { err(`${tp}.${d}`, 'SIZE_TOO_LARGE', `${d} must be <= ${MAX_CANVAS_PX}, got ${v}`, `${d} ใหญ่เกิน ${MAX_CANVAS_PX}`); dimsOk = false; }
          }
          const pv = ts.pivotPx;
          if (pv === undefined) err(`${tp}.pivotPx`, 'MISSING_FIELD', 'Missing pivotPx', 'ขาด pivotPx');
          else if (!isObj(pv) || !isInt(pv.x) || !isInt(pv.y)) err(`${tp}.pivotPx`, 'BAD_PIVOT', 'pivotPx must be {x, y} integers (px on the full canvas; the atlas tool rejects fractions too)', 'pivotPx ต้องเป็น {x,y} จำนวนเต็มพิกเซล');
          else {
            checkExtra(pv, ['x', 'y'], `${tp}.pivotPx`);
            if (dimsOk && (pv.x < 0 || pv.x > (ts.w as number) || pv.y < 0 || pv.y > (ts.h as number))) err(`${tp}.pivotPx`, 'PIVOT_OUT_OF_RANGE', `pivotPx (${pv.x}, ${pv.y}) is outside the ${ts.w}x${ts.h} canvas`, 'pivot อยู่นอกขอบ canvas');
          }
          if (has(ts, 'trimOffset')) {
            const to = ts.trimOffset;
            if (!isObj(to) || !isInt(to.x) || !isInt(to.y) || to.x < 0 || to.y < 0) err(`${tp}.trimOffset`, 'BAD_TRIM_OFFSET', 'trimOffset must be {x, y} integers >= 0', 'trimOffset ต้องเป็นจำนวนเต็ม >= 0');
            else {
              checkExtra(to, ['x', 'y'], `${tp}.trimOffset`);
              if (dimsOk && (to.x >= (ts.w as number) || to.y >= (ts.h as number))) err(`${tp}.trimOffset`, 'TRIM_OFFSET_OUT_OF_RANGE', `trimOffset (${to.x}, ${to.y}) must be inside the ${ts.w}x${ts.h} canvas`, 'trimOffset อยู่นอกขอบ canvas');
              else if (dimsOk && has(ts, 'trimSize')) {
                const tz = ts.trimSize;
                if (!isObj(tz) || !isInt(tz.w) || !isInt(tz.h) || tz.w < 1 || tz.h < 1) err(`${tp}.trimSize`, 'BAD_TRIM_SIZE', 'trimSize must be {w, h} positive integers', 'trimSize ต้องเป็น {w,h} จำนวนเต็มบวก');
                else {
                  checkExtra(tz, ['w', 'h'], `${tp}.trimSize`);
                  if (to.x + tz.w > (ts.w as number) || to.y + tz.h > (ts.h as number)) err(`${tp}.trimSize`, 'TRIM_OUT_OF_CANVAS', `trimOffset (${to.x}, ${to.y}) + trimSize ${tz.w}x${tz.h} exceeds the ${ts.w}x${ts.h} canvas`, 'พื้นที่ที่ trim ไว้เกินขอบ canvas');
                }
              }
            }
          } else if (has(ts, 'trimSize')) err(`${tp}.trimSize`, 'TRIM_SIZE_WITHOUT_OFFSET', 'trimSize requires trimOffset', 'trimSize ต้องมี trimOffset คู่กัน');
        }
        // tier order: low <= medium <= high on both axes (spec §2: L / M / H)
        const dim = (t: string, d: string): number | null => { const x = s[t]; return isObj(x) && isInt(x[d]) ? (x[d] as number) : null; };
        for (const d of ['w', 'h']) {
          const l = dim('low', d), m = dim('medium', d), h = dim('high', d);
          if ((l !== null && m !== null && l > m) || (m !== null && h !== null && m > h) || (l !== null && h !== null && l > h)) err(`${p}.sizes`, 'TIER_ORDER', `${d} must satisfy low <= medium <= high, got ${l}/${m}/${h}`, `ขนาด ${d} ต้องเรียง low <= medium <= high`);
        }
      }
    }

    if (has(a, 'allowedLayers')) {
      const l = a.allowedLayers;
      if (!Array.isArray(l) || l.length === 0) err(`${p}.allowedLayers`, 'BAD_LAYERS', 'allowedLayers must be a non-empty array of 1 / 2 / 4', 'allowedLayers ต้องเป็น array ไม่ว่าง');
      else {
        l.forEach((v, j) => {
          if (v === 5 || v === 6) err(`${p}.allowedLayers[${j}]`, 'LAYER_FORBIDDEN', `VFX layer ${v} is rejected: Layers 5-6 belong to the warning ring and HUD echo (ADR-031); only 1 / 2 / 4 allowed`, `VFX ห้ามอยู่ Layer ${v} (อนุญาตเฉพาะ 1/2/4)`);
          else if (!(ALLOWED_LAYERS as readonly unknown[]).includes(v)) err(`${p}.allowedLayers[${j}]`, 'BAD_LAYER', `Layer must be 1, 2 or 4, got ${JSON.stringify(v)}`, 'Layer ต้องเป็น 1/2/4');
        });
        if (new Set(l).size !== l.length) err(`${p}.allowedLayers`, 'DUPLICATE_VALUE', 'allowedLayers has duplicate entries', 'allowedLayers มีค่าซ้ำ');
      }
    }

    if (has(a, 'allowedBlends')) {
      const b = a.allowedBlends;
      if (!Array.isArray(b) || b.length === 0) err(`${p}.allowedBlends`, 'BAD_BLENDS', 'allowedBlends must be a non-empty array', 'allowedBlends ต้องเป็น array ไม่ว่าง');
      else {
        b.forEach((v, j) => oneOf(v, BLENDS, `${p}.allowedBlends[${j}]`, 'UNKNOWN_BLEND', 'blend'));
        if (new Set(b).size !== b.length) err(`${p}.allowedBlends`, 'DUPLICATE_VALUE', 'allowedBlends has duplicate entries', 'allowedBlends มีค่าซ้ำ');
        if (b.includes('additive') && has(a, 'category') && !ADDITIVE_CATEGORIES.includes(a.category as string) && a.role !== 'impactHighlight') {
          err(`${p}.allowedBlends`, 'ADDITIVE_NOT_ALLOWED', `additive blend is allowed only for Core Glow / Halo / Spark / Impact Highlight (category glow_spark or role impactHighlight); category is "${String(a.category)}". Ship additive as a separate file`, 'additive ใช้ได้เฉพาะ glow/halo/spark/impact highlight (ส่งเป็นไฟล์แยก)');
        }
      }
    }

    if (has(a, 'tintMode')) oneOf(a.tintMode, TINT_MODES, `${p}.tintMode`, 'BAD_TINT_MODE', 'tintMode');
    if (has(a, 'role')) oneOf(a.role, ROLES, `${p}.role`, 'BAD_ROLE', 'role');

    if (has(a, 'atlas')) {
      const at = a.atlas;
      if (!isObj(at)) err(`${p}.atlas`, 'NOT_OBJECT', 'atlas must be an object {group, page?}', 'atlas ต้องเป็น object');
      else {
        checkExtra(at, ['group', 'page'], `${p}.atlas`);
        if (!has(at, 'group')) err(`${p}.atlas.group`, 'MISSING_FIELD', 'Missing atlas.group', 'ขาด atlas.group');
        else oneOf(at.group, ATLAS_GROUPS, `${p}.atlas.group`, 'BAD_ATLAS_GROUP', 'atlas.group');
        if (has(at, 'page') && (typeof at.page !== 'string' || at.page === '')) err(`${p}.atlas.page`, 'BAD_TYPE', 'atlas.page must be a non-empty string', 'atlas.page ต้องเป็นข้อความไม่ว่าง');
      }
    }

    if (has(a, 'reuse')) {
      if (!Array.isArray(a.reuse) || a.reuse.some(r => typeof r !== 'string')) err(`${p}.reuse`, 'BAD_REUSE', 'reuse must be an array of assetId strings', 'reuse ต้องเป็น array ของ assetId');
      else (a.reuse as string[]).forEach((r, j) => {
        if (r === a.assetId) err(`${p}.reuse[${j}]`, 'REUSE_SELF', 'reuse must not reference the asset itself', 'reuse อ้างอิงตัวเองไม่ได้');
        else if (!ids.has(r)) err(`${p}.reuse[${j}]`, 'REUSE_UNKNOWN', `reuse references unknown assetId "${r}"`, `reuse อ้างถึง assetId ที่ไม่มี "${r}"`);
      });
    }
  });

  return { ok: errors.length === 0, errors };
}
