// SFX audition lab (?sfxlab=1): one button per v2 sound, a Meteor Storm timeline, and window.__sfxLab for the offline QA renders.
// Candidates for team A review (ADR-007). Nothing here touches the sim; it only plays audio.
import { Sfx } from '../audio.ts';
import { SfxV2, applyDuck, makeBus, playVoices, VOICE_CAP } from './sfxV2.ts';
import { DEFAULT_METEOR_VARIANT, MIXES, PHASES, PLAYER_GAIN, SOUND_LIST, evenImpacts, meteorPlan, mixFromQuery, peakVoices, phaseSpans, planDuration, reverbFromQuery, voiceCount } from './sfxV2Plan.ts';
import type { MeteorVariant, Mix, ReverbMode, Voice } from './sfxV2Plan.ts';
import { encodeWav, levels, peakIndex, spectrogram, sumBuffers, warnClarity } from './sfxV2Analyze.ts';

const SR = 22050;
const PH_COLOR: Record<string, string> = { anticipation: '#8be9fd', buildup: '#5cf2e6', release: '#a78bfa', peak: '#ff9ec7', impact: '#ffc857', sustain: '#2bb3a3', dissipation: '#6b7a99' };

export interface RenderOpts { sr?: number; mix?: Mix; reverb?: ReverbMode; extra?: number; }
/** renders a plan offline: mono (default 22.05 kHz), through the real v2 bus and a 0.5 master gain like the game */
export async function renderPlan(voices: readonly Voice[], extra: number | RenderOpts = 0.25): Promise<Float32Array> {
  const o: RenderOpts = typeof extra === 'number' ? { extra } : extra, sr = o.sr ?? SR;
  const dur = planDuration(voices) + (o.extra ?? 0.25), ctx = new OfflineAudioContext(1, Math.ceil(dur * sr), sr);
  const master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  playVoices(ctx, makeBus(ctx, master, { mix: o.mix ?? MIXES['0'], reverb: o.reverb ?? 'long' }), voices, 0.01, [], 1e9); // no cap here: the cap is a live safety net, the render shows the plan itself
  return (await ctx.startRendering()).getChannelData(0).slice();
}
/** the same render for the current (legacy) Sfx methods, for level comparison */
async function renderLegacy(fn: (s: Sfx) => void, dur: number, sr = SR): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.ceil(dur * sr), sr), s = new Sfx();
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
    const r1 = levels(await renderPlan(s.raw(), { mix: MIXES.r1 }));
    out.push({ id: s.id, label: s.label, group: s.group, gain: PLAYER_GAIN[s.id] ?? 1, r1PeakDbFS: +r1.peakDb.toFixed(2), r1RmsDbFS: +r1.rmsDb.toFixed(2), durationS: +planDuration(vs).toFixed(3), voices: vs.length, oscillators: vs.reduce((n, v) => n + voiceCount(v), 0), peakConcurrent: peakVoices(vs),
      peakDbFS: +L.peakDb.toFixed(2), rmsDbFS: +L.rmsDb.toFixed(2), phases: Object.fromEntries(Object.entries(phaseSpans(vs)).map(([k, v]) => [k, [+v![0].toFixed(3), +v![1].toFixed(3)]])),
      wavBytes: wav.length, wav: b64(wav), png: drawPng(pcm, s.id, vs) });
  }
  const legacy: [string, (s: Sfx) => void, number][] = [['legacy_warn_light', (s) => s.warn(false), 0.5], ['legacy_warn_heavy', (s) => s.warn(true), 0.5], ['legacy_hit', (s) => s.hit(false), 0.3], ['legacy_hit_crit', (s) => s.hit(true), 0.4], ['legacy_perfect', (s) => s.perfect(), 0.9], ['legacy_skill', (s) => s.skill(), 0.8]];
  const leg: any[] = [];
  for (const [id, fn, d] of legacy) { const pcm = await renderLegacy(fn, d), L = levels(pcm); leg.push({ id, peakDbFS: +L.peakDb.toFixed(2), rmsDbFS: +L.rmsDb.toFixed(2) }); }
  return { sampleRate: SR, masterGain: 0.5, voiceCap: VOICE_CAP, defaultMeteor: DEFAULT_METEOR_VARIANT, sounds: out, legacy: leg };
}

