/* =====================================================================
   ULTRON v4 // Executive AI Command Console (PWA Controller)
   Fixes:
   - Gemini API key sanitization + immediate save + real error diagnostics
   - Auto-discovery of working 2026/2027 Gemini models via GET /v1beta/models
   - Gemini 3.x & 2.5 compatible payloads (functionCall.id + no unsupported params)
   - Multi-model TTS chain (3.8 Flash-Lite TTS -> 3.8 Flash TTS -> 2.5 TTS -> System Voice)
   - Strictly hides ALL install buttons/modals once installed on Home Screen
   - Native mobile viewport height & keyboard auto-collapse via visualViewport
   - Service worker auto-update check so installed phones never stay stuck on stale cache
   ===================================================================== */

"use strict";

const APP_URL = "https://imrancirrusintl-hub.github.io/ultron-ai/";
const STORAGE_KEY = "ultron_obsidian_v4";
const INSTALLED_FLAG = "ultron_app_installed";

const MODEL_PRIORITY = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-flash-lite-latest",
  "gemini-flash-latest"
];

const TTS_MODEL_CHAIN = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
  "gemini-2.5-flash-preview-tts"
];

const DEFAULT_DATA = {
  config: {
    geminiKey: "",
    model: "auto",
    resolvedModel: "",
    discoveredModels: [],
    nickname: "boss",
    persona: "ultron",
    lang: "Hinglish",
    length: "short",
    customPrompt: "",
    city: "Karachi",
    waCC: "92",
    ytKey: "",
    ytChannel: "",
    ttsMode: "auto",
    voiceName: "Kore",
    sttLang: "en-IN",
    speechRate: 1.0,
    autoSpeak: true,
    sfx: true,
    compactCore: false,
    showTimestamps: true,
    theme: "obsidian"
  },
  instagram: {
    username: "",
    niche: "",
    goal: "",
    userId: "",
    accessToken: "",
    profileCache: null,
    postsCache: [],
    drafts: []
  },
  tasks: [
    { id: "t1", text: "Subah morning briefing check karna", done: false },
    { id: "t2", text: "AI & KEY tab mein Gemini API key verify karna", done: false },
    { id: "t3", text: "Instagram profile link karna", done: false }
  ],
  memories: [
    { id: "m1", text: "Prefers sharp, executive, short replies in Hinglish.", createdAt: new Date().toISOString() }
  ],
  contacts: {},
  history: []
};

function sanitizeKey(raw) {
  return String(raw || "").replace(/[\s"'`]+/g, "").trim();
}

// Safe storage with automatic migration from v3 / v2
const _memStore = {};
function loadState() {
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!raw) {
      const v3 = JSON.parse(localStorage.getItem("ultron_obsidian_v3") || "null");
      const v2 = JSON.parse(localStorage.getItem("ultron_standalone_v2") || "null");
      const prev = v3 || v2;
      if (prev) {
        raw = {
          config: Object.assign({}, DEFAULT_DATA.config, prev.config || {}, {
            model: "auto",
            resolvedModel: "",
            theme: (prev.config && prev.config.theme) || "obsidian"
          }),
          instagram: Object.assign({}, DEFAULT_DATA.instagram, prev.instagram || {}),
          tasks: Array.isArray(prev.tasks) ? prev.tasks : DEFAULT_DATA.tasks,
          memories: Array.isArray(prev.memories) ? prev.memories : DEFAULT_DATA.memories,
          contacts: prev.contacts || {},
          history: []
        };
      }
    }
  } catch {
    raw = _memStore[STORAGE_KEY] || null;
  }
  const merged = Object.assign({}, DEFAULT_DATA, raw || {});
  merged.config = Object.assign({}, DEFAULT_DATA.config, (raw && raw.config) || {});
  merged.config.geminiKey = sanitizeKey(merged.config.geminiKey);
  if (!Array.isArray(merged.config.discoveredModels)) merged.config.discoveredModels = [];
  merged.instagram = Object.assign({}, DEFAULT_DATA.instagram, (raw && raw.instagram) || {});
  if (!Array.isArray(merged.instagram.drafts)) merged.instagram.drafts = [];
  if (!Array.isArray(merged.instagram.postsCache)) merged.instagram.postsCache = [];
  if (!Array.isArray(merged.tasks)) merged.tasks = DEFAULT_DATA.tasks;
  if (!Array.isArray(merged.memories)) merged.memories = [];
  if (!merged.contacts || typeof merged.contacts !== "object") merged.contacts = {};
  if (!Array.isArray(merged.history)) merged.history = [];
  return merged;
}

const data = loadState();
function saveState() {
  _memStore[STORAGE_KEY] = data;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch {}
}

const PERSONAS = {
  ultron: "You are ULTRON, a sharp, composed, witty executive AI assistant. Speak with quiet authority.",
  jarvis: "You are JARVIS, a formal, refined, deeply competent AI butler and strategist.",
  strategist: "You are a direct, data-minded business and content strategist.",
  developer: "You are a senior software architect giving crisp, practical technical solutions.",
  coach: "You are a disciplined performance coach focused on high-leverage execution."
};

const WMO = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Frost fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Light snow", 73: "Snow",
  80: "Showers", 81: "Mod. showers", 82: "Heavy showers", 95: "Thunderstorm"
};

const $ = (id) => document.getElementById(id);

const rt = {
  mode: "idle",
  wakeEnabled: false,
  wakePaused: false,
  recording: false,
  pttRec: null,
  wakeRec: null,
  audioCtx: null,
  analyser: null,
  analyserBins: null,
  activeAudio: null,
  timers: [],
  deferredInstall: null,
  coreEnergy: 0,
  corePhase: 0
};

// ---------------- Installed App Detection ----------------
function isStandaloneMode() {
  const mq = (q) => { try { return window.matchMedia(q).matches; } catch { return false; } };
  const params = new URLSearchParams(location.search);
  return (
    mq("(display-mode: standalone)") ||
    mq("(display-mode: minimal-ui)") ||
    mq("(display-mode: fullscreen)") ||
    window.navigator.standalone === true ||
    (document.referrer && document.referrer.startsWith("android-app://")) ||
    params.get("source") === "pwa"
  );
}

function isInstalledApp() {
  if (isStandaloneMode()) return true;
  try { return localStorage.getItem(INSTALLED_FLAG) === "1"; } catch { return false; }
}

function syncInstalledUI() {
  const installed = isInstalledApp();
  document.body.classList.toggle("is-installed", installed);
  if (installed) {
    $("install-modal")?.classList.add("hidden");
  }
}

try {
  window.matchMedia("(display-mode: standalone)").addEventListener("change", (e) => {
    if (e.matches) {
      try { localStorage.setItem(INSTALLED_FLAG, "1"); } catch {}
    }
    syncInstalledUI();
  });
} catch {}

// ---------------- Native Viewport Height & Keyboard Collapse ----------------
let _baseHeight = window.innerHeight;
function syncViewport() {
  const vv = window.visualViewport;
  const h = vv ? vv.height : window.innerHeight;
  if (h > _baseHeight) _baseHeight = h;
  document.documentElement.style.setProperty("--app-h", `${Math.round(h)}px`);
  const activeTag = document.activeElement?.tagName;
  const typing = activeTag === "INPUT" || activeTag === "TEXTAREA";
  const drawerOpen = !$("drawer").classList.contains("hidden");
  const kbOpen = typing && !drawerOpen && (_baseHeight - h > 130 || h < 520);
  document.body.classList.toggle("kb-open", kbOpen);
}
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", syncViewport);
  window.visualViewport.addEventListener("scroll", syncViewport);
}
window.addEventListener("resize", syncViewport);
document.addEventListener("focusin", () => setTimeout(syncViewport, 80));
document.addEventListener("focusout", () => setTimeout(syncViewport, 120));

// ---------------- Utility ----------------
function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;")
    .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function toast(msg, ms = 2600) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add("hidden"), ms);
}

function showDiag(id, kind, text) {
  const el = $(id);
  if (!el) return;
  el.className = "diag-box " + kind;
  el.textContent = text;
}

function cue(freq = 560, dur = 0.05) {
  if (!data.config.sfx) return;
  try {
    if (!rt.audioCtx) rt.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (rt.audioCtx.state === "suspended") rt.audioCtx.resume();
    const osc = rt.audioCtx.createOscillator();
    const gain = rt.audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.028, rt.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, rt.audioCtx.currentTime + dur);
    osc.connect(gain); gain.connect(rt.audioCtx.destination);
    osc.start(); osc.stop(rt.audioCtx.currentTime + dur);
  } catch {}
}

function normalizeHandle(raw) {
  return String(raw || "").trim().replace(/^@+/, "").replace(/[^a-zA-Z0-9._]/g, "");
}

function activeModelLabel() {
  const m = data.config.model === "auto"
    ? (data.config.resolvedModel || "AUTO")
    : data.config.model;
  return m.toUpperCase();
}

function setMode(mode, label) {
  rt.mode = mode;
  document.body.dataset.state = mode;
  const nick = (data.config.nickname || "boss").toUpperCase();
  const stateMap = { idle: "READY", listening: "LISTEN", thinking: "THINK", speaking: "SPEAK", error: "ALERT" };
  const statusMap = {
    idle: rt.wakeEnabled ? "WAKE ACTIVE · SAY 'HEY ULTRON'" : "STANDBY · TAP SPEAK OR TYPE",
    listening: `LISTENING · BOLIYE ${nick}`,
    thinking: "PROCESSING REQUEST...",
    speaking: `SPEAKING · ${data.config.voiceName.toUpperCase()}`,
    error: "ERROR · CHECK CONFIG"
  };
  $("hdr-state").textContent = stateMap[mode] || "READY";
  $("core-status").textContent = label || statusMap[mode] || "STANDBY";
}

