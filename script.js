// ---------------------------
// State
// ---------------------------
const el = (id) => document.getElementById(id);

const UI = {
  timer: el("timer"),
  status: el("status"),
  start: el("start"),
  pause: el("pause"),
  reset: el("reset"),
  modeWork: el("mode-work"),
  modeBreak: el("mode-break"),
  workMin: el("work-min"),
  breakMin: el("break-min"),
  soundEnabled: el("sound-enabled"),
  saveSettings: el("save-settings"),
  sessionsToday: el("sessions-today"),
};

const LS_KEYS = {
  settings: "pomodoro_settings_v1",
  stats: "pomodoro_stats_v1",
};

let interval = null;
let mode = "work"; // 'work' | 'break'
let remaining = 25 * 60; // seconds

// ---------------------------
// Utils
// ---------------------------
function fmt(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function todayKey() {
  const d = new Date();
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

// tiny chime using Web Audio (no external files)
async function chime() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(880, audioCtx.currentTime);
    g.gain.setValueAtTime(0.001, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.2, audioCtx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.35);
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + 0.4);
  } catch (_) {}
}

// ---------------------------
// Settings & Stats
// ---------------------------
function loadSettings() {
  const s = JSON.parse(localStorage.getItem(LS_KEYS.settings) || "{}");
  const work = Number.isFinite(s.workMin) ? s.workMin : 25;
  const brk = Number.isFinite(s.breakMin) ? s.breakMin : 5;
  const sound = s.soundEnabled !== false; // default true

  UI.workMin.value = work;
  UI.breakMin.value = brk;
  UI.soundEnabled.checked = sound;

  return { workMin: work, breakMin: brk, soundEnabled: sound };
}

function saveSettings() {
  const settings = {
    workMin: clamp(parseInt(UI.workMin.value, 10), 1, 90),
    breakMin: clamp(parseInt(UI.breakMin.value, 10), 1, 60),
    soundEnabled: !!UI.soundEnabled.checked,
  };
  localStorage.setItem(LS_KEYS.settings, JSON.stringify(settings));
  applyMode(mode); // reset timer to new duration
}

function loadStats() {
  const stats = JSON.parse(localStorage.getItem(LS_KEYS.stats) || "{}");
  const key = todayKey();
  if (!stats[key]) stats[key] = { completed: 0 };
  UI.sessionsToday.textContent = stats[key].completed;
  return stats;
}

function incrementTodaySessions() {
  const stats = loadStats();
  const key = todayKey();
  stats[key].completed += 1;
  localStorage.setItem(LS_KEYS.stats, JSON.stringify(stats));
  UI.sessionsToday.textContent = stats[key].completed;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

// ---------------------------
// Timer core
// ---------------------------
let settings = loadSettings();
let stats = loadStats();

function applyMode(nextMode) {
  mode = nextMode;
  settings = loadSettings();
  remaining = (mode === "work" ? settings.workMin : settings.breakMin) * 60;
  UI.timer.textContent = fmt(remaining);
  UI.status.textContent = mode === "work" ? "Focus time" : "Break time";

  // aria-selected styling
  UI.modeWork.setAttribute("aria-selected", String(mode === "work"));
  UI.modeBreak.setAttribute("aria-selected", String(mode === "break"));
}

function tick() {
  remaining -= 1;
  UI.timer.textContent = fmt(remaining);
  if (remaining <= 0) {
    stop();
    UI.status.textContent = "Time's up!";
    if (settings.soundEnabled) chime();
    if (mode === "work") incrementTodaySessions();
  }
}

function start() {
  if (interval) return;
  UI.status.textContent = "Running…";
  interval = setInterval(tick, 1000);
}

function pause() {
  if (!interval) return;
  clearInterval(interval);
  interval = null;
  UI.status.textContent = "Paused";
}

function stop() {
  if (!interval) return;
  clearInterval(interval);
  interval = null;
}

// ---------------------------
// Event bindings
// ---------------------------
UI.start.addEventListener("click", start);
UI.pause.addEventListener("click", pause);
UI.reset.addEventListener("click", () => {
  pause();
  applyMode(mode);
});

UI.modeWork.addEventListener("click", () => {
  pause();
  applyMode("work");
});

UI.modeBreak.addEventListener("click", () => {
  pause();
  applyMode("break");
});

UI.saveSettings.addEventListener("click", () => {
  saveSettings();
  UI.status.textContent = "Settings saved";
});

// Init
applyMode("work");
