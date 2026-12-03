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
function display() {
  button.setAttribute('aria-pressed', String(enabled));
  button.textContent = enabled ? 'SOUND ON' : 'SOUND OFF';
  label.textContent = failed ? 'AUDIO UNAVAILABLE · RETRY' : !enabled ? 'CLICK TO ENABLE' : !playing ? 'PAUSED' : desired.toUpperCase();
}
function start(name) {
  const a = tracks.get(name);
  if (!a.paused || pending.has(name)) return;
  if (!a.getAttribute('src')) a.src = `${base}/${name}.mp3`;
  pending.add(name);
  a.play().then(() => { if (!enabled || !playing || active !== name) a.pause(); }).catch(() => {
    if (enabled && playing && active === name) { failed = true; enabled = false; active = null; display(); }
  }).finally(() => pending.delete(name));
}
function sync() {
  if (!enabled || !playing || !unlocked) {
    for (const a of tracks.values()) a.pause();
    active = null;
  } else if (active !== desired) { active = desired; start(active); }
  display();
}
button.addEventListener('click', () => {
  enabled = !enabled; unlocked = true; failed = false; sync();
});
export const soundtrack = {
  unlock() { unlocked = true; },
  setPlaying(value) { playing = value; sync(); },
  update(state) {
    playing = state.playing; inspecting = state.inspecting;
    const next = state.witch ? 'witch'
    : state.chasing ? 'danger'
    : !state.infected ? 'peaceful'
    : state.infected >= state.total / 2 ? 'warning'
    : 'calm';
    const now = performance.now();
    if (next !== candidate) { candidate = next; since = now; }
    if (next !== desired && (next === 'danger' || next === 'witch' || !playing || now - since >= 1200)) { desired = next; sync(); }
  }
};
function fade(now) {
  const dt = Math.min(100, now-last); last = now;
  for (const [name,a] of tracks) {
    const target = enabled && playing && active === name ? (inspecting ? .07 : .20) : 0;
    const step = .20 * dt / 1500;
    a.volume = Math.max(0,Math.min(1,a.volume + Math.sign(target-a.volume)*Math.min(step,Math.abs(target-a.volume))));
    if (target === 0 && a.volume === 0 && !a.paused) a.pause();
  }
  requestAnimationFrame(fade);
}
display(); requestAnimationFrame(fade);