function applyUI() {
  syncInstalledUI();
  const c = data.config;
  const ig = data.instagram;
  document.body.dataset.theme = c.theme || "obsidian";
  document.body.classList.toggle("compact-core", !!c.compactCore);
  document.body.classList.toggle("hide-timestamps", !c.showTimestamps);
  document.querySelectorAll(".theme-opt").forEach((b) => {
    b.classList.toggle("active", b.dataset.pickTheme === (c.theme || "obsidian"));
  });

  const bgVal = getComputedStyle(document.body).getPropertyValue("--bg").trim() || "#07080b";
  const mt = document.querySelector('meta[name="theme-color"]');
  if (mt) mt.setAttribute("content", bgVal);

  $("hdr-sub").textContent = `${activeModelLabel()} · ${c.voiceName.toUpperCase()}`;
  $("key-banner").classList.toggle("hidden", !!c.geminiKey);

  $("tel-key").textContent = c.geminiKey ? "READY" : "OFF";
  $("tel-key").style.color = c.geminiKey ? "var(--green)" : "var(--amber)";

  const hasIgApi = !!(ig.accessToken && ig.userId);
  const igHandle = normalizeHandle(ig.username || (ig.profileCache && ig.profileCache.username));
  $("tel-ig").textContent = hasIgApi ? "API LIVE" : igHandle ? "@" + igHandle.slice(0, 14) : "UNLINKED";
  $("tel-ig").style.color = hasIgApi ? "var(--green)" : igHandle ? "var(--text)" : "var(--muted)";

  $("tel-tasks").textContent = String(data.tasks.filter((t) => !t.done).length);
  $("tel-mem").textContent = String(data.memories.length);

  const bk = $("badge-key");
  bk.textContent = c.geminiKey ? "SAVED" : "MISSING";
  bk.className = "badge" + (c.geminiKey ? " ok" : "");

  const bi = $("badge-ig");
  bi.textContent = igHandle ? "@" + igHandle : "UNLINKED";
  bi.className = "badge" + (igHandle ? " ok" : "");

  const ba = $("badge-ig-api");
  ba.textContent = hasIgApi ? "CONNECTED" : "API OFF";
  ba.className = "badge" + (hasIgApi ? " ok" : "");

  $("btn-audio").classList.toggle("active", !!c.autoSpeak);
  $("btn-audio").setAttribute("aria-pressed", String(!!c.autoSpeak));
  $("audio-lbl").textContent = c.autoSpeak ? "AUDIO ON" : "MUTED";
}

function populateModelSelect() {
  const sel = $("opt-model");
  const cur = data.config.model || "auto";
  const base = [
    { id: "auto", label: data.config.resolvedModel ? `Auto (${data.config.resolvedModel})` : "Auto (Best Available)" },
    { id: "gemini-3.5-flash-lite", label: "gemini-3.5-flash-lite" },
    { id: "gemini-3.8-flash", label: "gemini-3.8-flash" },
    { id: "gemini-2.5-flash-lite", label: "gemini-2.5-flash-lite" },
    { id: "gemini-2.5-flash", label: "gemini-2.5-flash" }
  ];
  const seen = new Set(base.map((x) => x.id));
  for (const m of data.config.discoveredModels || []) {
    if (!seen.has(m)) {
      base.push({ id: m, label: m });
      seen.add(m);
    }
  }
  sel.innerHTML = base.map((o) => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join("");
  sel.value = seen.has(cur) ? cur : "auto";
}

// =====================================================================
// Gemini Model Discovery & Friendly Diagnostics
// =====================================================================
function explainGeminiError(status, rawMsg) {
  const m = String(rawMsg || "");
  const low = m.toLowerCase();
  if (status === 400 && (low.includes("api key") || low.includes("api_key_invalid"))) {
    return "Key galat hai — Google AI Studio se poori key dobara copy karein (start 'AIza' se hota hai).";
  }
  if (status === 403 || low.includes("permission") || low.includes("blocked") || low.includes("location")) {
    return `Access error (${status}): ${m || "Is key pe Gemini API disabled ya region restricted ho sakti hai. Naya AI Studio project banakar key try karein."}`;
  }
  if (status === 404 || low.includes("not found") || low.includes("deprecated")) {
    return `Model available nahi (${m}). Auto model mode isay khud switch kar dega.`;
  }
  if (status === 429 || low.includes("quota") || low.includes("rate")) {
    return "Quota / speed limit hit hui — 30 second baad try karein ya Flash-Lite model select karein.";
  }
  if (low.includes("failed to fetch") || low.includes("networkerror")) {
    return "Internet/adblock ne request block ki. Network check karke retry karein.";
  }
  return m || `Error HTTP ${status}`;
}

async function discoverModels(apiKey) {
  const key = sanitizeKey(apiKey);
  if (!key) throw new Error("API key empty hai.");
  const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`);
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(explainGeminiError(resp.status, json.error?.message || `HTTP ${resp.status}`));
    err.status = resp.status;
    throw err;
  }
  const all = (json.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
    .map((m) => String(m.name || "").replace(/^models\//, ""))
    .filter((id) => id.startsWith("gemini-") && !id.includes("tts") && !id.includes("image") && !id.includes("embedding") && !id.includes("aqa") && !id.includes("veo"));

  // Pick best available Flash model first
  let best = MODEL_PRIORITY.find((p) => all.includes(p));
  if (!best) best = all.find((id) => id.includes("flash-lite")) || all.find((id) => id.includes("flash")) || all[0] || "gemini-3.5-flash-lite";

  data.config.discoveredModels = all.slice(0, 12);
  data.config.resolvedModel = best;
  saveState();
  populateModelSelect();
  return { best, all };
}

// =====================================================================
// Precision Canvas Harmonic Acoustic Core
// =====================================================================
const canvas = $("core-canvas");
const ctx = canvas.getContext("2d");

function getThemeColors() {
  const s = getComputedStyle(document.body);
  return {
    accent: s.getPropertyValue("--accent").trim() || "#e2e8f0",
    accentRgb: s.getPropertyValue("--accent-rgb").trim() || "226, 232, 240",
    signal: s.getPropertyValue("--signal").trim() || "#3b82f6"
  };
}

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawCore() {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width;
  const h = rect.height;
  if (w > 0 && h > 0) {
    const cx = w / 2, cy = h / 2;
    const R = Math.min(w, h) * 0.45;
    const col = getThemeColors();
    const active = rt.mode === "listening" || rt.mode === "speaking";
    rt.corePhase += rt.mode === "thinking" ? 0.055 : active ? 0.045 : 0.014;

    let target = 0.05;
    if (rt.analyser && rt.analyserBins && rt.mode === "speaking") {
      rt.analyser.getByteFrequencyData(rt.analyserBins);
      let s = 0; for (let i = 0; i < rt.analyserBins.length; i++) s += rt.analyserBins[i];
      target = Math.min(1, (s / rt.analyserBins.length) / 135);
    } else if (rt.mode === "speaking") target = 0.35 + Math.abs(Math.sin(rt.corePhase * 3.1)) * 0.45;
    else if (rt.mode === "listening") target = 0.3 + Math.abs(Math.sin(rt.corePhase * 2.6)) * 0.3;
    else if (rt.mode === "thinking") target = 0.16;
    rt.coreEnergy += (target - rt.coreEnergy) * 0.2;

    ctx.clearRect(0, 0, w, h);

    // Matte instrument plate
    const g = ctx.createRadialGradient(cx, cy - R * 0.2, R * 0.08, cx, cy, R);
    g.addColorStop(0, "#171b24");
    g.addColorStop(1, "#090b10");
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${col.accentRgb}, 0.2)`; ctx.stroke();

    // Degree ticks
    const tickCount = w < 90 ? 36 : 60;
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2 - Math.PI / 2;
      const major = i % (w < 90 ? 6 : 5) === 0;
      const r1 = R * (major ? 0.84 : 0.89);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95);
      ctx.strokeStyle = major ? `rgba(${col.accentRgb}, 0.45)` : `rgba(${col.accentRgb}, 0.14)`;
      ctx.lineWidth = major ? 1.1 : 0.7;
      ctx.stroke();
    }

    const stroke = rt.mode === "thinking" ? "#eab308" : rt.mode === "error" ? "#ef4444" : rt.mode === "listening" ? col.signal : col.accent;

    ctx.save(); ctx.translate(cx, cy);
    ctx.rotate(rt.mode === "thinking" ? rt.corePhase * 2.2 : rt.corePhase * 0.38);
    ctx.lineWidth = 1.5; ctx.strokeStyle = stroke;
    const segs = rt.mode === "thinking" ? 3 : 4;
    for (let s = 0; s < segs; s++) {
      const start = (s / segs) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(0, 0, R * 0.78, start, start + (rt.mode === "thinking" ? 0.42 : 0.28) * (Math.PI * 2 / segs));
      ctx.stroke();
    }
    ctx.restore();

    // Symmetrical frequency bars
    const bars = w < 90 ? 11 : 15;
    const span = R * 0.86;
    const maxH = R * (0.48 + rt.coreEnergy * 0.36);
    for (let i = 0; i < bars; i++) {
      const n = (i / (bars - 1)) * 2 - 1;
      const env = Math.max(0.1, Math.pow(1 - Math.abs(n), 1.4));
      let amp = env * (0.28 + Math.sin(rt.corePhase * 2.6 + i * 0.6) * 0.1);
      if (rt.analyser && rt.analyserBins && rt.mode === "speaking") {
        amp = env * (0.22 + (rt.analyserBins[Math.floor(Math.abs(n) * rt.analyserBins.length * 0.55)] / 255) * 1.15);
      } else if (active) {
        amp = env * (0.36 + Math.abs(Math.sin(rt.corePhase * 4.2 + i * 0.65)) * 0.8);
      } else if (rt.mode === "thinking") {
        amp = env * (0.22 + Math.abs(Math.sin(rt.corePhase * 5 - i * 0.5)) * 0.45);
      }
      const bh = Math.max(3, amp * maxH);
      const x = cx + n * (span / 2);
      ctx.beginPath(); ctx.moveTo(x, cy - bh / 2); ctx.lineTo(x, cy + bh / 2);
      ctx.lineWidth = w < 90 ? 1.8 : 2;
      ctx.lineCap = "round";
      ctx.strokeStyle = Math.abs(n) < 0.35 ? stroke : `rgba(${col.accentRgb}, ${0.42 + env * 0.45})`;
      ctx.stroke();
    }
  }
  requestAnimationFrame(drawCore);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
