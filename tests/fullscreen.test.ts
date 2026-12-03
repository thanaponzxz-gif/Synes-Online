// Owner 2026-12-04 "ทำทั้งสองอย่าง": (1) a fullscreen on / off switch in the pause menu where the browser allows it (Android Chrome,
// desktop; never on iPhone, whose Safari / Chrome cannot put a page in fullscreen), (2) the game can be added to the iPhone home screen
// and then opens without the browser bars (web app manifest + Apple tags).
import { describe, it, expect, vi } from 'vitest';
import fs from 'node:fs';
import { fullscreenState, toggleFullscreen, heldOrientation, type FsDoc } from '../src/ui/fullscreen.ts';

const doc = (o: Partial<{ enabled: boolean; on: boolean; request: boolean }> = {}) => {
  const calls: string[] = [];
  const d: FsDoc & { calls: string[] } = {
    calls,
    fullscreenEnabled: o.enabled ?? true,
    fullscreenElement: o.on ? {} : null,
    documentElement: o.request === false ? {} : { requestFullscreen: vi.fn(async (opt?: { navigationUI?: string }) => { calls.push(`request:${opt?.navigationUI}`); }) },
    exitFullscreen: vi.fn(async () => { calls.push('exit'); }),
  };
  return d;
};

describe('fullscreen switch', () => {
  it('shows where the page can go fullscreen (Android Chrome, desktop) and says whether it is on', () => {
    expect(fullscreenState(doc(), false)).toEqual({ show: true, on: false });
    expect(fullscreenState(doc({ on: true }), false)).toEqual({ show: true, on: true });
  });
  it('is hidden on iPhone (no element fullscreen) and where fullscreen is blocked (some in-app browsers)', () => {
    expect(fullscreenState(doc({ request: false }), false).show).toBe(false);
    expect(fullscreenState(doc({ enabled: false }), false).show).toBe(false);
  });
  it('is hidden when the game runs as a home-screen web app (it has no browser bars already)', () => {
    expect(fullscreenState(doc(), true).show).toBe(false);
  });
  it('turns fullscreen on (hiding the navigation UI) and locks landscape; turns it off again', async () => {
    const d = doc(), lock = vi.fn(async () => {});
    await toggleFullscreen(d, { lock });
    expect(d.calls).toEqual(['request:hide']); expect(lock).toHaveBeenCalledWith('landscape');
    const d2 = doc({ on: true });
    await toggleFullscreen(d2, { lock });
    expect(d2.calls).toEqual(['exit']);
  });
  it('portrait play (2026-12-04): locks the way the phone is held, never forces landscape on a portrait screen', async () => {
    const d = doc(), lock = vi.fn(async () => {});
    await toggleFullscreen(d, { lock }, 'portrait');
    expect(d.calls).toEqual(['request:hide']); expect(lock).toHaveBeenCalledWith('portrait');
    expect(heldOrientation(390, 844)).toBe('portrait'); expect(heldOrientation(844, 390)).toBe('landscape'); expect(heldOrientation(600, 600)).toBe('landscape');
  });
  it('never throws when the browser refuses (no gesture, unsupported orientation lock)', async () => {
    const d = doc(); (d.documentElement as { requestFullscreen: () => Promise<void> }).requestFullscreen = async () => { throw new Error('denied'); };
    await expect(toggleFullscreen(d, { lock: async () => { throw new Error('no lock'); } })).resolves.toBeUndefined();
    await expect(toggleFullscreen(doc(), undefined)).resolves.toBeUndefined();
  });
});

describe('home-screen web app (iPhone: Safari > Share > Add to Home Screen)', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'));
  it('index.html links the manifest relatively (works at / and at a sub-path like /seyrin/) and has the Apple web-app tags', () => {
    expect(html).toMatch(/<link rel="manifest" href="\.\/manifest\.webmanifest">/);
    expect(html).toMatch(/<meta name="apple-mobile-web-app-capable" content="yes">/);
    expect(html).toMatch(/<meta name="mobile-web-app-capable" content="yes">/);
    expect(html).toMatch(/<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">/);
    expect(html).toMatch(/<meta name="apple-mobile-web-app-title" content="Synes">/);
    expect(html).toMatch(/viewport-fit=cover/);
    // the top-right HUD button (owner mockup 2026-12-04) and the pause-menu switch, both hidden until the page knows it can go fullscreen
    expect(html).toContain('<button id="btn-fullscreen" aria-label="เต็มจอ" aria-pressed="false" hidden></button><button id="btn-pause"');
    expect(html).toContain('<label id="row-fullscreen" hidden>');
  });
  it('the manifest opens the game fullscreen in landscape from the folder it was added from', () => {
    expect(manifest).toMatchObject({ name: 'Synes Online', short_name: 'Synes', start_url: './', scope: './', display: 'fullscreen', orientation: 'landscape' });
    for (const k of ['background_color', 'theme_color']) expect(manifest[k]).toMatch(/^#[0-9a-f]{6}$/i);
    // reserved warning colours never used for the app's chrome
    for (const k of ['background_color', 'theme_color']) expect(['#ff7a1a', '#ff3355']).not.toContain(manifest[k].toLowerCase());
  });
});
