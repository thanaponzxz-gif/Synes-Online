// SFX audition lab (?sfxlab=1): one button per v2 sound, a Meteor Storm timeline, and window.__sfxLab for the offline QA renders.
// Candidates for team A review (ADR-007). Nothing here touches the sim; it only plays audio.
import { Sfx } from '../audio.ts';
import { SfxV2, makeBus, playVoices, VOICE_CAP } from './sfxV2.ts';
import { PHASES, SOUND_LIST, evenImpacts, meteorPlan, peakVoices, phaseSpans, planDuration, voiceCount } from './sfxV2Plan.ts';
import type { MeteorVariant, Voice } from './sfxV2Plan.ts';
import { encodeWav, levels, spectrogram } from './sfxV2Analyze.ts';

const SR = 22050;
const PH_COLOR: Record<string, string> = { anticipation: '#8be9fd', buildup: '#5cf2e6', release: '#a78bfa', peak: '#ff9ec7', impact: '#ffc857', sustain: '#2bb3a3', dissipation: '#6b7a99' };

/** renders a plan offline: mono 22.05 kHz, through the real v2 bus and a 0.5 master gain like the game */
export async function renderPlan(voices: readonly Voice[], extra = 0.25): Promise<Float32Array> {
  const dur = planDuration(voices) + extra, ctx = new OfflineAudioContext(1, Math.ceil(dur * SR), SR);
  const master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  playVoices(ctx, makeBus(ctx, master), voices, 0.01, [], 1e9); // no cap here: the cap is a live safety net, the render shows the plan itself
  return (await ctx.startRendering()).getChannelData(0).slice();
}
/** the same render for the current (legacy) Sfx methods, for level comparison */
async function renderLegacy(fn: (s: Sfx) => void, dur: number): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.ceil(dur * SR), SR), s = new Sfx();
  const m = ctx.createGain(); m.gain.value = 0.5; m.connect(ctx.destination);
  s.ctx = ctx as unknown as AudioContext; s.master = m; fn(s);
  return (await ctx.startRendering()).getChannelData(0).slice();
}

function drawPng(samples: Float32Array, name: string, voices: readonly Voice[] | null): string {
  const W = 960, H = 360, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!; g.fillStyle = '#0b1020'; g.fillRect(0, 0, W, H);
  const dur = samples.length / SR, wfH = 110, top = 28;
  g.fillStyle = '#e8eefc'; g.font = '14px sans-serif'; g.fillText(`${name}   ${dur.toFixed(2)} s   (waveform, spectrogram 0-11 kHz, phases)`, 10, 18);
  g.strokeStyle = '#5cf2e6'; g.beginPath();
  for (let x = 0; x < W; x++) {
    const a = Math.floor((x / W) * samples.length), b = Math.max(a + 1, Math.floor(((x + 1) / W) * samples.length)); let mn = 1, mx = -1;
    for (let i = a; i < b; i++) { if (samples[i] < mn) mn = samples[i]; if (samples[i] > mx) mx = samples[i]; }
    const cy = top + wfH / 2, k = (wfH / 2) / 0.5; // full scale of the plot = 0.5 (the master ceiling)
    g.moveTo(x + 0.5, cy - mx * k); g.lineTo(x + 0.5, cy - mn * k);
  }
  g.stroke(); g.strokeStyle = '#334'; g.beginPath(); g.moveTo(0, top + wfH / 2); g.lineTo(W, top + wfH / 2); g.stroke();
  const sp = spectrogram(samples, 512, 256), sy = top + wfH + 10, sh = 150;
  for (let r = 0; r < sp.length; r++) {
    const x0 = Math.floor((r / sp.length) * W), x1 = Math.max(x0 + 1, Math.floor(((r + 1) / sp.length) * W));
    for (let k = 0; k < 256; k++) {
      const db = sp[r][k], v = Math.max(0, Math.min(1, (db + 90) / 70));
      g.fillStyle = `hsl(${260 - v * 220},80%,${6 + v * 55}%)`; g.fillRect(x0, sy + sh - (k / 256) * sh, x1 - x0, Math.ceil(sh / 256) + 1);
    }
  }
  if (voices) { // phase bar under the spectrogram
    const sp2 = phaseSpans(voices), by = sy + sh + 8, labels: string[] = [];
    for (const ph of PHASES) { const s = sp2[ph]; if (!s) continue; g.fillStyle = PH_COLOR[ph]; g.fillRect((s[0] / dur) * W, by, Math.max(2, ((s[1] - s[0]) / dur) * W), 12); labels.push(ph); }
    g.fillStyle = '#e8eefc'; g.font = '11px sans-serif'; g.fillText(labels.join(' · '), 10, by + 28);
  }
  return cv.toDataURL('image/png');
}