// ---------- S2: overlap scenarios (warn + a player sound), rendered offline at 44.1 kHz ----------
const SC_SR = 44100, WARN_S = 0.37;
export type CfgId = 'none' | 'r1' | '0' | '1' | '2';
const CFGS: { id: CfgId; label: string; mix: Mix; duck: boolean }[] = [
  { id: 'none', label: 'round-1 levels, no duck', mix: MIXES.r1, duck: false },
  { id: 'r1', label: 'round-1 levels + round-1 duck (state at 12fd5b8)', mix: MIXES.r1, duck: true },
  { id: '0', label: 'warnmix 0 (default): turned-down player sounds + same duck', mix: MIXES['0'], duck: true },
  { id: '1', label: 'warnmix 1: + deeper duck (-9.1 dB)', mix: MIXES['1'], duck: true },
  { id: '2', label: 'warnmix 2: + 400 Hz carve -8 dB', mix: MIXES['2'], duck: true },
];
async function renderPlayer(vs: readonly Voice[], len: number, start: number, cfg: { mix: Mix; duck: boolean }, duckAt: number, teleMs: number): Promise<Float32Array> {
  const ctx = new OfflineAudioContext(1, Math.ceil(len * SC_SR), SC_SR), master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  const bus = makeBus(ctx, master, { mix: cfg.mix, reverb: 'long' }); if (cfg.duck) applyDuck(bus, duckAt, teleMs);
  playVoices(ctx, bus, vs, start, [], VOICE_CAP);
  return (await ctx.startRendering()).getChannelData(0).slice();
}
/** the legacy warn is not on the v2 bus (straight to master), so mix = warn + player exactly. The player's loudest moment is aligned to 0.1 s after the warn starts (worst case). */
export async function renderScenario(id: string, heavy: boolean, teleMs = 900) {
  const snd = SOUND_LIST.find((x) => x.id === id); if (!snd) throw new Error('unknown sound ' + id);
  const warnA = await renderLegacy((s) => s.warn(heavy), WARN_S + 0.1, SC_SR);
  const tp = peakIndex(await renderPlayer(snd.raw(), planDuration(snd.raw()) + 0.5, 0.01, CFGS[0], 0, 0)) / SC_SR - 0.01; // loudest moment of the round-1 sound (same alignment for every config)
  const pStart = tp > 0.1 ? 0.05 : 0.05 + 0.1 - tp, wStart = tp > 0.1 ? 0.05 + tp - 0.1 : 0.05, total = Math.max(pStart + planDuration(snd.raw()), wStart + WARN_S) + 0.8;
  const warn = new Float32Array(Math.ceil(total * SC_SR)); warn.set(warnA, Math.round(wStart * SC_SR));
  const a = Math.round(wStart * SC_SR), b = a + Math.round(WARN_S * SC_SR), band: [number, number] = heavy ? [200, 400] : [400, 700];
  const wL = levels(warn), cfgs: any[] = [];
  const solo = await renderPlayer(snd.raw(), total, pStart, CFGS[0], 0, 0);
  for (const c of CFGS) {
    const vs = c.mix.reduce ? snd.plan() : snd.raw(), player = await renderPlayer(vs, total, pStart, c, wStart, teleMs), mix = sumBuffers(warn, player);
    const L = levels(player), inWin = levels(player.subarray(a, b)), cl = warnClarity(warn, player, SC_SR, band[0], band[1], a, b);
    cfgs.push({ id: c.id, label: c.label, playerPeakDbFS: +L.peakDb.toFixed(2), playerRmsInWarnWindowDbFS: +inWin.rmsDb.toFixed(2), playerPeakInWarnWindowDbFS: +inWin.peakDb.toFixed(2),
      warnToPlayerBandDb: +cl.ratioDb.toFixed(2), warnToPlayerWorstFrameBandDb: +cl.worstFrameDb.toFixed(2), warnToPlayerWholeBandDb: +cl.wholeBandDb.toFixed(2), mixPeakDbFS: +levels(mix).peakDb.toFixed(2),
      des024Bands: [[440, 700], [170, 220]].map(([lo, hi]) => ({ hz: [lo, hi], ...warnClarity(warn, player, SC_SR, lo, hi, a, b) })),
      mixWav: b64(encodeWav(mix, SC_SR)), playerWav: b64(encodeWav(player, SC_SR)) });
  }
  return { id, heavy, teleMs, sr: SC_SR, warnStartS: +wStart.toFixed(3), playerStartS: +pStart.toFixed(3), playerLoudestAtS: +tp.toFixed(3), durationS: +total.toFixed(2), warnBandHz: band, warnPeakDbFS: +wL.peakDb.toFixed(2),
    warnWav: b64(encodeWav(warn, SC_SR)), soloWav: b64(encodeWav(solo, SC_SR)), configs: cfgs };
}