requestAnimationFrame(drawCore);

// ---------------- Voice Synthesis (Multi-model Gemini TTS -> System Fallback) ----------------
function stopSpeaking() {
  if (rt.activeAudio) { try { rt.activeAudio.pause(); } catch {} rt.activeAudio = null; }
  rt.analyser = null; rt.analyserBins = null;
  try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch {}
}

function cleanSpeech(text) {
  return String(text || "").replace(/https?:\/\/\S+/g, "").replace(/[*_`#>~|]/g, "").replace(/\s+/g, " ").trim().slice(0, 720);
}

function pcmBase64ToWavUrl(b64, sampleRate = 24000) {
  const bin = atob(b64);
  const len = bin.length;
  const buf = new ArrayBuffer(44 + len);
  const v = new DataView(buf);
  const str = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, "RIFF"); v.setUint32(4, 36 + len, true); str(8, "WAVE");
  str(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true);
  v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, len, true);
  for (let i = 0; i < len; i++) v.setUint8(44 + i, bin.charCodeAt(i));
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

function speakBrowser(text, onDone) {
  if (!("speechSynthesis" in window)) { onDone?.(); return; }
  const u = new SpeechSynthesisUtterance(cleanSpeech(text));
  u.lang = data.config.sttLang || "en-IN";
  u.rate = Number(data.config.speechRate) || 1.0;
  u.onstart = () => setMode("speaking", "SPEAKING · SYSTEM VOICE");
  u.onend = u.onerror = () => onDone?.();
  window.speechSynthesis.speak(u);
}

async function speakText(text, forceVoice, onDone) {
  if (!data.config.autoSpeak && !forceVoice) { onDone?.(); return; }
  stopSpeaking();
  const clean = cleanSpeech(text);
  if (!clean) { onDone?.(); return; }

  const mode = data.config.ttsMode || "auto";
  const key = sanitizeKey(data.config.geminiKey);
  if (mode === "browser" || !key) {
    if (mode === "gemini" && !key) { toast("Gemini TTS ke liye API key add karein."); onDone?.(); return; }
    speakBrowser(clean, onDone);
    return;
  }

  const vName = forceVoice || data.config.voiceName || "Kore";
  for (const ttsModel of TTS_MODEL_CHAIN) {
    try {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Speak naturally in a clear ${data.config.lang} tone: ${clean}` }] }],
          generationConfig: {
            responseModalities: ["AUDIO"],
            speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: vName } } }
          }
        })
      });
      if (!resp.ok) continue;
      const json = await resp.json();
      const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (!part) continue;
      const rateMatch = String(part.inlineData.mimeType || "").match(/rate=(\d+)/);
      const wavUrl = pcmBase64ToWavUrl(part.inlineData.data, rateMatch ? Number(rateMatch[1]) : 24000);
      const audio = new Audio(wavUrl);
      audio.playbackRate = Number(data.config.speechRate) || 1.0;
      rt.activeAudio = audio;
      try {
        if (!rt.audioCtx) rt.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (rt.audioCtx.state === "suspended") rt.audioCtx.resume();
        const src = rt.audioCtx.createMediaElementSource(audio);
        const analyser = rt.audioCtx.createAnalyser(); analyser.fftSize = 64;
        src.connect(analyser); analyser.connect(rt.audioCtx.destination);
        rt.analyser = analyser; rt.analyserBins = new Uint8Array(analyser.frequencyBinCount);
      } catch {}
      audio.onplay = () => setMode("speaking", `SPEAKING · ${vName.toUpperCase()}`);
      audio.onended = () => { rt.analyser = null; URL.revokeObjectURL(wavUrl); rt.activeAudio = null; onDone?.(); };
      audio.onerror = () => { rt.analyser = null; rt.activeAudio = null; speakBrowser(clean, onDone); };
      await audio.play();
      return;
    } catch {}
  }

  if (mode === "gemini") { toast("Gemini TTS unavailable — System Voice use karein."); onDone?.(); }
  else speakBrowser(clean, onDone);
}

// =====================================================================
// Tools (Weather, Markets, YouTube, Instagram, WhatsApp, Memory, Tasks, Timers)
// =====================================================================
async function toolWeather(city) {
  const target = (city || data.config.city || "Karachi").trim();
  const gResp = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(target)}&count=1&format=json`);
  const gJson = await gResp.json();
  if (!gJson.results?.length) return { ok: false, error: `City "${target}" nahi mili.` };
  const loc = gJson.results[0];
  const wResp = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`);
  const cur = (await wResp.json()).current || {};
  return {
    ok: true, city: loc.name, country: loc.country || "",
    temp: cur.temperature_2m, feels: cur.apparent_temperature,
    humidity: cur.relative_humidity_2m, wind: cur.wind_speed_10m,
    condition: WMO[cur.weather_code] || "Mixed"
  };
}

async function toolCrypto(ids = "bitcoin,ethereum,solana") {
  const resp = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`);
  if (!resp.ok) throw new Error("Market feed unavailable");
  return { ok: true, coins: await resp.json() };
}

async function toolYouTube(channelInput) {
  const key = sanitizeKey(data.config.ytKey);
  const target = (channelInput || data.config.ytChannel || "").trim();
  if (!key || !target) return { ok: false, error: "CONFIG → VOICE & UI mein YouTube API key aur @handle add karein." };
  const param = target.startsWith("@") ? `forHandle=${encodeURIComponent(target)}` : `id=${encodeURIComponent(target)}`;
  const resp = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&${param}&key=${encodeURIComponent(key)}`);
  const json = await resp.json();
  const ch = json.items?.[0];
  if (!ch) return { ok: false, error: json.error?.message || `Channel "${target}" nahi mila.` };
  return { ok: true, title: ch.snippet?.title || target, handle: ch.snippet?.customUrl || "", subs: Number(ch.statistics?.subscriberCount || 0), views: Number(ch.statistics?.viewCount || 0), videos: Number(ch.statistics?.videoCount || 0) };
}

async function toolInstagramStats() {
  const ig = data.instagram;
  const handle = normalizeHandle(ig.username);
  if (!ig.accessToken || !ig.userId) {
    if (handle) return { ok: true, mode: "profile_only", username: handle, niche: ig.niche || "", goal: ig.goal || "", url: `https://www.instagram.com/${handle}/`, note: "Live followers ke liye Meta Access Token optional hai." };
    return { ok: false, error: "INSTAGRAM tab mein @username ya Meta Access Token connect karein." };
  }
  const uid = encodeURIComponent(ig.userId.trim());
  const tok = encodeURIComponent(ig.accessToken.trim());
  let lastErr = "Instagram API error";
  for (const url of [
    `https://graph.instagram.com/v21.0/${uid}?fields=id,username,name,account_type,biography,followers_count,follows_count,media_count,profile_picture_url&access_token=${tok}`,
    `https://graph.facebook.com/v21.0/${uid}?fields=id,username,name,biography,followers_count,follows_count,media_count,profile_picture_url&access_token=${tok}`
  ]) {
    try {
      const resp = await fetch(url);
      const json = await resp.json();
      if (resp.ok && json.username) {
        ig.profileCache = json; ig.username = json.username; saveState(); applyUI();
        return {
          ok: true, mode: "live_api", username: json.username, name: json.name || json.username,
          biography: json.biography || "", followers: Number(json.followers_count || 0),
          following: Number(json.follows_count || 0), posts: Number(json.media_count || 0),
          avatar: json.profile_picture_url || "", url: `https://www.instagram.com/${json.username}/`
        };
      }
      lastErr = json.error?.message || lastErr;
    } catch (e) { lastErr = e.message; }
  }
  return { ok: false, error: lastErr };
}

async function toolInstagramPosts(limit = 5) {
  const ig = data.instagram;
  if (!ig.accessToken || !ig.userId) return { ok: false, error: "Recent posts ke liye Meta Access Token add karein." };
  const uid = encodeURIComponent(ig.userId.trim()), tok = encodeURIComponent(ig.accessToken.trim());
  const n = Math.max(1, Math.min(10, Number(limit) || 5));
  let lastErr = "Could not load posts";
  for (const url of [
    `https://graph.instagram.com/v21.0/${uid}/media?fields=id,caption,media_type,like_count,comments_count,timestamp,permalink&limit=${n}&access_token=${tok}`,
    `https://graph.facebook.com/v21.0/${uid}/media?fields=id,caption,media_type,like_count,comments_count,timestamp,permalink&limit=${n}&access_token=${tok}`
  ]) {
    try {
      const resp = await fetch(url);
      const json = await resp.json();
      if (resp.ok && Array.isArray(json.data)) { ig.postsCache = json.data; saveState(); return { ok: true, count: json.data.length, posts: json.data }; }
      lastErr = json.error?.message || lastErr;
    } catch (e) { lastErr = e.message; }
  }
  return { ok: false, error: lastErr };
}

function toolWhatsApp(recipient, message) {
  let digits = String(recipient || "").replace(/\D/g, "");
  if (digits.length < 7) {
    const low = String(recipient || "").trim().toLowerCase();
    const hit = Object.entries(data.contacts).find(([k]) => k.toLowerCase() === low || k.toLowerCase().includes(low));
    if (hit) digits = String(hit[1]).replace(/\D/g, "");
  }
  if (digits.length < 7) return { ok: false, error: `"${recipient}" ka number nahi mila — DATA tab mein save karein.` };
  const cc = data.config.waCC || "92";
  if (digits.startsWith("0")) digits = cc + digits.slice(1);
  else if (digits.length === 10) digits = cc + digits;
  const msg = String(message || "Assalam o alaikum").trim();
  return { ok: true, phone: digits, message: msg, url: `https://wa.me/${digits}?text=${encodeURIComponent(msg)}` };
}

