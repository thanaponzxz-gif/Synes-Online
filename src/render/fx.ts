// Lightweight pooled effects (one InstancedMesh for particles; a few reusable rings/arcs). Render-only, never touches the sim.
import {
  InstancedMesh, OctahedronGeometry, MeshBasicMaterial, Object3D, Color, Scene, Mesh, RingGeometry, DoubleSide,
  AdditiveBlending, Group, ShaderMaterial, PlaneGeometry, Vector2, Vector3, CircleGeometry, CanvasTexture,
} from 'three';

interface P { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s: number; g: number; }
export class Particles {
  mesh: InstancedMesh; private ps: P[] = []; private dummy = new Object3D(); private n: number;
  constructor(scene: Scene, n = 220) {
    this.n = n;
    this.mesh = new InstancedMesh(new OctahedronGeometry(0.09, 0), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false }), n);
    this.mesh.frustumCulled = false; this.mesh.count = 0;
    this.mesh.setColorAt(0, new Color(1, 1, 1));
    scene.add(this.mesh);
  }
  burst(x: number, y: number, z: number, color: number, count: number, speed = 3, up = 2.5, life = 0.6, size = 1, gravity = 7) {
    const c = new Color(color);
    for (let i = 0; i < count; i++) {
      if (this.ps.length >= this.n) this.ps.shift();
      const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.6);
      this.ps.push({ x, y, z, vx: Math.cos(a) * s, vy: up * (0.5 + Math.random()), vz: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.4), max: life, s: size * (0.6 + Math.random() * 0.8), g: gravity });
      this.mesh.setColorAt(this.ps.length - 1, c);
      (this.ps[this.ps.length - 1] as any).c = c;
    }
  }
  update(dt: number) {
    this.ps = this.ps.filter((p) => (p.life -= dt) > 0);
    for (let i = 0; i < this.ps.length; i++) {
      const p = this.ps[i];
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
      const k = p.life / p.max;
      this.dummy.position.set(p.x, p.y, p.z); this.dummy.scale.setScalar(p.s * (0.3 + 0.7 * k)); this.dummy.rotation.set(p.life * 6, p.life * 4, 0);
      this.dummy.updateMatrix(); this.mesh.setMatrixAt(i, this.dummy.matrix);
      this.mesh.setColorAt(i, (p as any).c);
    }
    this.mesh.count = this.ps.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Expanding ring / swing arc pool. */
export class Rings {
  private items: { m: Mesh; t: number; dur: number; from: number; to: number; op: number }[] = [];
  private scene: Scene;
  constructor(scene: Scene) { this.scene = scene; }
  /** single: one draw call instead of two (forceSinglePass; a flat ring looks the same), used by the exp/stage1-vfx options only */
  ring(x: number, z: number, from: number, to: number, color: number, dur = 0.35, op = 0.85, y = 0.08, single = false) {
    const m = new Mesh(new RingGeometry(0.85, 1, 40), new MeshBasicMaterial({ color, transparent: true, opacity: op, side: DoubleSide, depthWrite: false, blending: AdditiveBlending, forceSinglePass: single }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.scale.setScalar(from); m.renderOrder = 5;
    this.scene.add(m); this.items.push({ m, t: 0, dur, from, to, op });
  }
  arc(x: number, z: number, yaw: number, radius: number, color: number, step: number) {
    const span = step === 2 ? Math.PI * 1.1 : Math.PI * 0.8;
    const g = new RingGeometry(radius * 0.45, radius, 20, 1, Math.PI / 2 - span / 2, span);
    const m = new Mesh(g, new MeshBasicMaterial({ color, transparent: true, opacity: 0.4, side: DoubleSide, depthWrite: false, blending: AdditiveBlending }));
    m.rotation.set(-Math.PI / 2, 0, 0);
    const holder = new Group(); holder.position.set(x, 0.55, z); holder.rotation.y = yaw; holder.add(m);
    // arc is centred on +Y in ring space → −Z after the X rotation; caller passes yaw = atan2(-fx, -fz)
    this.scene.add(holder);
    this.items.push({ m: holder as unknown as Mesh, t: 0, dur: 0.16, from: 1, to: 1.08, op: 0.4 });
  }
  /** forest-ref-A4: is a pooled ring in one of the given colours (the warning hexes) still on screen? Read only. */
  hasColour(a: number, b: number): boolean {
    for (const it of this.items) { const m = (it.m as Mesh).material as MeshBasicMaterial | undefined; if (m && m.color) { const h = m.color.getHex(); if (h === a || h === b) return true; } }
    return false;
  }
  update(dt: number) {
    this.items = this.items.filter((it) => {
      it.t += dt; const k = Math.min(1, it.t / it.dur);
      it.m.scale.setScalar(it.from + (it.to - it.from) * k);
      it.m.traverse((o) => { const mm = (o as Mesh).material as MeshBasicMaterial; if (mm) mm.opacity = it.op * (1 - k); });
      if (k >= 1) { this.scene.remove(it.m); it.m.traverse((o) => { const mm = o as Mesh; if (mm.isMesh) { mm.geometry.dispose(); (mm.material as MeshBasicMaterial).dispose(); } }); return false; }
      return true;
    });
  }
}

/** Telegraph material: fills with progress, thin pulsing edge. Shape: 0 circle, 1 cone, 2 line.
 *  DES-006 §2: the warning colour is kept apart from fog / lights / tone mapping / the floor below, so #FF7A1A and #FF3355
 *  reach the screen as those hex values: unlit ShaderMaterial (fog off, toneMapped off, no tonemapping chunk), output encoded
 *  with <colorspace_fragment> (the uniform is linear, the canvas sRGB; without it the hex came out shifted and the 70% white
 *  mix on the edge read pink). Edge and progress front are the pure hex; the edge stays >= 90% opaque through its pulse.
 *  Unchanged: interior alpha 0.08 / 0.25, edge band widths, fill / front / chevron timing, pulse rate, hit shapes.
 *  uBoss = (x, z, r) of the boss body: where the floor is under the boss (the sim keeps the player >= r + 0.42 away, so
 *  nobody can stand there) the EDGE fades out instead of painting a line across the boss face (depthTest is off).
 *  Still one mesh = one draw call per telegraph; renderOrder 10 + depthTest off (view.ts) keeps it above scene and VFX. */
/*  DES-023 (Hymar, ninja-stage2-2) adds two shapes on the same shader, same rules (unlit, pure hex, depth off, renderOrder 10):
 *  3 = ring: the band uInner..1 (radius), filling outward from the inner edge, edged on both sides; the safe gap sector (uGap = its
 *      direction in the plane's uv space, uCos = cos of its half-angle; uCos >= 1 = no gap) is left empty with an edge.
 *  4 = arena (the ult): the whole disc, filling outward from the centre, with up to 4 safe discs (uSafe[i] = x, y, r in the plane's
 *      -1..1 space) cut out of it and outlined in lumen (#5CF2E6, not a warning colour) so the safe spots read at a glance. */
export function telegraphMaterial(color: number, shape: number, cos = 0.5, inner = 0.12): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, fog: false, toneMapped: false,
    uniforms: {
      uColor: { value: new Color(color) }, uProg: { value: 0 }, uShape: { value: shape }, uCos: { value: cos }, uInner: { value: inner }, uTime: { value: 0 }, uAlpha: { value: 1 },
      uBoss: { value: new Vector3(0, 0, 0) },
      uGap: { value: new Vector2(0, 1) }, uSafe: { value: [new Vector3(), new Vector3(), new Vector3(), new Vector3()] }, uSafeN: { value: 0 }, uSafeColor: { value: new Color(0x5cf2e6) },
    },
    vertexShader: 'varying vec2 vUv; varying vec2 vWp; void main(){ vUv = uv; vWp = (modelMatrix * vec4(position,1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 uColor; uniform float uProg; uniform float uShape; uniform float uCos; uniform float uInner; uniform float uTime; uniform float uAlpha; uniform vec3 uBoss;
      uniform vec2 uGap; uniform vec3 uSafe[4]; uniform float uSafeN; uniform vec3 uSafeColor;
      varying vec2 vUv; varying vec2 vWp;
      void main(){
        float pulse = 0.75 + 0.25 * sin(uTime * (8.0 + 22.0 * uProg));
        float a = 0.0; float edge = 0.0; float fill = 0.0; float front = 0.0;
        if (uShape > 3.5) { // arena (DES-023 ult)
          vec2 p = vUv * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
          for (int i = 0; i < 4; i++) {
            if (float(i) >= uSafeN) break;
            float sd = length(p - uSafe[i].xy) - uSafe[i].z;
            if (sd < 0.0) { // a safe spot: lumen outline + a faint lumen floor, no warning colour
              float ring = 1.0 - smoothstep(0.0, 0.025, abs(sd + 0.012));
              float sa = max(ring * (0.75 + 0.25 * pulse), 0.12);
              gl_FragColor = vec4(uSafeColor, sa * uAlpha);
              #include <colorspace_fragment>
              return;
            }
            edge = max(edge, 1.0 - smoothstep(0.0, 0.03, sd));
          }
          edge = max(edge, smoothstep(0.95, 0.985, d)); fill = step(d, uProg);
          front = (1.0 - smoothstep(0.0, 0.02, abs(d - uProg))) * step(0.02, uProg);
        } else if (uShape > 2.5) { // ring (DES-023)
          vec2 p = vUv * 2.0 - 1.0; float d = length(p); if (d > 1.0 || d < uInner) discard;
          float c = d > 0.001 ? dot(p / d, uGap) : -1.0;
          if (uCos < 1.0 && c >= uCos) discard;
          float gapEdge = uCos < 1.0 ? smoothstep(uCos - 0.035, uCos, c) : 0.0;
          float k = (d - uInner) / max(0.0001, 1.0 - uInner);
          edge = max(max(smoothstep(0.95, 0.985, d), 1.0 - smoothstep(uInner, uInner + 0.035, d)), gapEdge);
          fill = step(k, uProg); front = (1.0 - smoothstep(0.0, 0.04, abs(k - uProg))) * step(0.02, uProg);
        } else if (uShape < 0.5) {
          vec2 p = vUv * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
          edge = smoothstep(0.93, 0.97, d); fill = step(d, uProg);
          front = (1.0 - smoothstep(0.0, 0.03, abs(d - uProg))) * step(0.02, uProg);
        } else if (uShape < 1.5) {
          vec2 p = vUv * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
          float c = d > 0.001 ? p.y / d : 1.0; if (c < uCos && d > uInner) discard;
          float ang = clamp((c - uCos) / max(0.0001, 1.0 - uCos), 0.0, 1.0);
          // the inner disc (CONE_INNER_R) outside the cone angle is interior, not edge: ang clamps to 0 there, which used to
          // paint the whole disc as solid edge over the boss face
          float side = c >= uCos ? (1.0 - smoothstep(0.0, 0.035, ang)) * step(uInner, d) : 0.0;
          edge = max(smoothstep(0.93, 0.97, d), side); fill = step(d, uProg);
          front = (1.0 - smoothstep(0.0, 0.03, abs(d - uProg))) * step(0.02, uProg);
        } else {
          float sx = abs(vUv.x - 0.5) * 2.0;
          edge = max(smoothstep(0.90, 0.96, sx), max(1.0 - smoothstep(0.0, 0.015, vUv.y), smoothstep(0.985, 1.0, vUv.y)));
          fill = step(vUv.y, uProg);
          front = (1.0 - smoothstep(0.0, 0.015, abs(vUv.y - uProg))) * step(0.01, uProg);
          float chev = step(0.5, fract(vUv.y * 10.0 - uTime * 2.0 + sx * 0.5)) * 0.35; fill = max(fill, chev);
        }
        // the edge (only) fades out on the floor under the boss body (uBoss.z = r; r = 0: no-op); fill and front keep showing
        // the countdown there
        edge *= smoothstep(uBoss.z - 0.4, uBoss.z, distance(vWp, uBoss.xy));
        // interior: ~0.08 before fill, ~0.25 after; thin edge (pulse rate unchanged, alpha 0.9..1 so the floor below never
        // washes the hue out) + progress front (0.6) keep the countdown readable
        a = max(max(edge * (0.8 + 0.2 * pulse), front * 0.6), mix(0.08, 0.25, fill));
        gl_FragColor = vec4(uColor, a * uAlpha);
        #include <colorspace_fragment>
      }`,
  });
}

/** Soft round blob shadow texture (shared). */
let blobTex: CanvasTexture | null = null;
export function blobShadow(radius: number): Mesh {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, 'rgba(20,30,40,0.55)'); gr.addColorStop(1, 'rgba(20,30,40,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    blobTex = new CanvasTexture(c);
  }
  const m = new Mesh(new CircleGeometry(radius * 1.3, 16), new MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 1;
  return m;
}

export const tmpV = new Vector3();
export { PlaneGeometry };
