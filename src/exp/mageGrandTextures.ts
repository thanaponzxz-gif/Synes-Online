// DES-026 section 4
// original Synes pattern drawn by code
// no external image
import { CanvasTexture, ClampToEdgeWrapping, LinearFilter, NoColorSpace, RepeatWrapping } from 'three';

export interface MageGrandTextures {
  step: CanvasTexture;
  band: CanvasTexture;
  glow: CanvasTexture;
  chip: CanvasTexture;
  dispose(): void;
}

export function getMageGrandStepPolylines(): number[][] {
  const base = [32, 176, 96, 176, 96, 128, 192, 128];
  return [base, base.map((v, i) => 0.75 * v + (i % 2 ? -40 : 8)),
    base.map((v, i) => 0.5 * v + (i % 2 ? -64 : 16))];
}

export function getMageGrandGradientStops(): Record<'band' | 'glow' | 'chipX' | 'chipY', [number, number][]> {
  return {
    band: [[0, 0], [0.25, 0.35], [0.5, 1], [0.75, 0.35], [1, 0]],
    glow: [[0, 1], [0.18, 0.7], [0.5, 0.18], [1, 0]],
    chipX: [[0, 0], [0.5, 1], [1, 0]],
    chipY: [[0, 0], [1 / 6, 1], [5 / 6, 1], [1, 0]],
  };
}

export function createMageGrandTextures(): MageGrandTextures {
  const stops = getMageGrandGradientStops();
  const fillGradient = (gradient: CanvasGradient, values: [number, number][]) => {
    for (const [offset, alpha] of values) gradient.addColorStop(offset, `rgba(255,255,255,${alpha})`);
    return gradient;
  };
  const make = (name: string, width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(`Cannot create 2D canvas for ${name}`);
    draw(ctx);
    const texture = new CanvasTexture(canvas);
    texture.name = name;
    texture.minFilter = texture.magFilter = LinearFilter;
    texture.generateMipmaps = false;
    texture.wrapS = name === 'fx_mage_band_v01' ? RepeatWrapping : ClampToEdgeWrapping;
    texture.wrapT = ClampToEdgeWrapping;
    texture.colorSpace = NoColorSpace;
    return texture;
  };
  const step = make('fx_mage_step_v01', 256, 256, ctx => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 12;
    ctx.lineJoin = 'round';
    for (const points of getMageGrandStepPolylines()) {
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.stroke();
    }
  });
  const band = make('fx_mage_band_v01', 256, 64, ctx => {
    ctx.fillStyle = fillGradient(ctx.createLinearGradient(0, 0, 0, 64), stops.band);
    ctx.fillRect(0, 0, 256, 64);
  });
  const glow = make('fx_mage_glow_v01', 128, 128, ctx => {
    ctx.fillStyle = fillGradient(ctx.createRadialGradient(64, 64, 0, 64, 64, 64), stops.glow);
    ctx.fillRect(0, 0, 128, 128);
  });
  const chip = make('fx_mage_chip_v01', 64, 64, ctx => {
    ctx.fillStyle = fillGradient(ctx.createLinearGradient(24, 0, 40, 0), stops.chipX);
    ctx.fillRect(24, 8, 16, 48);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = fillGradient(ctx.createLinearGradient(0, 8, 0, 56), stops.chipY);
    ctx.fillRect(0, 0, 64, 64);
    ctx.globalCompositeOperation = 'source-over';
  });
  return { step, band, glow, chip, dispose() { for (const texture of [step, band, glow, chip]) texture.dispose(); } };
}