function addMemory(text) {
  const clean = String(text || "").trim();
  if (!clean) return { ok: false };
  if (!data.memories.some((m) => m.text.toLowerCase() === clean.toLowerCase())) {
    data.memories.push({ id: "m_" + Date.now().toString(36), text: clean, createdAt: new Date().toISOString() });
    saveState(); applyUI();
  }
  return { ok: true, text: clean };
}

function addTask(text) {
  const clean = String(text || "").trim();
  if (!clean) return { ok: false };
  data.tasks.unshift({ id: "t_" + Date.now().toString(36), text: clean, done: false });
  saveState(); applyUI();
  return { ok: true, text: clean };
}

function saveIgDraft(title, body) {
  const clean = String(body || "").trim();
  if (!clean) return { ok: false };
  data.instagram.drafts.unshift({ id: "d_" + Date.now().toString(36), title: title || "Draft", body: clean, ts: new Date().toISOString() });
  data.instagram.drafts = data.instagram.drafts.slice(0, 15);
  saveState();
  return { ok: true };
}

function addTimer(seconds, label = "Timer") {
  rt.timers.push({ id: "tm_" + Date.now().toString(36), label, endAt: Date.now() + seconds * 1000 });
  renderTimers(); cue(740, 0.08);
  return { ok: true, seconds, label };
}

function renderTimers() {
  const bar = $("timers-bar");
  if (!rt.timers.length) { bar.classList.add("hidden"); bar.innerHTML = ""; return; }
  bar.classList.remove("hidden");
  bar.innerHTML = rt.timers.map((t) => {
    const left = Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000));
    return `<span class="timer-tag">${esc(t.label)} · ${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}</span>`;
  }).join("");
}

setInterval(() => {
  if (!rt.timers.length) return;
  const done = rt.timers.filter((t) => t.endAt <= Date.now());
  if (done.length) {
    rt.timers = rt.timers.filter((t) => t.endAt > Date.now());
    done.forEach((t) => {
      cue(880, 0.12); setTimeout(() => cue(1040, 0.14), 160);
      const msg = `${data.config.nickname || "Boss"}, timer "${t.label}" complete ho gaya.`;
      appendMessage("ultron", msg);
      speakText(msg, null, () => resumeWake());
    });
  }
  renderTimers();
}, 1000);

// =====================================================================
// Gemini REST Brain (Gemini 3.x & 2.5 Compatible + Auto-Fallback)
// =====================================================================
const GEMINI_TOOLS = [{
  functionDeclarations: [
    { name: "get_weather", description: "Get live current weather for a city", parameters: { type: "OBJECT", properties: { city: { type: "STRING" } } } },
    { name: "get_crypto_prices", description: "Get live crypto prices in USD (bitcoin, ethereum, solana)", parameters: { type: "OBJECT", properties: { ids: { type: "STRING" } } } },
    { name: "get_youtube_stats", description: "Get YouTube channel stats", parameters: { type: "OBJECT", properties: { channel: { type: "STRING" } } } },
    { name: "get_instagram_stats", description: "Get linked Instagram profile info and live follower/post counts", parameters: { type: "OBJECT", properties: {} } },
    { name: "get_instagram_recent_posts", description: "Get recent Instagram posts with likes and comments count", parameters: { type: "OBJECT", properties: { limit: { type: "INTEGER" } } } },
    { name: "save_instagram_draft", description: "Save an Instagram caption, reel script, bio, or DM draft", parameters: { type: "OBJECT", properties: { title: { type: "STRING" }, body: { type: "STRING" } }, required: ["title", "body"] } },
    { name: "create_whatsapp_link", description: "Create a clickable wa.me WhatsApp chat link", parameters: { type: "OBJECT", properties: { recipient: { type: "STRING" }, message: { type: "STRING" } }, required: ["recipient", "message"] } },
    { name: "remember_fact", description: "Save a personal fact into memory", parameters: { type: "OBJECT", properties: { fact: { type: "STRING" } }, required: ["fact"] } },
    { name: "add_task", description: "Add a task item to the checklist", parameters: { type: "OBJECT", properties: { text: { type: "STRING" } }, required: ["text"] } },
    { name: "set_timer", description: "Set a countdown timer in seconds", parameters: { type: "OBJECT", properties: { seconds: { type: "INTEGER" }, label: { type: "STRING" } }, required: ["seconds"] } }
  ]
}];

function buildSystemPrompt() {
  const c = data.config, ig = data.instagram;
  const persona = PERSONAS[c.persona] || PERSONAS.ultron;
  const lenRule = c.length === "short" ? "Keep answers crisp (1-3 short sentences) suitable for voice."
    : c.length === "medium" ? "Keep answers clear (3-5 sentences)."
    : "Give thorough, clear responses.";
  const memText = data.memories.map((m) => `- ${m.text}`).join("\n") || "None";
  const taskText = data.tasks.filter((t) => !t.done).map((t) => `- ${t.text}`).join("\n") || "None";
  const contactText = Object.entries(data.contacts).map(([k, v]) => `${k}: ${v}`).join(", ") || "None";
  const igText = ig.username
    ? `@${normalizeHandle(ig.username)} (Niche: ${ig.niche || "General"}, Goal: ${ig.goal || "Growth"}, API: ${ig.accessToken ? "Live" : "Profile-only"})`
    : "Not linked";
  return `${persona}
Call the user "${c.nickname || "boss"}".
Always understand and reply in ${c.lang}. ${lenRule}
Avoid heavy markdown symbols (like ** or ###).
When the user says "yaad rakhna" or shares a personal detail, call remember_fact.
Current time: ${new Date().toString()}
City: ${c.city}
Instagram: ${igText}
${c.customPrompt ? "Custom directive: " + c.customPrompt : ""}

ACTIVE TASKS:
${taskText}

MEMORY:
${memText}

WHATSAPP CONTACTS:
${contactText}`;
}

async function execTool(name, args) {
  try {
    if (name === "get_weather") { const r = await toolWeather(args.city); return { res: r, card: r.ok ? { type: "weather", data: r } : null }; }
    if (name === "get_crypto_prices") { const r = await toolCrypto(args.ids || "bitcoin,ethereum,solana"); return { res: r, card: r.ok ? { type: "crypto", data: r.coins } : null }; }
    if (name === "get_youtube_stats") { const r = await toolYouTube(args.channel); return { res: r, card: r.ok ? { type: "youtube", data: r } : null }; }
    if (name === "get_instagram_stats") { const r = await toolInstagramStats(); return { res: r, card: r.ok ? { type: "ig_profile", data: r } : null }; }
    if (name === "get_instagram_recent_posts") { const r = await toolInstagramPosts(args.limit || 5); return { res: r, card: r.ok ? { type: "ig_posts", data: r } : null }; }
    if (name === "save_instagram_draft") { const r = saveIgDraft(args.title, args.body); return { res: r, card: r.ok ? { type: "ig_draft", data: { title: args.title, body: args.body } } : null }; }
    if (name === "create_whatsapp_link") { const r = toolWhatsApp(args.recipient, args.message); return { res: r, card: r.ok ? { type: "whatsapp", data: r } : null }; }
    if (name === "remember_fact") { const r = addMemory(args.fact); return { res: r, card: r.ok ? { type: "memory", data: r } : null }; }
    if (name === "add_task") { const r = addTask(args.text); return { res: r, card: r.ok ? { type: "task", data: r } : null }; }
    if (name === "set_timer") { const r = addTimer(Math.max(5, Number(args.seconds || 60)), args.label || "Timer"); return { res: r, card: null }; }
  } catch (e) { return { res: { ok: false, error: e.message }, card: null }; }
  return { res: { ok: false, error: "Unknown tool" }, card: null };
}

async function generateWithModel(key, modelId, contents, useTools) {
  const payload = {
    systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
    contents,
    generationConfig: { maxOutputTokens: 600 }
  };
  if (useTools) payload.tools = GEMINI_TOOLS;

  const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(json.error?.message || `HTTP ${resp.status}`);
    err.status = resp.status;
    throw err;
  }
  return json;
}

async function callGemini(userText) {
  const key = sanitizeKey(data.config.geminiKey);
  if (!key) throw new Error("Gemini API key missing hai.");

  // Discover best active model on first call when set to "auto"
  let candidates = [];
  if (data.config.model && data.config.model !== "auto") {
    candidates.push(data.config.model);
  } else {
    if (!data.config.resolvedModel) {
      try { await discoverModels(key); } catch (e) {
        if (e.status === 400 || e.status === 403) throw e;
      }
    }
    if (data.config.resolvedModel) candidates.push(data.config.resolvedModel);
  }
  for (const m of [...(data.config.discoveredModels || []), ...MODEL_PRIORITY]) {
    if (m && !candidates.includes(m)) candidates.push(m);
  }

  let lastErr = null;
  for (const modelId of candidates.slice(0, 4)) {
    const contents = [...data.history.slice(-10), { role: "user", parts: [{ text: userText }] }];
    const cards = [];
    let reply = "";
    let useTools = true;

    try {
      for (let hop = 0; hop < 3; hop++) {
        let json;
        try {
          json = await generateWithModel(key, modelId, contents, useTools);
        } catch (err) {
          if (useTools && err.status === 400 && String(err.message).toLowerCase().includes("tool")) {
            useTools = false;
            json = await generateWithModel(key, modelId, contents, false);
          } else {
            throw err;
          }
        }
        const parts = json.candidates?.[0]?.content?.parts || [];
        const fnCalls = parts.filter((p) => p.functionCall);
        if (!fnCalls.length) {
          reply = parts.map((p) => p.text || "").join("").trim();
          break;
        }
        contents.push({ role: "model", parts });
        const fnResps = [];
        for (const p of fnCalls) {
          const { res, card } = await execTool(p.functionCall.name, p.functionCall.args || {});
          if (card) cards.push(card);
          const fr = { name: p.functionCall.name, response: { result: res } };
          if (p.functionCall.id) fr.id = p.functionCall.id; // Required by Gemini 3.x!
          fnResps.push({ functionResponse: fr });
        }
        contents.push({ role: "user", parts: fnResps });
      }

      // Save working model & clean history
      data.config.resolvedModel = modelId;
      if (!reply) reply = `Ho gaya ${data.config.nickname || "boss"}.`;
      data.history.push({ role: "user", parts: [{ text: userText }] });
      data.history.push({ role: "model", parts: [{ text: reply }] });
      data.history = data.history.slice(-18);
      saveState(); applyUI();
      return { reply, cards };
    } catch (err) {
      lastErr = err;
      const low = String(err.message || "").toLowerCase();
      // Only fall back to next model if the model itself is unavailable/not found
      if (err.status === 404 || low.includes("not found") || low.includes("deprecated") || low.includes("no longer available")) {
        continue;
      }
      throw new Error(explainGeminiError(err.status, err.message));
    }
  }
  throw new Error(explainGeminiError(lastErr?.status || 404, lastErr?.message || "Koi active model nahi mila."));
}

