// The HUD looks a player can pick in the pause menu (owner 2026-12-03: "เพิ่มโหมด ui สไตนี้ และมีให้เลือกในตั้งค่าในเกม แบบ A และ B
// และอาจมีเพิ่มในอนาคต"). Every look shares the same buttons, ids, hit boxes and data (body.hud3 = DES-027 layout + behaviour); a look
// only adds a body class. To add a look: one entry here + its CSS block in style.css (+ optional DOM extras in its own module).
export interface HudSkinDef { id: string; th: string; cls: string }
export const HUD_SKINS: readonly HudSkinDef[] = [
  { id: 'A', th: 'A · ปริซึมทอง', cls: 'skinP' }, // the owner's image "A / PRISMATIC" = team A's design (2026-12-03 "ทำตามให้เหมือน")
  { id: 'B', th: 'B · หมึกครีม (Bold Toon)', cls: '' }, // DES-027 / DES-028 par.1 (team A): heavy ink + cream
];
/** A = the owner's design image (2026-12-03); B is one tap away in the pause menu */
export const DEFAULT_HUD_SKIN = 'A';
const KEY = 'synes.hudskin';
export const hudSkinOf = (id: string | null | undefined): HudSkinDef => HUD_SKINS.find((s) => s.id === id) ?? HUD_SKINS.find((s) => s.id === DEFAULT_HUD_SKIN)!;
export function loadHudSkin(q?: URLSearchParams): HudSkinDef {
  const fromQuery = q?.get('skin')?.toUpperCase(); // ?skin=A|B for shots
  if (fromQuery) return hudSkinOf(fromQuery);
  try { return hudSkinOf(localStorage.getItem(KEY)); } catch { return hudSkinOf(null); }
}
export function saveHudSkin(id: string) { try { localStorage.setItem(KEY, id); } catch { /* private mode */ } }
/** puts the look's class on <body> (and takes every other look's class off) */
export function applyHudSkin(s: HudSkinDef, body: { classList: Pick<DOMTokenList, 'toggle'> } = document.body) {
  for (const o of HUD_SKINS) if (o.cls) body.classList.toggle(o.cls, o.cls === s.cls);
  if (typeof document !== 'undefined') document.documentElement.dataset.hudSkin = s.id;
}
