// Which painted file belongs to a frame id: `<id>.png`, else the LAST retry `<id>_*.png` in natural numeric order (_retry2 before _retry10).
const natural = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });
export function pickPainted(files: string[], id: string): string | undefined {
  const exact = `${id}.png`;
  if (files.includes(exact)) return exact;
  const alt = files.filter(n => n.startsWith(`${id}_`) && n.toLowerCase().endsWith('.png')).sort(natural);
  return alt[alt.length - 1];
}