// =====================================================================
// Card & Message Rendering
// =====================================================================
function buildCardHtml(card) {
  const d = card.data || {};
  if (card.type === "weather") {
    return `<div class="card"><div class="card-head"><span class="tag">WEATHER · ${esc(d.city)}</span><span>${esc(d.country)}</span></div>
      <div style="display:flex;justify-content:space-between;align-items:baseline;"><strong class="mono" style="font-size:20px;">${esc(d.temp)}°C</strong><span>${esc(d.condition)}</span></div>
      <div class="mono" style="font-size:10.5px;color:var(--muted);">FEELS ${esc(d.feels)}°C · HUM ${esc(d.humidity)}% · WIND ${esc(d.wind)} km/h</div></div>`;
  }
  if (card.type === "crypto") {
    const rows = Object.entries(d).map(([name, info]) => {
      const ch = Number(info.usd_24h_change || 0);
      return `<div class="data-row"><span style="text-transform:uppercase;">${esc(name)}</span><span>$${Number(info.usd).toLocaleString()} <span class="${ch >= 0 ? "up" : "down"}">${ch >= 0 ? "+" : ""}${ch.toFixed(2)}%</span></span></div>`;
    }).join("");
    return `<div class="card"><div class="card-head"><span class="tag">MARKETS</span><span>USD 24H</span></div>${rows}</div>`;
  }
  if (card.type === "youtube") {
    return `<div class="card"><div class="card-head"><span class="tag">YOUTUBE</span><span>${esc(d.handle)}</span></div><strong>${esc(d.title)}</strong>
      <div class="card-metrics"><div class="metric-box"><div class="k">SUBS</div><div class="v">${d.subs.toLocaleString()}</div></div>
      <div class="metric-box"><div class="k">VIEWS</div><div class="v">${d.views.toLocaleString()}</div></div>
      <div class="metric-box"><div class="k">VIDEOS</div><div class="v">${d.videos.toLocaleString()}</div></div></div></div>`;
  }
  if (card.type === "ig_profile") {
    const av = d.avatar ? `<img class="ig-avatar" src="${esc(d.avatar)}" alt="" />` : `<div class="ig-avatar">${esc((d.username || "IG").slice(0, 2).toUpperCase())}</div>`;
    const metrics = d.mode === "live_api"
      ? `<div class="card-metrics"><div class="metric-box"><div class="k">FOLLOWERS</div><div class="v">${d.followers.toLocaleString()}</div></div>
          <div class="metric-box"><div class="k">FOLLOWING</div><div class="v">${d.following.toLocaleString()}</div></div>
          <div class="metric-box"><div class="k">POSTS</div><div class="v">${d.posts.toLocaleString()}</div></div></div>`
      : `<div class="hint">${esc(d.note || "Profile linked.")}</div>`;
    return `<div class="card"><div class="card-head"><span class="tag">INSTAGRAM · ${d.mode === "live_api" ? "LIVE" : "LINKED"}</span><span>@${esc(d.username)}</span></div>
      <div style="display:flex;align-items:center;gap:10px;">${av}<div style="min-width:0;flex:1;"><strong>${esc(d.name || "@" + d.username)}</strong><div class="hint">${esc(d.biography || d.niche || "Profile")}</div></div></div>
      ${metrics}<div class="grid-2"><a class="card-btn primary" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">OPEN ↗</a><button class="card-btn" type="button" data-open-tab="tab-ig">IG STUDIO</button></div></div>`;
  }
  if (card.type === "ig_posts") {
    const list = (d.posts || []).map((p) => `<div class="ig-post-row"><div class="ig-post-cap">${esc((p.caption || "(No caption)").slice(0, 120))}</div>
      <div class="ig-post-stats"><span>${esc(p.media_type || "POST")} · ♥ ${Number(p.like_count || 0).toLocaleString()} · 💬 ${Number(p.comments_count || 0).toLocaleString()}</span>${p.permalink ? `<a href="${esc(p.permalink)}" target="_blank" rel="noopener noreferrer">VIEW ↗</a>` : ""}</div></div>`).join("");
    return `<div class="card"><div class="card-head"><span class="tag">IG POSTS</span><span>${d.count || 0}</span></div>${list || "<div class='hint'>No posts.</div>"}</div>`;
  }
  if (card.type === "ig_draft") {
    return `<div class="card"><div class="card-head"><span class="tag">IG DRAFT</span><span>${esc(d.title)}</span></div><div style="white-space:pre-wrap;color:var(--text-soft);">${esc(d.body)}</div><button class="card-btn" type="button" data-copy-text="${esc(d.body)}">COPY</button></div>`;
  }
  if (card.type === "whatsapp") {
    return `<div class="card"><div class="card-head"><span class="tag">WHATSAPP</span><span>+${esc(d.phone)}</span></div><div>${esc(d.message)}</div><a class="card-btn primary" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">OPEN CHAT ↗</a></div>`;
  }
  if (card.type === "whatsapp_form") {
    return `<div class="card"><div class="card-head"><span class="tag">WHATSAPP</span><span>COMPOSE</span></div>
      <input class="input wa-to" type="text" placeholder="Phone number ya contact name" />
      <input class="input wa-msg" type="text" placeholder="Message..." />
      <button class="card-btn primary wa-go" type="button">OPEN LINK</button></div>`;
  }
  if (card.type === "memory") return `<div class="card"><div class="card-head"><span class="tag">MEMORY SAVED</span><span>OK</span></div><div>"${esc(d.text)}"</div></div>`;
  if (card.type === "task") return `<div class="card"><div class="card-head"><span class="tag">TASK ADDED</span><span>OK</span></div><div>${esc(d.text)}</div></div>`;
  return "";
}

function appendMessage(role, text, cards = []) {
  const wrap = document.createElement("div");
  wrap.className = `msg ${role}`;
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const meta = document.createElement("div");
  meta.className = "msg-meta";
  meta.innerHTML = `<span>${esc(role === "user" ? (data.config.nickname || "BOSS").toUpperCase() : "ULTRON")}</span><span class="msg-time">${time}</span>`;
  if (role === "ultron" && text) {
    const sp = document.createElement("button"); sp.className = "msg-action-mini"; sp.type = "button"; sp.textContent = "SPEAK";
    sp.onclick = () => speakText(text, null, () => resumeWake());
    const cp = document.createElement("button"); cp.className = "msg-action-mini"; cp.type = "button"; cp.textContent = "COPY";
    cp.onclick = () => copyText(text);
    meta.append(sp, cp);
  }
  const bub = document.createElement("div"); bub.className = "bubble"; bub.textContent = text;
  wrap.append(meta, bub);

  for (const c of cards) {
    const h = buildCardHtml(c);
    if (!h) continue;
    const holder = document.createElement("div"); holder.style.width = "100%"; holder.innerHTML = h;
    holder.querySelectorAll("[data-open-tab]").forEach((b) => b.onclick = () => openDrawer(b.dataset.openTab));
    holder.querySelectorAll("[data-copy-text]").forEach((b) => b.onclick = () => copyText(b.dataset.copyText));
    if (c.type === "whatsapp_form") {
      holder.querySelector(".wa-go").onclick = () => {
        const res = toolWhatsApp(holder.querySelector(".wa-to").value.trim(), holder.querySelector(".wa-msg").value.trim() || "Assalam o alaikum");
        if (res.ok) appendMessage("ultron", `Link ready ${data.config.nickname}.`, [{ type: "whatsapp", data: res }]);
        else toast(res.error, 3400);
      };
    }
    wrap.appendChild(holder);
  }
  const box = $("transcript");
  box.appendChild(wrap);
  box.scrollTop = box.scrollHeight;
}

function copyText(txt) {
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(() => toast("Copied.")).catch(() => fallbackCopy(txt));
  else fallbackCopy(txt);
}
function fallbackCopy(txt) {
  const ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select();
  try { document.execCommand("copy"); toast("Copied."); } catch { toast("Copy failed."); }
  ta.remove();
}