// ---------- S5: reverb variants (long 1.3 s Convolver / short 0.45 s / dry): level + offline render cost ----------
export async function renderReverbVariants() {
  const out: any[] = [];
  for (const s of SOUND_LIST) {
    const row: any = { id: s.id };
    for (const m of ['long', 'short', 'dry'] as ReverbMode[]) {
      const pcm = await renderPlan(s.plan(), { reverb: m }), L = levels(pcm);
      row[m] = { peakDbFS: +L.peakDb.toFixed(2), rmsDbFS: +L.rmsDb.toFixed(2), wav: b64(encodeWav(pcm, SR)) };
    }
    out.push(row);
  }
  return out;
}
/** CPU cost proxy: wall time of an OfflineAudioContext render of a busy scene (meteor A 10 impacts + ultimate + skill1 + atk3), 48 kHz stereo, per reverb mode */
export async function reverbBench(reps = 5) {
  const pl = (id: string) => SOUND_LIST.find((x) => x.id === id)!.plan();
  const scene: Voice[] = [...meteorPlan({ impacts: evenImpacts(10), variant: 'A' }), ...pl('ultimate'), ...pl('skill1').map((v) => ({ ...v, t: v.t + 2 })), ...pl('atk3').map((v) => ({ ...v, t: v.t + 3 }))];
  const dur = planDuration(scene) + 0.3, res: any = { sceneSeconds: +dur.toFixed(2), voices: scene.length, reps, userAgent: navigator.userAgent, modes: {} };
  const med = (x: number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)];
  for (const m of ['long', 'short', 'dry'] as ReverbMode[]) {
    const times: number[] = [], setup: number[] = [];
    for (let r = 0; r < reps + 1; r++) {
      const t0 = performance.now(), ctx = new OfflineAudioContext(2, Math.ceil(dur * 48000), 48000), master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
      const bus = makeBus(ctx, master, { mix: MIXES['0'], reverb: m }); const t1 = performance.now();
      playVoices(ctx, bus, scene, 0.01, [], 1e9); const t2 = performance.now(); await ctx.startRendering(); const t3 = performance.now();
      if (r > 0) { times.push(t3 - t2); setup.push(t1 - t0); } // r=0 is a warm-up
    }
    res.modes[m] = { renderMsMedian: +med(times).toFixed(1), renderMsAll: times.map((x) => +x.toFixed(1)), busSetupMsMedian: +med(setup).toFixed(2), realtimeFactor: +((dur * 1000) / med(times)).toFixed(1), convolverNodes: m === 'dry' ? 0 : 1, impulseSeconds: m === 'long' ? 1.3 : m === 'short' ? 0.45 : 0 };
  }
  return res;
}

