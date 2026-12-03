// Rock shatter VFX: the same scripted stage-1 boss fight, sampled for draw calls / triangles (paste into a page opened with
// ?offline&seed=3&q=<tier>&autostart&qafreeze&party=0&ult=1&start=boss&player=knight[&rock=0]; returns the samples).
// The player stands 6.5 m in front of the boss, kept alive, casts skill 2 / skill 3 / ult on fixed ticks; the boss is forced through
// slam, sweep, charge and (phase 2) shard rain with world.bossNext. A frame is drawn and measured every 3 ticks.
// eslint-disable-next-line no-unused-vars
async function rockBurstFight() {
  await new Promise((r) => { const f = () => (window.__synes?.state === 'playing' ? r() : setTimeout(f, 200)); f(); });
  const S = window.__synes, w = S.world, v = S.view, b = w.boss, QA = window.__synesQA, out = [];
  const key = (code) => dispatchEvent(new KeyboardEvent('keydown', { code, key: code.slice(-1) }));
  const sample = (tag) => {
    v.renderer.info.reset(); v.renderer.info.autoReset = false; v.render(w, 1, 0);
    const i = v.renderer.info.render; out.push({ tick: w.tick, tag, calls: i.calls, tris: i.triangles, rb: window.__rockBurst ? window.__rockBurst.last() : null });
    v.renderer.info.autoReset = true;
  };
  let n = 0;
  const run = (ticks, tag) => { for (let i = 0; i < ticks; i++) { w.player.hp = w.player.maxHp; w.player.x = b.x; w.player.z = b.z + 6.5; w.player.fx = 0; w.player.fz = -1; QA.stepTicks(1, false); if (++n % 3 === 0) sample(tag); } };
  w.player.x = b.sx; w.player.z = b.sz + 6.5; QA.stepTicks(2);
  run(75, 'intro');
  for (const [move, phase2] of [['slam', false], ['sweep', false], ['charge', false], ['shard', true], ['slam', true]]) {
    if (phase2 && w.phase < 2) { b.hp = Math.floor(b.maxHp * 0.45); for (let k = 0; k < 600 && !(w.phase === 2 && b.state === 'approach'); k++) run(1, 'phase'); }
    for (let k = 0; k < 200 && (w.tele.some((t) => t.owner === b.id) || b.state !== 'approach'); k++) run(1, 'wait');
    w.bossNext = move; key('Digit2'); run(30, 'knot+' + move); key('Digit3'); run(30, 'field+' + move);
    for (let k = 0; k < 300 && w.tele.some((t) => t.owner === b.id); k++) run(1, move);
    key('Digit4'); run(45, 'ult+' + move);
  }
  const max = (k) => Math.max(...out.map((s) => s[k])), mean = (k) => +(out.reduce((a, s) => a + s[k], 0) / out.length).toFixed(1);
  return { ruleset: w.ruleset, tier: v.q.tier, samples: out.length, calls: { max: max('calls'), mean: mean('calls') }, tris: { max: max('tris'), mean: mean('tris') }, bursts: window.__rockBurst ? window.__rockBurst.total() : 0, lent: window.__rockBurst ? window.__rockBurst.pools().lent : 0, series: out.map((s) => [s.tick, s.calls, s.tris]) };
}