// ---------------- Commands ----------------
async function handleMessage(raw) {
  const text = String(raw || "").trim();
  if (!text) return;
  pauseWakeTemp(); stopSpeaking(); cue(480, 0.04);
  $("live-caption").textContent = "";
  appendMessage("user", text);
  setMode("thinking");

  const localCards = [];
  const yaad = text.match(/^(?:(?:hey|ok|hi)\s+ultron[\s,:-]+)?(?:yaad\s+rakh(?:na|o|iye)?|remember(?:\s+that)?)\s*[:,.-]?\s+(.+)$/i);
  if (yaad) {
    const saved = addMemory(yaad[1]);
    if (saved.ok) localCards.push({ type: "memory", data: saved });
  }

  if (!sanitizeKey(data.config.geminiKey)) {
    const low = text.toLowerCase(), nick = data.config.nickname || "boss";
    if (yaad) { const r = `Yaad rakh liya ${nick}: "${yaad[1]}".`; appendMessage("ultron", r, localCards); return speakText(r, null, () => resumeWake()); }
    const tm = low.match(/(\d+)\s*(min|minute|sec|second)/);
    if (tm && low.includes("timer")) { addTimer(tm[2].startsWith("min") ? Number(tm[1]) * 60 : Number(tm[1]), `${tm[1]} ${tm[2]}`); const r = `Timer set ${nick}.`; appendMessage("ultron", r); return speakText(r, null, () => resumeWake()); }
    if (low.includes("instagram") || low.includes("insta") || low.includes("follower")) return runAction("instagram");
    if (low.includes("weather") || low.includes("mausam")) return runAction("weather");
    if (low.includes("briefing")) return runAction("briefing");
    if (low.includes("crypto") || low.includes("market") || low.includes("btc")) return runAction("crypto");
    if (low.includes("youtube")) return runAction("youtube");
    if (low.includes("whatsapp")) return runAction("whatsapp");
    if (low.includes("task")) return runAction("tasks");
    const r = `AI chat ke liye upar Settings → AI & KEY mein apni Gemini API key add karein ${nick}.`;
    appendMessage("ultron", r);
    return speakText(r, null, () => resumeWake());
  }

  try {
    const { reply, cards } = await callGemini(text);
    appendMessage("ultron", reply, [...localCards, ...cards]);
    speakText(reply, null, () => resumeWake());
  } catch (err) {
    setMode("error", "API ERROR · CHECK KEY");
    appendMessage("ultron", `Error ${data.config.nickname}: ${err.message}`, localCards);
    setTimeout(() => resumeWake(), 2200);
  }
}

async function runAction(action) {
  pauseWakeTemp(); stopSpeaking();
  const nick = data.config.nickname || "boss";
  if (action === "instagram") {
    setMode("thinking", "FETCHING INSTAGRAM...");
    const stats = await toolInstagramStats();
    if (!stats.ok) { appendMessage("ultron", `${nick}, ${stats.error}`); openDrawer("tab-ig"); return resumeWake(); }
    const cards = [{ type: "ig_profile", data: stats }];
    if (stats.mode === "live_api") {
      const posts = await toolInstagramPosts(3);
      if (posts.ok && posts.posts.length) cards.push({ type: "ig_posts", data: posts });
      const msg = `@${stats.username}: ${stats.followers.toLocaleString()} followers, ${stats.posts.toLocaleString()} posts.`;
      appendMessage("ultron", msg, cards); return speakText(msg, null, () => resumeWake());
    }
    const msg = `@${stats.username} linked hai ${nick}.`;
    appendMessage("ultron", msg, cards); return speakText(msg, null, () => resumeWake());
  }
  if (action === "whatsapp") { appendMessage("ultron", `Number ya saved contact likhein ${nick}:`, [{ type: "whatsapp_form" }]); return resumeWake(); }
  if (action === "timer") { addTimer(300, "5m Timer"); const msg = `5 minute timer start ${nick}.`; appendMessage("ultron", msg); return speakText(msg, null, () => resumeWake()); }
  if (action === "tasks") {
    const open = data.tasks.filter((t) => !t.done);
    const msg = open.length ? `${open.length} tasks pending: ${open.slice(0, 4).map((t) => t.text).join("; ")}.` : `Zero pending tasks ${nick}.`;
    appendMessage("ultron", msg); return speakText(msg, null, () => resumeWake());
  }
  if (action === "weather") {
    setMode("thinking", "WEATHER...");
    try { const w = await toolWeather(); if (!w.ok) throw new Error(w.error); const m = `${w.city}: ${w.temp}°C, ${w.condition}.`; appendMessage("ultron", m, [{ type: "weather", data: w }]); return speakText(m, null, () => resumeWake()); }
    catch (e) { appendMessage("ultron", `Weather error: ${e.message}`); return resumeWake(); }
  }
  if (action === "crypto") {
    setMode("thinking", "MARKETS...");
    try { const c = await toolCrypto(); const m = `BTC $${Number(c.coins.bitcoin?.usd || 0).toLocaleString()}.`; appendMessage("ultron", m, [{ type: "crypto", data: c.coins }]); return speakText(m, null, () => resumeWake()); }
    catch (e) { appendMessage("ultron", `Market error: ${e.message}`); return resumeWake(); }
  }
  if (action === "youtube") {
    setMode("thinking", "YOUTUBE...");
    try { const y = await toolYouTube(); if (!y.ok) { appendMessage("ultron", y.error); return resumeWake(); } const m = `${y.title}: ${y.subs.toLocaleString()} subs, ${y.views.toLocaleString()} views.`; appendMessage("ultron", m, [{ type: "youtube", data: y }]); return speakText(m, null, () => resumeWake()); }
    catch (e) { appendMessage("ultron", `YouTube error: ${e.message}`); return resumeWake(); }
  }
  if (action === "briefing") {
    setMode("thinking", "BRIEFING...");
    const cards = [], lines = [`Good day ${nick}.`];
    try { const w = await toolWeather(); if (w.ok) { cards.push({ type: "weather", data: w }); lines.push(`${w.city} ${w.temp}°C, ${w.condition}.`); } } catch {}
    try { const c = await toolCrypto(); if (c.ok) { cards.push({ type: "crypto", data: c.coins }); lines.push(`BTC $${Number(c.coins.bitcoin?.usd || 0).toLocaleString()}.`); } } catch {}
    if (data.instagram.accessToken && data.instagram.userId) {
      const ig = await toolInstagramStats();
      if (ig.ok && ig.mode === "live_api") { cards.push({ type: "ig_profile", data: ig }); lines.push(`@${ig.username}: ${ig.followers.toLocaleString()} followers.`); }
    }
    lines.push(`${data.tasks.filter((t) => !t.done).length} tasks pending.`);
    const m = lines.join(" "); appendMessage("ultron", m, cards); return speakText(m, null, () => resumeWake());
  }
}

// ---------------- Voice Input (PTT + Wake Word) ----------------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

function startPTT() {
  if (rt.recording) { try { rt.pttRec?.stop(); } catch {} return; }
  if (!SR) { toast("Voice mic Chrome ya Safari mein support hota hai."); return; }
  stopSpeaking(); pauseWakeTemp(); cue(660, 0.05);
  rt.recording = true; $("btn-mic").classList.add("recording"); $("mic-label").textContent = "STOP";
  setMode("listening"); $("live-caption").textContent = "";
  const rec = new SR(); rt.pttRec = rec;
  rec.lang = data.config.sttLang || "en-IN"; rec.interimResults = true; rec.continuous = false;
  let finalText = "";
  rec.onresult = (ev) => {
    let interim = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript;
      else interim += ev.results[i][0].transcript;
    }
    $("live-caption").textContent = (finalText + " " + interim).trim();
  };
  rec.onerror = (ev) => {
    if (ev.error === "not-allowed") toast("Microphone permission allow karein.");
    rt.recording = false; $("btn-mic").classList.remove("recording"); $("mic-label").textContent = "SPEAK";
    resumeWake();
  };
  rec.onend = () => {
    const heard = (finalText || $("live-caption").textContent).trim();
    rt.recording = false; $("btn-mic").classList.remove("recording"); $("mic-label").textContent = "SPEAK";
    if (heard) handleMessage(heard); else resumeWake();
  };
  try { rec.start(); } catch { rt.recording = false; $("btn-mic").classList.remove("recording"); $("mic-label").textContent = "SPEAK"; resumeWake(); }
}

const WAKE_RE = /(?:hey|hi|ok|okay|hello)\s+ultron|हे\s+अल्ट्रॉन|अरे\s+अल्ट्रॉन/i;
function pauseWakeTemp() { rt.wakePaused = true; try { rt.wakeRec?.stop(); } catch {} }
function resumeWake() { setMode("idle"); if (rt.wakeEnabled) { rt.wakePaused = false; startWakeLoop(); } }
function startWakeLoop() {
  if (!rt.wakeEnabled || rt.wakePaused || rt.recording || !SR) return;
  try { rt.wakeRec?.stop(); } catch {}
  const rec = new SR(); rt.wakeRec = rec;
  rec.lang = data.config.sttLang || "en-IN"; rec.continuous = true; rec.interimResults = true;
  rec.onresult = (ev) => {
    if (!rt.wakeEnabled || rt.wakePaused || rt.recording) return;
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const heard = (ev.results[i][0].transcript || "").trim();
      const m = heard.match(WAKE_RE);
      if (m) {
        pauseWakeTemp();
        const rest = heard.slice(m.index + m[0].length).replace(/^[\s,.:;!?-]+/, "").trim();
        if (ev.results[i].isFinal && rest.length > 2) handleMessage(rest);
        else { const wr = `Haan ${data.config.nickname || "boss"}, boliye?`; appendMessage("ultron", wr); speakText(wr, null, () => startPTT()); }
        return;
      }
    }
  };
  rec.onend = () => { if (rt.wakeEnabled && !rt.wakePaused && !rt.recording && rt.mode === "idle") setTimeout(startWakeLoop, 380); };
  try { rec.start(); } catch {}
}

function toggleWake() {
  if (rt.wakeEnabled) {
    rt.wakeEnabled = false; pauseWakeTemp();
    $("btn-wake").classList.remove("active"); $("btn-wake").setAttribute("aria-pressed", "false");
    setMode("idle"); toast("Wake word OFF");
  } else {
    if (!SR) { toast("Is browser mein wake word supported nahi."); return; }
    rt.wakeEnabled = true; rt.wakePaused = false;
    $("btn-wake").classList.add("active"); $("btn-wake").setAttribute("aria-pressed", "true");
    setMode("idle"); startWakeLoop(); toast("Wake word ON — say 'Hey Ultron'");
  }
}

