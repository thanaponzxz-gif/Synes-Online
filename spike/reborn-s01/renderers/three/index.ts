import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, LinearFilter, Mesh, MeshBasicMaterial,
  NoToneMapping, NormalBlending, OrthographicCamera, PlaneGeometry, Scene, SRGBColorSpace, WebGLRenderer } from 'three';
import { BaseAdapter } from '../base';
import { artRect, ATLAS_SIZE, makeAtlas } from '../art';
import type { SceneFrame } from '../scene';
import type { RenderStats } from '../../view/types';
/** Orthographic CSS-pixel space. Each sprite is an unlit quad, ordered explicitly without depth. */
export class ThreeAdapter extends BaseAdapter {
  private renderer?: WebGLRenderer;
  private scene = new Scene();
  private ortho = new OrthographicCamera(0, 1, 0, 1, 0.1, 100);
  private atlas?: CanvasTexture;
  private sprites: Mesh<PlaneGeometry, MeshBasicMaterial>[] = [];
  private shapes: Mesh<BufferGeometry, MeshBasicMaterial>[] = [];
  protected async initGPU(): Promise<void> {
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false });
    this.renderer.setClearColor(0x142a32); this.renderer.toneMapping = NoToneMapping;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.atlas = new CanvasTexture(makeAtlas()); this.atlas.colorSpace = SRGBColorSpace;
    this.atlas.minFilter = this.atlas.magFilter = LinearFilter; this.atlas.generateMipmaps = false;
    this.ortho.position.z = 10; this.resizeGPU();
  }
  protected resizeGPU(): void {
    if (!this.renderer) return;
    this.renderer.setPixelRatio(this.resolution); this.renderer.setSize(this.width, this.height, false);
    this.ortho.left = 0; this.ortho.right = this.width; this.ortho.top = 0; this.ortho.bottom = this.height; this.ortho.updateProjectionMatrix();
  }
  protected renderFrame(frame: SceneFrame): void {
    if (!this.renderer || !this.atlas) return;
    let ns = 0, ng = 0, order = 0;
    for (const item of frame.items) {
      if (item.kind === 'sprite') {
        let m = this.sprites[ns];
        if (!m) {
          m = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: this.atlas, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, toneMapped: false }));
          this.sprites.push(m); this.scene.add(m);
        }
        ns++; m.visible = true; m.renderOrder = order++;
        m.position.set(item.x + item.w / 2, item.y + item.h / 2, 0); m.scale.set(item.w, item.h, 1);
        m.material.opacity = item.alpha; m.material.blending = item.additive ? AdditiveBlending : NormalBlending;
        const r = artRect(item.art), u0 = (r.x + 1) / ATLAS_SIZE, u1 = (r.x + r.w - 1) / ATLAS_SIZE;
        const v0 = 1 - (r.y + 1) / ATLAS_SIZE, v1 = 1 - (r.y + r.h - 1) / ATLAS_SIZE;
        // Camera Y points down, so the geometry's bottom vertices carry atlas top UVs.
        const uv = m.geometry.getAttribute('uv');
        uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0); uv.needsUpdate = true;
      } else {
        let m = this.shapes[ng];
        if (!m) {
          m = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, toneMapped: false }));
          this.shapes.push(m); this.scene.add(m);
        }
        ng++; m.visible = true; m.renderOrder = order++;
        const count = item.points.length / 2;
        let attr = m.geometry.getAttribute('position') as BufferAttribute | undefined;
        if (!attr || attr.count < count) { attr = new BufferAttribute(new Float32Array(count * 3), 3); m.geometry.setAttribute('position', attr); }
        for (let i = 0; i < count; i++) attr.setXYZ(i, item.points[i * 2], item.points[i * 2 + 1], 0);
        attr.needsUpdate = true; m.geometry.setDrawRange(0, count); m.frustumCulled = false;
        m.material.color.setHex(item.color); m.material.opacity = item.alpha;
      }
    }
    for (let i = ns; i < this.sprites.length; i++) this.sprites[i].visible = false;
    for (let i = ng; i < this.shapes.length; i++) this.shapes[i].visible = false;
    this.renderer.render(this.scene, this.ortho);
  }
  stats(): RenderStats { return { ...this.commonStats(), draws: this.renderer?.info.render.calls ?? 0, backend: 'Three r187 / WebGL2' }; }
  protected disposeGPU(): void {
    for (const mesh of [...this.sprites, ...this.shapes]) { mesh.geometry.dispose(); mesh.material.dispose(); this.scene.remove(mesh); }
    this.sprites = []; this.shapes = []; this.atlas?.dispose(); this.atlas = undefined;
    this.renderer?.dispose(); this.renderer = undefined;
  }
}