const b64 = (u: Uint8Array) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };

async function renderAll() {
  const out: any[] = [];
  for (const s of SOUND_LIST) {
    const vs = s.plan(), pcm = await renderPlan(vs), L = levels(pcm), wav = encodeWav(pcm, SR);
    out.push({ id: s.id, label: s.label, group: s.group, durationS: +planDuration(vs).toFixed(3), voices: vs.length, oscillators: vs.reduce((n, v) => n + voiceCount(v), 0), peakConcurrent: peakVoices(vs),
      peakDbFS: +L.peakDb.toFixed(2), rmsDbFS: +L.rmsDb.toFixed(2), phases: Object.fromEntries(Object.entries(phaseSpans(vs)).map(([k, v]) => [k, [+v![0].toFixed(3), +v![1].toFixed(3)]])),
      wavBytes: wav.length, wav: b64(wav), png: drawPng(pcm, s.id, vs) });
  }
  const legacy: [string, (s: Sfx) => void, number][] = [['legacy_warn_light', (s) => s.warn(false), 0.5], ['legacy_warn_heavy', (s) => s.warn(true), 0.5], ['legacy_hit', (s) => s.hit(false), 0.3], ['legacy_hit_crit', (s) => s.hit(true), 0.4], ['legacy_perfect', (s) => s.perfect(), 0.9], ['legacy_skill', (s) => s.skill(), 0.8]];
  const leg: any[] = [];
  for (const [id, fn, d] of legacy) { const pcm = await renderLegacy(fn, d), L = levels(pcm); leg.push({ id, peakDbFS: +L.peakDb.toFixed(2), rmsDbFS: +L.rmsDb.toFixed(2) }); }
  return { sampleRate: SR, masterGain: 0.5, voiceCap: VOICE_CAP, sounds: out, legacy: leg };
}