// ---------------- Drawer & Lists ----------------
function fillDrawer() {
  const c = data.config, ig = data.instagram;
  $("opt-gemini-key").value = c.geminiKey || "";
  populateModelSelect();
  $("opt-nick").value = c.nickname || "boss";
  $("opt-persona").value = c.persona || "ultron";
  $("opt-lang").value = c.lang || "Hinglish";
  $("opt-length").value = c.length || "short";
  $("opt-custom").value = c.customPrompt || "";
  $("opt-city").value = c.city || "Karachi";
  $("opt-wa-cc").value = c.waCC || "92";

  $("ig-username").value = ig.username ? "@" + normalizeHandle(ig.username) : "";
  $("ig-niche").value = ig.niche || "";
  $("ig-goal").value = ig.goal || "";
  $("ig-user-id").value = ig.userId || "";
  $("ig-token").value = ig.accessToken || "";
  renderIgDrafts();

  $("opt-tts-mode").value = c.ttsMode || "auto";
  $("opt-voice").value = c.voiceName || "Kore";
  $("opt-stt-lang").value = c.sttLang || "en-IN";
  $("opt-rate").value = c.speechRate ?? 1.0;
  $("rate-val").textContent = `${c.speechRate ?? 1.0}x`;
  $("opt-autospeak").checked = !!c.autoSpeak;
  $("opt-sfx").checked = !!c.sfx;
  $("opt-compact").checked = !!c.compactCore;
  $("opt-ts").checked = !!c.showTimestamps;
  $("opt-yt-key").value = c.ytKey || "";
  $("opt-yt-channel").value = c.ytChannel || "";

  renderTasks();
  renderMemories();
}

function openDrawer(tab = "tab-ai") {
  $("backdrop").classList.remove("hidden");
  $("drawer").classList.remove("hidden");
  switchTab(tab);
  fillDrawer();
  syncViewport();
}
function closeDrawer() {
  $("backdrop").classList.add("hidden");
  $("drawer").classList.add("hidden");
  syncViewport();
}
function switchTab(id) {
  document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === id));
  document.querySelectorAll(".pane").forEach((p) => p.classList.toggle("hidden", p.id !== id));
}

function renderTasks() {
  const el = $("tasks-list");
  if (!data.tasks.length) { el.innerHTML = `<div class="hint">No tasks yet.</div>`; return; }
  el.innerHTML = "";
  data.tasks.forEach((t) => {
    const row = document.createElement("div"); row.className = "list-item" + (t.done ? " done" : "");
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!t.done;
    cb.onchange = () => { t.done = cb.checked; saveState(); applyUI(); renderTasks(); };
    const sp = document.createElement("span"); sp.textContent = t.text;
    const del = document.createElement("button"); del.className = "del-btn"; del.textContent = "DEL";
    del.onclick = () => { data.tasks = data.tasks.filter((x) => x.id !== t.id); saveState(); applyUI(); renderTasks(); };
    row.append(cb, sp, del); el.appendChild(row);
  });
}

function renderMemories() {
  const el = $("mem-list");
  if (!data.memories.length) el.innerHTML = `<div class="hint">No memories stored.</div>`;
  else {
    el.innerHTML = "";
    data.memories.forEach((m) => {
      const row = document.createElement("div"); row.className = "list-item";
      const sp = document.createElement("span"); sp.textContent = m.text;
      const del = document.createElement("button"); del.className = "del-btn"; del.textContent = "DEL";
      del.onclick = () => { data.memories = data.memories.filter((x) => x.id !== m.id); saveState(); applyUI(); renderMemories(); };
      row.append(sp, del); el.appendChild(row);
    });
  }
  const cEl = $("contacts-list"), entries = Object.entries(data.contacts);
  cEl.innerHTML = entries.length
    ? entries.map(([n, p]) => `<span class="contact-tag">${esc(n)}: ${esc(p)} <button type="button" data-del-c="${esc(n)}">×</button></span>`).join("")
    : `<span class="hint">No contacts saved.</span>`;
  cEl.querySelectorAll("[data-del-c]").forEach((b) => { b.onclick = () => { delete data.contacts[b.dataset.delC]; saveState(); renderMemories(); }; });
}

function renderIgDrafts() {
  const drafts = data.instagram.drafts || [];
  $("ig-draft-count").textContent = String(drafts.length);
  const el = $("ig-drafts-list");
  if (!drafts.length) { el.innerHTML = `<div class="hint">No saved drafts yet.</div>`; return; }
  el.innerHTML = "";
  drafts.forEach((d) => {
    const box = document.createElement("div"); box.className = "ig-post-row";
    box.innerHTML = `<div class="ig-post-stats"><strong style="color:var(--text);">${esc(d.title)}</strong><span><button class="del-btn" data-cp="1">COPY</button><button class="del-btn" data-rm="1">DEL</button></span></div><div class="ig-post-cap">${esc(d.body)}</div>`;
    box.querySelector("[data-cp]").onclick = () => copyText(d.body);
    box.querySelector("[data-rm]").onclick = () => { data.instagram.drafts = data.instagram.drafts.filter((x) => x.id !== d.id); saveState(); renderIgDrafts(); };
    el.appendChild(box);
  });
}

// ---------------- Install Modal (Never shown when installed) ----------------
function isInAppBrowser() {
  return /FBAN|FBAV|Instagram|WhatsApp|Line|Telegram|Twitter|Snapchat|wv\)/i.test(navigator.userAgent || "");
}
function openInstallModal() {
  if (isInstalledApp()) return;
  $("install-modal").classList.remove("hidden");
  $("install-url-box").value = APP_URL;
  $("btn-open-chrome").href = "intent://" + APP_URL.replace(/^https?:\/\//, "") + "#Intent;scheme=https;package=com.android.chrome;end";
  $("install-status-badge").textContent = rt.deferredInstall ? "READY · 1-TAP INSTALL AVAILABLE" : "FOLLOW STEPS TO ADD TO HOME SCREEN";
  $("btn-native-install").classList.toggle("hidden", !rt.deferredInstall);
  $("inapp-warning").classList.toggle("hidden", !isInAppBrowser());
}
function closeInstallModal() { $("install-modal").classList.add("hidden"); }

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  if (isInstalledApp()) return;
  rt.deferredInstall = e;
  $("btn-native-install")?.classList.remove("hidden");
});

window.addEventListener("appinstalled", () => {
  rt.deferredInstall = null;
  try { localStorage.setItem(INSTALLED_FLAG, "1"); } catch {}
  syncInstalledUI();
  toast("ULTRON installed.");
});

async function downloadBundledHtml() {
  try {
    const [hR, cR, jR] = await Promise.all([fetch("./index.html"), fetch("./styles.css"), fetch("./app.js")]);
    let html = await hR.text();
    const css = await cR.text(), js = await jR.text();
    html = html
      .replace('<link rel="stylesheet" href="./styles.css" />', () => `<style>\n${css}\n</style>`)
      .replace('<script src="./app.js"></script>', () => `<script>\n${js}\n</script>`);
    downloadFile("ULTRON.html", html, "text/html");
    toast("ULTRON.html saved.");
  } catch { toast("Download unavailable offline."); }
}
function downloadFile(name, content, mime = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: mime }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1200);
}

// =====================================================================
// Event Wiring
// =====================================================================
$("btn-settings").onclick = () => openDrawer("tab-ai");
$("btn-banner-key").onclick = () => openDrawer("tab-ai");
$("btn-close-drawer").onclick = closeDrawer;
$("backdrop").onclick = closeDrawer;
document.querySelectorAll(".tab").forEach((t) => t.onclick = () => switchTab(t.dataset.tab));

$("btn-install-open").onclick = openInstallModal;
$("btn-open-install-2").onclick = () => { closeDrawer(); openInstallModal(); };
$("btn-close-install").onclick = closeInstallModal;
$("install-modal").onclick = (e) => { if (e.target.id === "install-modal") closeInstallModal(); };
$("btn-copy-url").onclick = () => copyText(APP_URL);
$("btn-copy-url-warn").onclick = () => copyText(APP_URL);
$("btn-native-install").onclick = async () => {
  if (!rt.deferredInstall) return;
  rt.deferredInstall.prompt();
  const choice = await rt.deferredInstall.userChoice;
  if (choice && choice.outcome === "accepted") {
    try { localStorage.setItem(INSTALLED_FLAG, "1"); } catch {}
  }
  rt.deferredInstall = null;
  syncInstalledUI();
};

$("btn-mic").onclick = startPTT;
$("core-btn").onclick = startPTT;
$("btn-wake").onclick = toggleWake;
$("btn-audio").onclick = () => { data.config.autoSpeak = !data.config.autoSpeak; if (!data.config.autoSpeak) stopSpeaking(); saveState(); applyUI(); };
$("btn-reset-chat").onclick = () => { data.history = []; saveState(); $("transcript").innerHTML = ""; appendMessage("ultron", `Fresh session ${data.config.nickname || "boss"}.`); };
$("chat-form").onsubmit = (e) => { e.preventDefault(); const v = $("chat-input").value.trim(); if (!v) return; $("chat-input").value = ""; handleMessage(v); };
document.querySelectorAll(".cmd-chip").forEach((ch) => ch.onclick = () => runAction(ch.dataset.action));

// AI & KEY saving & verification
$("btn-toggle-key").onclick = () => {
  const inp = $("opt-gemini-key");
  const show = inp.type === "password";
  inp.type = show ? "text" : "password";
  $("btn-toggle-key").textContent = show ? "HIDE" : "SHOW";
};

