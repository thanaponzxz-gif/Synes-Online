/** Original runtime placeholders, one atlas shared by the two backends. No image files or requests. */
export const ART = ['white', 'ground', 'path', 'water', 'bridge', 'hero', 'mob', 'leader', 'trunk', 'canopy', 'rock', 'shadow', 'bolt', 'meteor', 'halo', 'leaf'] as const;
export type Art = typeof ART[number];
export const CELL = 64, ATLAS_SIZE = 256;
export function artRect(name: Art): { x: number; y: number; w: number; h: number } {
  const i = ART.indexOf(name); return { x: i % 4 * CELL, y: Math.floor(i / 4) * CELL, w: CELL, h: CELL };
}
export function makeAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = ATLAS_SIZE;
  const c = canvas.getContext('2d')!;
  for (const name of ART) {
    const r = artRect(name); c.save(); c.translate(r.x, r.y); c.beginPath(); c.rect(1, 1, 62, 62); c.clip();
    c.lineWidth = 2; c.strokeStyle = '#142c38';
    const ellipse = (x: number, y: number, rx: number, ry: number, fill: string) => {
      c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill(); c.stroke();
    };
    if (['white', 'ground', 'path', 'water', 'bridge'].includes(name)) {
      c.fillStyle = ({ white: '#ffffff', ground: '#38634b', path: '#7f8a5e', water: '#376f91', bridge: '#a88a63' } as Record<string, string>)[name]; c.fillRect(0, 0, 64, 64);
      if (name !== 'white') { c.strokeStyle = name === 'water' ? '#77bad0' : '#597458'; c.lineWidth = 1;
        for (let i = 8; i < 64; i += name === 'bridge' ? 9 : 17) { c.beginPath(); c.moveTo(2, i); c.lineTo(62, i + (name === 'water' ? 3 : 0)); c.stroke(); }
      }
    } else if (name === 'hero' || name === 'mob' || name === 'leader') {
      const fill = name === 'hero' ? '#a3b9ff' : name === 'leader' ? '#d4b064' : '#86c6a2';
      ellipse(32, 43, 17, 17, fill); ellipse(32, 22, 20, 18, fill);
      c.fillStyle = '#172b42'; c.fillRect(24, 20, 3, 5); c.fillRect(38, 20, 3, 5);
      c.fillStyle = '#283647'; c.fillRect(19, 56, 10, 6); c.fillRect(35, 56, 10, 6);
      if (name === 'hero') { c.fillStyle = '#6c6bb2'; c.beginPath(); c.moveTo(8, 17); c.lineTo(30, 2); c.lineTo(55, 17); c.fill(); }
    } else if (name === 'trunk') { c.fillStyle = '#87694e'; c.fillRect(22, 8, 20, 54); c.fillStyle = '#b48d61'; c.fillRect(25, 10, 5, 49); }
    else if (name === 'canopy') { ellipse(32, 34, 29, 25, '#367760'); ellipse(24, 23, 19, 18, '#559c72'); ellipse(43, 32, 17, 19, '#468867'); }
    else if (name === 'rock') { ellipse(32, 41, 27, 20, '#8d9b9d'); ellipse(29, 34, 20, 13, '#bac5b5'); }
    else if (name === 'shadow') { c.strokeStyle = 'transparent'; ellipse(32, 32, 29, 22, '#122c2c'); }
    else if (name === 'halo') { const g = c.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, '#ffe8a0'); g.addColorStop(1, '#ffe8a000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
    else if (name === 'leaf') { c.strokeStyle = 'transparent'; ellipse(32, 32, 6, 15, '#b5dd8a'); }
    else { // Rounded friendly-fire motifs: never the warning's outlined/hatched geometry.
      c.strokeStyle = '#ffe7a3'; c.fillStyle = '#e9a856'; c.beginPath(); c.moveTo(5, 40); c.quadraticCurveTo(26, 34, 48, 9); c.quadraticCurveTo(67, 32, 45, 51); c.quadraticCurveTo(29, 57, 5, 40); c.fill(); c.stroke();
      ellipse(43, 31, name === 'meteor' ? 13 : 9, 12, '#ffeab0');
    }
    c.restore();
  }
  return canvas;
}