export function openSfxLab(host: Sfx) {
  const v2 = new SfxV2(host);
  (window as any).__sfxLab = { renderAll, renderPlan, v2, meteorPlan, evenImpacts };
  const root = document.createElement('div');
  root.style.cssText = 'position:fixed;inset:0;z-index:99999;overflow:auto;background:#0b1020f2;color:#e8eefc;font:14px/1.5 system-ui,sans-serif;padding:16px 16px 40px';
  const css = 'margin:3px;padding:8px 12px;border-radius:8px;border:1px solid #5cf2e6;background:#16203a;color:#e8eefc;font-size:14px;cursor:pointer';
  const btn = (label: string, fn: () => void) => { const b = document.createElement('button'); b.textContent = label; b.style.cssText = css; b.onclick = () => { host.unlock(); fn(); }; return b; };
  const h = document.createElement('h2'); h.textContent = 'Synes SFX v2 lab (ตัวเลือกให้ทีม A ตรวจ — ยังไม่ใช่ดีไซน์สุดท้าย)'; h.style.cssText = 'margin:0 0 4px;font-size:18px'; root.append(h);
  const note = document.createElement('div'); note.style.cssText = 'opacity:.75;margin-bottom:10px'; note.textContent = 'เสียงสังเคราะห์ด้วย WebAudio ล้วน ไม่มีไฟล์เสียง · master 0.5 เท่าเดิม · เสียงเตือนบอส (warn) ยังเป็นของเดิมและควรดังเด่นที่สุด'; root.append(note);
  root.append(btn('ปิดแล็บ', () => root.remove()));
  const groups = new Map<string, typeof SOUND_LIST>(); for (const s of SOUND_LIST) { if (!groups.has(s.group)) groups.set(s.group, []); groups.get(s.group)!.push(s); }
  const play = (vs: Voice[], tag: string) => { const c = host.ctx; if (!c || !host.master) return; playVoices(c, makeBus(c, host.master), vs, c.currentTime + 0.01, [], VOICE_CAP, tag); };
  for (const [g, list] of groups) {
    const row = document.createElement('div'); row.style.margin = '8px 0'; const t = document.createElement('b'); t.textContent = g + ': '; row.append(t);
    for (const s of list) row.append(btn(`${s.label} (${planDuration(s.plan()).toFixed(1)}s)`, () => play(s.plan(), s.id)));
    root.append(row);
  }
  const wr = document.createElement('div'); wr.style.margin = '8px 0'; const wt = document.createElement('b'); wt.textContent = 'เทียบของเดิม: '; wr.append(wt);
  for (const [l, f] of [['warn เบา', () => host.warn(false)], ['warn หนัก', () => host.warn(true)], ['hit เดิม', () => host.hit(false)], ['perfect เดิม', () => host.perfect()], ['skill เดิม', () => host.skill()]] as [string, () => void][]) wr.append(btn(l, f));
  root.append(wr);
  // meteor timeline: N impacts, variant, with a moving phase bar
  const mt = document.createElement('div'); mt.style.cssText = 'margin:12px 0;padding:10px;border:1px solid #334;border-radius:8px'; root.append(mt);
  const sel = document.createElement('select'); for (const v of ['A', 'B', 'C']) sel.add(new Option(`variant ${v}`, v)); sel.style.cssText = css;
  const num = (v: number) => { const i = document.createElement('input'); i.type = 'number'; i.value = String(v); i.style.cssText = css + ';width:70px'; return i; };
  const nImp = num(10), start = num(1.0), span = num(3.0);
  const bar = document.createElement('canvas'); bar.width = 900; bar.height = 34; bar.style.cssText = 'width:100%;max-width:900px;display:block;margin-top:8px;background:#0b1020;border-radius:6px';
  mt.append('Meteor Storm timeline — ', sel, ' impacts ', nImp, ' เริ่ม(s) ', start, ' ช่วง(s) ', span, ' ');
  mt.append(btn('เล่น timeline เต็ม', () => {
    const vs = meteorPlan({ impacts: evenImpacts(+nImp.value || 1, +start.value, +span.value), variant: sel.value as MeteorVariant }), dur = planDuration(vs), sp = phaseSpans(vs);
    play(vs, 'meteor'); const t0 = performance.now(), g = bar.getContext('2d')!;
    const draw = () => {
      const el = (performance.now() - t0) / 1000; g.clearRect(0, 0, 900, 34);
      for (const ph of PHASES) { const s = sp[ph]; if (!s) continue; g.fillStyle = PH_COLOR[ph]; g.fillRect((s[0] / dur) * 900, 4, Math.max(2, ((s[1] - s[0]) / dur) * 900), 14); }
      g.fillStyle = '#fff'; g.fillRect((Math.min(el, dur) / dur) * 900, 0, 2, 34); g.font = '10px sans-serif'; g.fillText(PHASES.filter((p) => sp[p]).join(' > '), 4, 31);
      if (el < dur) requestAnimationFrame(draw);
    }; draw();
  }));
  mt.append(bar);
  document.body.append(root);
}
