import { Application, Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { BaseAdapter } from '../base';
import { ART, artRect, makeAtlas, type Art } from '../art';
import type { SceneFrame } from '../scene';
import type { RenderStats } from '../../view/types';
/** WebGL only; ticker disabled because the shell owns the sole RAF. Pooled display objects. */
export class PixiAdapter extends BaseAdapter {
  private app?: Application;
  private layers: Container[] = [];
  private textures = new Map<Art, Texture>();
  private source?: Texture;
  private sprites: Sprite[][] = [];
  private graphics: Graphics[][] = [];
  protected async initGPU(): Promise<void> {
    const app = this.app = new Application();
    await app.init({ canvas: this.canvas, preference: ['webgl'], autoStart: false, sharedTicker: false,
      antialias: false, background: '#142a32', width: this.width, height: this.height, resolution: this.resolution });
    app.stop();
    this.source = Texture.from(makeAtlas());
    for (const art of ART) {
      const r = artRect(art);
      this.textures.set(art, new Texture({ source: this.source.source, frame: new Rectangle(r.x + 1, r.y + 1, r.w - 2, r.h - 2) }));
    }
    for (let i = 0; i <= 5; i++) { const layer = new Container(); app.stage.addChild(layer); this.layers.push(layer); this.sprites.push([]); this.graphics.push([]); }
    this.resizeGPU();
  }
  protected resizeGPU(): void {
    if (this.app?.renderer) this.app.renderer.resize(this.width, this.height, this.resolution);
  }
  protected renderFrame(frame: SceneFrame): void {
    if (!this.app) return;
    const ns = [0, 0, 0, 0, 0, 0], ng = [0, 0, 0, 0, 0, 0];
    const order = [0, 0, 0, 0, 0, 0];
    for (const item of frame.items) {
      const layer = item.layer;
      if (item.kind === 'sprite') {
        const n = ns[layer]++; let s = this.sprites[layer][n];
        if (!s) { s = new Sprite(); this.sprites[layer].push(s); this.layers[layer].addChild(s); }
        s.visible = true; s.texture = this.textures.get(item.art)!;
        s.position.set(item.x, item.y); s.width = item.w; s.height = item.h;
        s.alpha = item.alpha; s.blendMode = item.additive ? 'add' : 'normal';
        this.layers[layer].setChildIndex(s, order[layer]++);
      } else {
        const n = ng[layer]++; let g = this.graphics[layer][n];
        if (!g) { g = new Graphics(); this.graphics[layer].push(g); this.layers[layer].addChild(g); }
        g.visible = true; g.clear();
        for (let j = 0; j < item.points.length; j += 6) g.poly(item.points.slice(j, j + 6), true);
        g.fill({ color: item.color, alpha: item.alpha });
        this.layers[layer].setChildIndex(g, order[layer]++);
      }
    }
    for (let l = 0; l <= 5; l++) {
      for (let i = ns[l]; i < this.sprites[l].length; i++) this.sprites[l][i].visible = false;
      for (let i = ng[l]; i < this.graphics[l].length; i++) this.graphics[l][i].visible = false;
    }
    this.app.render();
  }
  stats(): RenderStats { return { ...this.commonStats(), draws: null, backend: 'Pixi 8.23.0 / WebGL (draw counter unavailable)' }; }
  protected disposeGPU(): void {
    // A pending async init is cleaned by BaseAdapter after it resolves.
    if (!this.app?.renderer) return;
    for (const t of this.textures.values()) t.destroy(); this.textures.clear();
    this.source?.destroy(true); this.source = undefined;
    this.app.destroy(false, { children: true }); this.app = undefined;
    this.layers = []; this.sprites = []; this.graphics = [];
  }
}