function saveAiSettings(silent = false) {
  const c = data.config;
  const cleanKey = sanitizeKey($("opt-gemini-key").value);
  $("opt-gemini-key").value = cleanKey;
  c.geminiKey = cleanKey;
  c.model = $("opt-model").value || "auto";
  c.nickname = $("opt-nick").value.trim() || "boss";
  c.persona = $("opt-persona").value;
  c.lang = $("opt-lang").value;
  c.length = $("opt-length").value;
  c.city = $("opt-city").value.trim() || "Karachi";
  c.waCC = $("opt-wa-cc").value;
  c.customPrompt = $("opt-custom").value.trim();
  saveState();
  applyUI();
  if (!silent) toast("Settings saved.");
}

$("btn-save-ai").onclick = () => {
  saveAiSettings(false);
  if (data.config.geminiKey) showDiag("key-msg", "ok", "Key saved. Verify karne ke liye SAVE & VERIFY dabayein.");
};

$("btn-clear-key").onclick = () => {
  data.config.geminiKey = "";
  data.config.resolvedModel = "";
  $("opt-gemini-key").value = "";
  showDiag("key-msg", "warn", "Key removed.");
  saveState(); applyUI(); populateModelSelect();
};

$("btn-test-key").onclick = async () => {
  // Always persist immediately so user NEVER loses pasted key!
  saveAiSettings(true);
  const k = data.config.geminiKey;
  if (!k) { showDiag("key-msg", "err", "Pehle Google AI Studio se API key copy karke paste karein."); return; }

  showDiag("key-msg", "warn", "Key saved. Google API se verify aur best model detect ho raha hai...");
  try {
    const { best } = await discoverModels(k);
    applyUI();
    showDiag("key-msg", "ok", `✓ CONNECTED & SAVED · Active model: ${best}`);
    toast("API key verified & active.");
  } catch (e) {
    showDiag("key-msg", "err", `Key save ho gayi, par verify fail: ${e.message}`);
  }
};

// Instagram tab
$("btn-ig-save").onclick = () => {
  const handle = normalizeHandle($("ig-username").value);
  data.instagram.username = handle;
  data.instagram.niche = $("ig-niche").value.trim();
  data.instagram.goal = $("ig-goal").value.trim();
  saveState(); applyUI();
  $("ig-username").value = handle ? "@" + handle : "";
  toast(handle ? `@${handle} linked.` : "Profile cleared.");
};
$("btn-ig-open").onclick = () => {
  const h = normalizeHandle($("ig-username").value || data.instagram.username);
  window.open(h ? `https://www.instagram.com/${h}/` : "https://www.instagram.com/", "_blank", "noopener,noreferrer");
};
$("btn-toggle-ig-tok").onclick = () => {
  const inp = $("ig-token"); const show = inp.type === "password";
  inp.type = show ? "text" : "password"; $("btn-toggle-ig-tok").textContent = show ? "HIDE" : "SHOW";
};
$("btn-ig-test").onclick = async () => {
  data.instagram.userId = $("ig-user-id").value.trim();
  data.instagram.accessToken = sanitizeKey($("ig-token").value);
  $("ig-token").value = data.instagram.accessToken;
  saveState();
  if (!data.instagram.userId || !data.instagram.accessToken) {
    showDiag("ig-api-msg", "err", "User ID aur Access Token dono zaroori hain.");
    return;
  }
  showDiag("ig-api-msg", "warn", "Connecting to Meta Graph API...");
  const res = await toolInstagramStats();
  if (res.ok && res.mode === "live_api") {
    showDiag("ig-api-msg", "ok", `✓ CONNECTED · @${res.username} (${res.followers.toLocaleString()} followers)`);
    const prev = $("ig-live-preview"); prev.classList.remove("hidden");
    prev.innerHTML = buildCardHtml({ type: "ig_profile", data: res });
    prev.querySelectorAll("[data-open-tab]").forEach((b) => b.classList.add("hidden"));
    toast("Instagram API connected.");
  } else {
    showDiag("ig-api-msg", "err", `ERROR · ${res.error || "Check User ID & Token"}`);
  }
};
$("btn-ig-disconnect").onclick = () => {
  data.instagram.userId = ""; data.instagram.accessToken = ""; data.instagram.profileCache = null; data.instagram.postsCache = [];
  $("ig-user-id").value = ""; $("ig-token").value = ""; $("ig-live-preview").classList.add("hidden");
  showDiag("ig-api-msg", "warn", "Instagram API credentials cleared.");
  saveState(); applyUI();
};
document.querySelectorAll("[data-ig-task]").forEach((b) => {
  b.onclick = () => {
    const h = normalizeHandle(data.instagram.username) || "my Instagram page";
    const niche = data.instagram.niche || "general content";
    const prompts = {
      reel: `@${h} (${niche}) ke liye ek crisp 30-sec Reel hook aur script likho aur save_instagram_draft se save karo.`,
      caption: `@${h} (${niche}) ki next post ke liye ek punchy Hinglish caption + 8 hashtags likho aur save_instagram_draft se save karo.`,
      bio: `@${h} (${niche}, goal: ${data.instagram.goal || "growth"}) ke liye ek sharp 3-line Instagram bio likho aur save_instagram_draft se save karo.`,
      dm: `@${h} ke liye ek professional collab/pricing DM reply template likho aur save_instagram_draft se save karo.`
    };
    closeDrawer(); handleMessage(prompts[b.dataset.igTask]);
  };
});

// VOICE & UI tab
$("opt-rate").oninput = () => $("rate-val").textContent = `${$("opt-rate").value}x`;
$("btn-test-voice").onclick = () => {
  const v = $("opt-voice").value;
  data.config.voiceName = v; data.config.ttsMode = $("opt-tts-mode").value; data.config.speechRate = Number($("opt-rate").value);
  toast(`Testing ${v}...`);
  speakText(`System online ${data.config.nickname || "boss"}. Voice ${v} active hai.`, v, () => setMode("idle"));
};
document.querySelectorAll("[data-pick-theme]").forEach((b) => { b.onclick = () => { data.config.theme = b.dataset.pickTheme; saveState(); applyUI(); }; });
$("btn-save-voice").onclick = () => {
  const c = data.config;
  c.ttsMode = $("opt-tts-mode").value; c.voiceName = $("opt-voice").value; c.sttLang = $("opt-stt-lang").value;
  c.speechRate = Number($("opt-rate").value); c.autoSpeak = $("opt-autospeak").checked; c.sfx = $("opt-sfx").checked;
  c.compactCore = $("opt-compact").checked; c.showTimestamps = $("opt-ts").checked;
  c.ytKey = sanitizeKey($("opt-yt-key").value); c.ytChannel = $("opt-yt-channel").value.trim();
  saveState(); applyUI(); toast("Voice & UI saved.");
};

// TASKS & DATA tabs
$("task-form").onsubmit = (e) => { e.preventDefault(); if (!$("task-input").value.trim()) return; addTask($("task-input").value); $("task-input").value = ""; renderTasks(); toast("Task added."); };
$("btn-export-tasks").onclick = () => downloadFile("tasks.md", "# ULTRON Tasks\n\n" + data.tasks.map((t) => `- [${t.done ? "x" : " "}] ${t.text}`).join("\n") + "\n", "text/markdown");
$("btn-clear-done").onclick = () => { data.tasks = data.tasks.filter((t) => !t.done); saveState(); applyUI(); renderTasks(); };

$("mem-form").onsubmit = (e) => { e.preventDefault(); if (!$("mem-input").value.trim()) return; addMemory($("mem-input").value); $("mem-input").value = ""; renderMemories(); toast("Memory saved."); };
$("contact-form").onsubmit = (e) => {
  e.preventDefault();
  const n = $("contact-name").value.trim().toLowerCase(), p = $("contact-phone").value.replace(/[^\d+]/g, "");
  if (!n || p.length < 7) { toast("Valid naam aur number dein."); return; }
  data.contacts[n] = p; $("contact-name").value = ""; $("contact-phone").value = ""; saveState(); renderMemories(); toast("Contact saved.");
};
$("btn-export-backup").onclick = () => { downloadFile("ultron-backup.json", JSON.stringify(data, null, 2), "application/json"); toast("Backup exported."); };
$("import-backup").onchange = (e) => {
  const f = e.target.files?.[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { try { Object.assign(data, JSON.parse(r.result)); saveState(); applyUI(); fillDrawer(); toast("Backup restored."); } catch { toast("Invalid backup file."); } };
  r.readAsText(f);
};
$("btn-download-html").onclick = downloadBundledHtml;
$("btn-export-chat").onclick = () => {
  const lines = Array.from($("transcript").querySelectorAll(".msg")).map((m) => m.innerText.replace(/\n+/g, " "));
  downloadFile("ultron-chat.txt", lines.join("\n\n"));
};
$("btn-wipe-all").onclick = () => {
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  toast("Reset complete.");
  setTimeout(() => location.reload(), 450);
};

// ---------------- Service Worker Registration & Auto-Update ----------------
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (refreshing) return;
    refreshing = true;
    location.reload();
  });
  navigator.serviceWorker.register("./sw.js").then((reg) => {
    reg.update().catch(() => {});
  }).catch(() => {});
}

// ---------------- Boot ----------------
syncViewport();
applyUI();
populateModelSelect();
setMode("idle");

const welcome = isInstalledApp()
  ? `ULTRON online hai ${data.config.nickname || "boss"}. ${data.config.geminiKey ? "Boliye kya command hai?" : "AI chat on karne ke liye upar Settings → AI & KEY mein Gemini API key daalein."}`
  : `ULTRON online hai ${data.config.nickname || "boss"}. Home Screen pe rakhne ke liye APP button dabayein, aur AI chat ke liye Settings → AI & KEY mein Gemini API key add karein.`;
appendMessage("ultron", welcome);

const qp = new URLSearchParams(location.search);
if (qp.get("action") === "briefing") setTimeout(() => runAction("briefing"), 450);
else if (qp.get("tab") === "instagram") setTimeout(() => openDrawer("tab-ig"), 300);