export function openSfxLab(host: Sfx) {
  const v2 = new SfxV2(host);
  (window as any).__sfxLab = { renderAll, renderPlan, renderScenario, renderReverbVariants, reverbBench, v2, meteorPlan, evenImpacts };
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
  // S1/S2/S5 listening switches: warn mix (needs a reload, it picks the bus wiring), reverb (live), warn + player overlap
  const sw = document.createElement('div'); sw.style.cssText = 'margin:10px 0;padding:10px;border:1px solid #334;border-radius:8px'; root.append(sw);
  const curMix = mixFromQuery(location.search).id, curRev = reverbFromQuery(location.search);
  sw.append('warn mix: ');
  for (const [id, label] of [['r1', 'r1 (ระดับรอบ 1)'], ['0', '0 (ค่าเริ่มต้น: เสียงผู้เล่นเบาลง)'], ['1', '1 (+ duck ลึก)'], ['2', '2 (+ carve 400 Hz)']] as [string, string][]) {
    const b = btn((id === curMix ? '● ' : '') + label, () => { const u = new URL(location.href); u.searchParams.set('warnmix', id); location.href = u.toString(); }); sw.append(b);
  }
  sw.append(document.createElement('br'), 'reverb: ');
  const rsel = document.createElement('select'); rsel.style.cssText = css; for (const m of ['long', 'short', 'dry']) rsel.add(new Option(m === 'long' ? 'long 1.3 s (ค่าเริ่มต้น)' : m === 'short' ? 'short 0.45 s' : 'dry (ไม่มี reverb)', m)); rsel.value = curRev;
  rsel.onchange = () => { const c = host.ctx; if (!c || !host.master) { host.unlock(); } const c2 = host.ctx; if (c2 && host.master) makeBus(c2, host.master).setReverb(rsel.value as ReverbMode); };
  sw.append(rsel, document.createElement('br'), 'warn + เสียงผู้เล่นพร้อมกัน (จุดดังสุดของเสียงผู้เล่นตรงกับ 0.1 s หลัง warn, duck ตาม warn mix ปัจจุบัน): ');
  const overlap = async (id: string, heavy: boolean) => {
    const c = host.ctx, m = host.master; if (!c || !m) return; const snd = SOUND_LIST.find((x) => x.id === id)!, bus = makeBus(c, m), vs = bus.mix.reduce ? snd.plan() : snd.raw();
    const off = await renderPlan(vs, { mix: bus.mix }), tp = Math.max(0, peakIndex(off) / SR - 0.01), t = c.currentTime + 0.1, wAt = Math.max(t, t + tp - 0.1), pAt = wAt + 0.1 - tp;
    setTimeout(() => { host.warn(heavy); v2.duck(900); }, Math.max(0, (wAt - c.currentTime) * 1000)); playVoices(c, bus, vs, Math.max(c.currentTime + 0.01, pAt), [], VOICE_CAP, id);
  };
  for (const id of ['atk3', 'crit3', 'skill1', 'skill2', 'skill3', 'ultimate', 'meteorA', 'stun']) for (const heavy of [false, true]) sw.append(btn(`${id} + warn ${heavy ? 'หนัก' : 'เบา'}`, () => { void overlap(id, heavy); }));
  // S4: synthetic presentation events (the real producers live on other lanes): the same window events the VFX / boss presentation will fire
  const hk = document.createElement('div'); hk.style.cssText = 'margin:10px 0;padding:10px;border:1px solid #334;border-radius:8px'; root.append(hk); hk.append('hook สังเคราะห์ (synes-fx-phase / synes-bossfx-hook): ');
  const fx = (effect: string, phase: string) => () => dispatchEvent(new CustomEvent('synes-fx-phase', { detail: { effect, phase, tick: 0, x: 0, z: 0 } }));
  const bh = (hook: string) => () => dispatchEvent(new CustomEvent('synes-bossfx-hook', { detail: { hook, t: 0 } }));
  for (const [l, f] of [['ult anticipation', fx('ult', 'anticipation')], ['ult peak', fx('ult', 'peak')], ['skill2 meteor hook (fx=v2&sfx=v2)', fx('skill2', 'anticipation')], ['boss intro start', bh('onIntroStart')], ['boss intro peak', bh('onIntroPeak')], ['boss phase shift', bh('onPhaseShift')], ['victory start', bh('onVictoryStart')], ['victory peak', bh('onVictoryPeak')], ['boss stun crystal candidate', bh('onStunStart')]] as [string, () => void][]) hk.append(btn(l, f));
  // meteor timeline: N impacts, variant, with a moving phase bar
  const mt = document.createElement('div'); mt.style.cssText = 'margin:12px 0;padding:10px;border:1px solid #334;border-radius:8px'; root.append(mt);
  const sel = document.createElement('select'); for (const v of ['A', 'B', 'C']) sel.add(new Option(v === DEFAULT_METEOR_VARIANT ? `variant ${v} (หลัก)` : `variant ${v}`, v)); sel.style.cssText = css;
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
