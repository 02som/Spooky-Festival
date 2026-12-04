// Optional adaptive soundtrack. Set SPOOKY_AUDIO_BASE in config.js for a separate host.
const base = (window.SPOOKY_AUDIO_BASE || './assets/audio').replace(/\/$/, '');
const names = ['peaceful','calm','warning','danger','witch'];
const tracks = new Map(names.map(name => {
  const audio = new Audio(); audio.loop = true; audio.preload = 'none'; audio.volume = 0;
  return [name, audio];
}));
const button = document.getElementById('soundToggle');
const label = document.getElementById('soundStatus');
let enabled = false, playing = false, unlocked = false, inspecting = false;
let desired = 'peaceful', active = null, candidate = null, since = 0, last = performance.now();
let failed = false;
const pending = new Set();
// Failure and crossfade handling: see .kiro/specs/preload-and-audio-resilience
const STALL_MS = 8000;        // a track that has not started by then counts as failed
const BROKEN_MS = 30000;      // how long a failed track is skipped
const STALE_PAUSE_MS = 3000;  // force-pause leftover tracks this long after a crossfade starts
const broken = new Map();     // track name -> time it may be tried again
const started = new Set();    // tracks whose play() has resolved
const stalls = new Map();     // track name -> stall timer id
let readyAt = 0;              // when the active track started playing (0 = not yet)
// iOS Safari ignores writes to volume, so fades cannot work there.
const canFade = (() => { try { const t = new Audio(); t.volume = .5; return t.volume === .5; } catch { return true; } })();
const usable = name => (broken.get(name) ?? 0) <= performance.now();
// Nearest usable track on the peaceful..witch intensity scale (ties go to the calmer one).
function pick(want) {
  const i = names.indexOf(want);
  return names.filter(usable).sort((a, b) => Math.abs(names.indexOf(a) - i) - Math.abs(names.indexOf(b) - i))[0] ?? null;
}
function display() {
  button.setAttribute('aria-pressed', String(enabled));
  button.textContent = enabled ? 'SOUND ON' : 'SOUND OFF';
  label.textContent = failed ? 'AUDIO UNAVAILABLE · RETRY' : !enabled ? 'CLICK TO ENABLE' : !playing ? 'PAUSED' : !readyAt && !started.size ? 'LOADING…' : desired.toUpperCase();
}
function halt(name) {
  clearTimeout(stalls.get(name)); stalls.delete(name);
  started.delete(name);
  tracks.get(name).pause();
}
// Marks one track unavailable and drops its request so a later retry hits the network again.
function fail(name) {
  halt(name);
  const a = tracks.get(name);
  a.removeAttribute('src'); a.load();
  pending.delete(name);
  broken.set(name, performance.now() + BROKEN_MS);
  sync();
}
function start(name) {
  const a = tracks.get(name);
  if (!a.paused || pending.has(name)) return;
  if (!a.getAttribute('src')) a.src = `${base}/${name}.mp3`;
  pending.add(name);
  stalls.set(name, setTimeout(() => fail(name), STALL_MS));
  a.play().then(() => {
    clearTimeout(stalls.get(name)); stalls.delete(name);
    if (!enabled || !playing || active !== name) { halt(name); return; }
    started.add(name); readyAt = performance.now(); display();
  }, err => {
    clearTimeout(stalls.get(name)); stalls.delete(name);
    if (err?.name !== 'AbortError') fail(name);   // AbortError comes from our own pause()
  }).finally(() => pending.delete(name));
}
function sync() {
  if (!enabled || !playing || !unlocked) {
    for (const name of tracks.keys()) halt(name);
    active = null; readyAt = 0;
  } else {
    const want = pick(desired);
    if (want === null) {                          // every track failed
      failed = true; enabled = false;
      for (const name of tracks.keys()) halt(name);
      active = null; readyAt = 0;
    } else if (active !== want) {
      active = want;
      readyAt = started.has(want) && !tracks.get(want).paused ? performance.now() : 0;
      start(active);
    }
  }
  display();
}
button.addEventListener('click', () => {
  enabled = !enabled; unlocked = true; failed = false; broken.clear(); sync();
});
// Audio must never break the animation: update() runs inside render(), and tick() stops
// scheduling frames if render() throws. Every entry point catches and logs instead.
export const soundtrack = {
  unlock() { unlocked = true; },
  setPlaying(value) {
    try { playing = value; sync(); } catch (e) { console.warn('audio setPlaying:', e); }
  },
  update(state) {
    try {
      playing = state.playing; inspecting = state.inspecting;
      const next = state.witch ? 'witch'
      : state.chasing ? 'danger'
      : !state.infected ? 'peaceful'
      : state.infected >= state.total / 2 ? 'warning'
      : 'calm';
      const now = performance.now();
      if (next !== candidate) { candidate = next; since = now; }
      if (next !== desired && (next === 'danger' || next === 'witch' || !playing || now - since >= 1200)) { desired = next; sync(); }
    } catch (e) { console.warn('audio update:', e); }
  }
};
function fade(now) {
  try {
    const dt = Math.min(100, now-last); last = now;
    const live = enabled && playing;
    const holding = live && active && !readyAt;   // incoming track has not started yet
    // The loudest outgoing track fades at the normal rate; any others fade 4x faster.
    let partner = null;
    for (const [name,a] of tracks) {
      if (name !== active && !a.paused && (!partner || a.volume > tracks.get(partner).volume)) partner = name;
    }
    for (const [name,a] of tracks) {
      const isActive = live && active === name;
      if (!isActive && !a.paused) {
        if (holding && a.volume > 0) continue;    // keep the old track playing until the new one starts
        if (readyAt && (now - readyAt > STALE_PAUSE_MS || !canFade)) { halt(name); continue; }
      }
      const target = isActive && readyAt ? (inspecting ? .07 : .20) : 0;
      const step = .20 * dt / 1500 * (isActive || name === partner ? 1 : 4);
      a.volume = Math.max(0,Math.min(1,a.volume + Math.sign(target-a.volume)*Math.min(step,Math.abs(target-a.volume))));
      if (!isActive && a.volume === 0 && !a.paused) halt(name);
    }
  } catch (e) { console.warn('audio fade:', e); }
  requestAnimationFrame(fade);
}
display(); requestAnimationFrame(fade);
