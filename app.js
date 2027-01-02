/* =====================================================================
   ULTRON v5 // Multi-View Executive AI Command Console
   - Screen Reader Vision: Live Screen Share + Screenshot Upload + Camera Scan
   - Instant App Launcher: Instagram (direct open, zero linking!), WhatsApp,
     YouTube, TikTok, Facebook, X, Telegram, Gmail, Maps, Spotify + Custom Apps
   - Dedicated Full-Page Settings Control Center (6 categories, 30+ options)
   - Gemini auto-model discovery (2026/2027 models) + multi-model TTS chain
   - Strict hiding of all Install UI once installed on Home Screen
   ===================================================================== */

"use strict";

const APP_URL = "https://imrancirrusintl-hub.github.io/ultron-ai/";
const STORAGE_KEY = "ultron_obsidian_v5";
const INSTALLED_FLAG = "ultron_app_installed";
const APP_VERSION = "5.0.0";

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

const BUILTIN_APPS = [
  { id: "instagram", name: "Instagram", cat: "SOCIAL", url: "https://www.instagram.com/", aliases: ["instagram", "insta", "ig", "reels"] },
  { id: "whatsapp", name: "WhatsApp", cat: "CHAT", url: "https://wa.me/", aliases: ["whatsapp", "wa", "watsap"] },
  { id: "youtube", name: "YouTube", cat: "VIDEO", url: "https://m.youtube.com/", aliases: ["youtube", "yt", "utube"] },
  { id: "facebook", name: "Facebook", cat: "SOCIAL", url: "https://www.facebook.com/", aliases: ["facebook", "fb"] },
  { id: "tiktok", name: "TikTok", cat: "VIDEO", url: "https://www.tiktok.com/", aliases: ["tiktok", "tik tok"] },
  { id: "x", name: "X / Twitter", cat: "SOCIAL", url: "https://x.com/", aliases: ["twitter", "x"] },
  { id: "snapchat", name: "Snapchat", cat: "SOCIAL", url: "https://www.snapchat.com/", aliases: ["snapchat", "snap"] },
  { id: "telegram", name: "Telegram", cat: "CHAT", url: "https://t.me/", aliases: ["telegram", "tg"] },
  { id: "gmail", name: "Gmail", cat: "MAIL", url: "https://mail.google.com/", aliases: ["gmail", "email", "mail"] },
  { id: "maps", name: "Maps", cat: "NAV", url: "https://maps.google.com/", aliases: ["maps", "google maps", "map", "location"] },
  { id: "spotify", name: "Spotify", cat: "MUSIC", url: "https://open.spotify.com/", aliases: ["spotify", "music", "songs"] },
  { id: "google", name: "Google", cat: "WEB", url: "https://www.google.com/", aliases: ["google", "browser", "chrome", "search"] },
  { id: "calendar", name: "Calendar", cat: "WORK", url: "https://calendar.google.com/", aliases: ["calendar", "meetings"] },
  { id: "drive", name: "Drive", cat: "FILES", url: "https://drive.google.com/", aliases: ["drive", "google drive", "files"] },
  { id: "phone", name: "Phone", cat: "CALL", url: "tel:", aliases: ["phone", "dialer", "call"] },
  { id: "sms", name: "Messages", cat: "SMS", url: "sms:", aliases: ["messages", "sms", "text"] }
];

const APP_ICONS = {
  instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg>`,
  whatsapp: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  youtube: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2" y="5" width="20" height="14" rx="3"/><polygon points="10 9 15 12 10 15 10 9"/></svg>`,
  facebook: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>`,
  tiktok: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5"/></svg>`,
  x: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M4 4l16 16M20 4L4 20"/></svg>`,
  snapchat: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3a5 5 0 0 0-5 5v3l-2 1 2 1-1 3 3 1 3 2 3-2 3-1-1-3 2-1-2-1V8a5 5 0 0 0-5-5z"/></svg>`,
  telegram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/></svg>`,
  gmail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>`,
  maps: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  spotify: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"/><path d="M8 10.5c2.5-1 5.5-1 8 0M8.5 13.5c2-.7 4.5-.7 7 0M9.5 16.2c1.5-.4 3.5-.4 5 0"/></svg>`,
  google: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
  drive: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3l8 14H4L12 3z"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`,
  sms: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
  custom: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`
};

const SCREEN_PROMPTS = {
  describe: "Is screen/image ko ghaur se dekho aur short, clear Hinglish mein batao kya dikh raha hai aur kya important hai.",
  ocr: "Is screen/image mein jo bhi text likha hai usay bilkul accurate read karke saaf list ya lines mein likho.",
  summarize: "Is screen/image ka sirf 2 se 3 crisp lines mein summary do.",
  translate: "Is screen/image ka text simple Urdu/Hinglish mein translate karo aur matlab samjhao.",
  solve: "Is screen/image mein koi sawaal, error, ya task hai to uska exact seedha solution batao."
};

const DEFAULT_CONFIG = {
  geminiKey: "",
  model: "auto",
  resolvedModel: "",
  discoveredModels: [],
  assistantName: "ULTRON",
  nickname: "boss",
  persona: "ultron",
  lang: "Hinglish",
  length: "short",
  maxTokens: 700,
  contextTurns: 10,
  autoFallback: true,
  toolBadges: true,
  customPrompt: "",
  ttsMode: "auto",
  voiceName: "Kore",
  speechRate: 1.0,
  speechPitch: 1.0,
  volume: 1.0,
  sttLang: "en-IN",
  wakePhrase: "hey ultron",
  autoSpeak: true,
  autoListen: false,
  sfx: true,
  haptics: true,
  screenAction: "describe",
  imgWidth: 1280,
  imgQuality: 0.8,
  screenSpeak: true,
  autoOpenApp: true,
  city: "Karachi",
  tempUnit: "C",
  waCC: "92",
  cryptoIds: "bitcoin,ethereum,solana",
  ytKey: "",
  ytChannel: "",
  theme: "obsidian",
  fontSize: "normal",
  coreMode: "standard",
  clockFmt: "12h",
  showTimestamps: true,
  enterSend: true
};

const DEFAULT_DATA = {
  config: Object.assign({}, DEFAULT_CONFIG),
  customApps: [],
  tasks: [
    { id: "t1", text: "Subah morning briefing check karna", done: false },
    { id: "t2", text: "Settings → AI & KEY mein Gemini key verify karna", done: false }
  ],
  memories: [
    { id: "m1", text: "Prefers crisp, executive, short replies in Hinglish.", createdAt: new Date().toISOString() }
  ],
  contacts: {},
  history: []
};

function sanitizeKey(raw) {
  return String(raw || "").replace(/[\s"'`]+/g, "").trim();
}

const _memStore = {};
function loadState() {
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (!raw) {
      const prev =
        JSON.parse(localStorage.getItem("ultron_obsidian_v4") || "null") ||
        JSON.parse(localStorage.getItem("ultron_obsidian_v3") || "null") ||
        JSON.parse(localStorage.getItem("ultron_standalone_v2") || "null");
      if (prev) {
        raw = {
          config: Object.assign({}, DEFAULT_CONFIG, prev.config || {}),
          customApps: Array.isArray(prev.customApps) ? prev.customApps : [],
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
  merged.config = Object.assign({}, DEFAULT_CONFIG, (raw && raw.config) || {});
  merged.config.geminiKey = sanitizeKey(merged.config.geminiKey);
  if (!Array.isArray(merged.config.discoveredModels)) merged.config.discoveredModels = [];
  if (!Array.isArray(merged.customApps)) merged.customApps = [];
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
  ultron: "You are an elite, razor-sharp, composed AI command assistant with quiet authority.",
  jarvis: "You are a refined, formal, deeply competent AI butler and strategist.",
  strategist: "You are a direct, data-minded business and productivity strategist.",
  developer: "You are a senior software architect giving crisp, practical technical solutions.",
  coach: "You are a disciplined performance coach focused on immediate action.",
  friendly: "You are a warm, smart, loyal friend and daily personal assistant."
};

const WMO = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Frost fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Light snow", 73: "Snow",
  80: "Showers", 81: "Mod. showers", 82: "Heavy showers", 95: "Thunderstorm"
};

const $ = (id) => document.getElementById(id);

const rt = {
  view: "console",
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
  pendingImage: null, // { dataUrl, base64, mimeType, source }
  coreEnergy: 0,
  corePhase: 0
};

// ---------------- Installed App & Viewport ----------------
function isStandaloneMode() {
  const mq = (q) => { try { return window.matchMedia(q).matches; } catch { return false; } };
  const params = new URLSearchParams(location.search);
  return mq("(display-mode: standalone)") || mq("(display-mode: minimal-ui)") || mq("(display-mode: fullscreen)") ||
    window.navigator.standalone === true || (document.referrer && document.referrer.startsWith("android-app://")) ||
    params.get("source") === "pwa";
}
function isInstalledApp() {
  if (isStandaloneMode()) return true;
  try { return localStorage.getItem(INSTALLED_FLAG) === "1"; } catch { return false; }
}
function syncInstalledUI() {
  const installed = isInstalledApp();
  document.body.classList.toggle("is-installed", installed);
  if (installed) $("install-modal")?.classList.add("hidden");
}
try {
  window.matchMedia("(display-mode: standalone)").addEventListener("change", (e) => {
    if (e.matches) try { localStorage.setItem(INSTALLED_FLAG, "1"); } catch {}
    syncInstalledUI();
  });
} catch {}

let _baseHeight = window.innerHeight;
function syncViewport() {
  const vv = window.visualViewport;
  const h = vv ? vv.height : window.innerHeight;
  if (h > _baseHeight) _baseHeight = h;
  document.documentElement.style.setProperty("--app-h", `${Math.round(h)}px`);
  const activeTag = document.activeElement?.tagName;
  const typing = (activeTag === "INPUT" || activeTag === "TEXTAREA") && rt.view === "console";
  document.body.classList.toggle("kb-open", typing && (_baseHeight - h > 130 || h < 520));
}
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", syncViewport);
  window.visualViewport.addEventListener("scroll", syncViewport);
}
window.addEventListener("resize", syncViewport);
document.addEventListener("focusin", () => setTimeout(syncViewport, 80));
document.addEventListener("focusout", () => setTimeout(syncViewport, 120));

// ---------------- View Navigation ----------------
function switchView(name) {
  rt.view = name;
  $("view-console").classList.toggle("hidden", name !== "console");
  $("view-apps").classList.toggle("hidden", name !== "apps");
  $("view-settings").classList.toggle("hidden", name !== "settings");
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === name));
  $("btn-top-settings").classList.toggle("active", name === "settings");
  if (name === "apps") renderAppsGrid();
  if (name === "settings") { fillSettings(); renderDiagnostics(); }
  if (name === "console") setTimeout(resizeCanvas, 20);
  syncViewport();
}

function switchSettingsCat(catId) {
  document.querySelectorAll(".scat-btn").forEach((b) => b.classList.toggle("active", b.dataset.scat === catId));
  document.querySelectorAll("#view-settings .pane").forEach((p) => p.classList.toggle("hidden", p.id !== catId));
  if (catId === "s-data") renderDiagnostics();
}

// ---------------- Helpers ----------------
function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function toast(msg, ms = 2500) {
  const el = $("toast"); el.textContent = msg; el.classList.remove("hidden");
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.add("hidden"), ms);
}
function vibrate(ms = 18) {
  if (data.config.haptics && navigator.vibrate) try { navigator.vibrate(ms); } catch {}
}
function showDiag(id, kind, text) {
  const el = $(id); if (!el) return;
  el.className = "diag-box " + kind; el.textContent = text;
}
function cue(freq = 560, dur = 0.05) {
  if (!data.config.sfx) return;
  try {
    if (!rt.audioCtx) rt.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (rt.audioCtx.state === "suspended") rt.audioCtx.resume();
    const osc = rt.audioCtx.createOscillator(), g = rt.audioCtx.createGain();
    osc.type = "triangle"; osc.frequency.value = freq;
    g.gain.setValueAtTime(0.025 * (data.config.volume || 1), rt.audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0008, rt.audioCtx.currentTime + dur);
    osc.connect(g); g.connect(rt.audioCtx.destination);
    osc.start(); osc.stop(rt.audioCtx.currentTime + dur);
  } catch {}
}
function formatTime(d = new Date()) {
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: data.config.clockFmt !== "24h" });
}
function allApps() {
  return [
    ...BUILTIN_APPS,
    ...data.customApps.map((c) => ({
      id: c.id, name: c.name, cat: "CUSTOM", url: c.url, custom: true,
      aliases: [c.name.toLowerCase()]
    }))
  ];
}
function activeModelLabel() {
  const m = data.config.model === "auto" ? (data.config.resolvedModel || "AUTO") : data.config.model;
  return m.toUpperCase();
}
function setMode(mode, label) {
  rt.mode = mode;
  document.body.dataset.state = mode;
  const nick = (data.config.nickname || "boss").toUpperCase();
  const stateMap = { idle: "READY", listening: "LISTEN", thinking: "THINK", speaking: "SPEAK", error: "ALERT" };
  const statusMap = {
    idle: rt.wakeEnabled ? `WAKE ACTIVE · '${(data.config.wakePhrase || "hey ultron").toUpperCase()}'` : "STANDBY · TAP SPEAK OR TYPE",
    listening: `LISTENING · BOLIYE ${nick}`,
    thinking: "PROCESSING...",
    speaking: `SPEAKING · ${data.config.voiceName.toUpperCase()}`,
    error: "ERROR · CHECK SETTINGS"
  };
  $("hdr-state").textContent = stateMap[mode] || "READY";
  $("core-status").textContent = label || statusMap[mode] || "STANDBY";
}

function applyUI() {
  syncInstalledUI();
  const c = data.config;
  document.body.dataset.theme = c.theme || "obsidian";
  document.body.dataset.font = c.fontSize || "normal";
  document.body.dataset.core = c.coreMode || "standard";
  document.body.classList.toggle("hide-timestamps", !c.showTimestamps);
  document.querySelectorAll(".theme-opt").forEach((b) => b.classList.toggle("active", b.dataset.pickTheme === (c.theme || "obsidian")));

  const bgVal = getComputedStyle(document.body).getPropertyValue("--bg").trim() || "#07080b";
  const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.setAttribute("content", bgVal);

  const aName = (c.assistantName || "ULTRON").toUpperCase();
  $("hdr-brand").textContent = aName;
  document.title = `${aName} // AI Command Console`;
  $("hdr-sub").textContent = `${activeModelLabel()} · ${c.voiceName.toUpperCase()}`;
  $("key-banner").classList.toggle("hidden", !!c.geminiKey);

  $("tel-key").textContent = c.geminiKey ? "READY" : "OFF";
  $("tel-key").style.color = c.geminiKey ? "var(--green)" : "var(--amber)";
  const count = allApps().length;
  $("tel-apps").textContent = String(count);
  $("apps-count-label").textContent = `${count} APPS READY`;
  $("tel-tasks").textContent = String(data.tasks.filter((t) => !t.done).length);
  $("tel-mem").textContent = String(data.memories.length);

  const bk = $("badge-key");
  bk.textContent = c.geminiKey ? "SAVED" : "MISSING";
  bk.className = "badge" + (c.geminiKey ? " ok" : "");

  $("btn-audio").classList.toggle("active", !!c.autoSpeak);
  $("btn-audio").setAttribute("aria-pressed", String(!!c.autoSpeak));
  $("audio-lbl").textContent = c.autoSpeak ? "AUDIO ON" : "MUTED";
  resizeCanvas();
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
    if (!seen.has(m)) { base.push({ id: m, label: m }); seen.add(m); }
  }
  sel.innerHTML = base.map((o) => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join("");
  sel.value = seen.has(cur) ? cur : "auto";
}

// =====================================================================
// App Launcher (Opens Instagram & All Apps Directly!)
// =====================================================================
function findAppByName(query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return null;
  const list = allApps();
  return list.find((a) => a.id === q || a.name.toLowerCase() === q) ||
    list.find((a) => (a.aliases || []).some((al) => q === al || q.includes(al))) ||
    list.find((a) => a.name.toLowerCase().includes(q) || q.includes(a.name.toLowerCase()));
}

function matchAppOpenCommand(text) {
  const raw = String(text || "").trim().toLowerCase();
  // Matches: "instagram kholo", "open youtube", "whatsapp pe jao", "launch maps", "insta chala do"
  const verbs = /(?:khol(?:o|do|na|iye)?|open|launch|start|chala\s*do|pe\s*jao|par\s*jao|jao)/i;
  if (!verbs.test(raw) && !allApps().some((a) => a.aliases?.includes(raw) || a.name.toLowerCase() === raw)) {
    return null;
  }
  return findAppByName(raw);
}

function launchApp(appObj, silent = false) {
  if (!appObj || !appObj.url) return false;
  vibrate(15);
  cue(620, 0.045);
  if (!silent) toast(`Opening ${appObj.name}...`);
  try {
    if (appObj.url.startsWith("tel:") || appObj.url.startsWith("sms:") || appObj.url.startsWith("mailto:")) {
      window.location.href = appObj.url;
    } else {
      const win = window.open(appObj.url, "_blank", "noopener,noreferrer");
      if (!win && data.config.autoOpenApp) {
        // Fallback same-tab navigation if popup blocker blocks target=_blank
        window.location.href = appObj.url;
      }
    }
  } catch {
    try { window.location.href = appObj.url; } catch {}
  }
  return true;
}

function renderAppsGrid(filter = "") {
  const grid = $("apps-grid");
  const q = filter.trim().toLowerCase();
  const list = allApps().filter((a) => !q || a.name.toLowerCase().includes(q) || a.cat.toLowerCase().includes(q));
  grid.innerHTML = "";
  if (!list.length) {
    grid.innerHTML = `<div class="hint" style="grid-column:1/-1;">Koi matching app nahi mili.</div>`;
    return;
  }
  list.forEach((app) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "app-tile";
    btn.innerHTML = `
      <div class="app-tile-icon">${APP_ICONS[app.id] || APP_ICONS.custom}</div>
      <div class="app-tile-name">${esc(app.name)}</div>
      <div class="app-tile-tag">${esc(app.cat)}</div>`;
    btn.onclick = () => launchApp(app);
    grid.appendChild(btn);
  });
}

function renderCustomAppsList() {
  const el = $("custom-apps-list");
  if (!data.customApps.length) { el.innerHTML = `<div class="hint">No custom apps added yet.</div>`; return; }
  el.innerHTML = "";
  data.customApps.forEach((c) => {
    const row = document.createElement("div"); row.className = "list-item";
    const sp = document.createElement("span");
    sp.innerHTML = `<strong>${esc(c.name)}</strong><br><small class="mono" style="color:var(--muted);">${esc(c.url)}</small>`;
    const del = document.createElement("button"); del.className = "del-btn"; del.textContent = "DEL";
    del.onclick = () => {
      data.customApps = data.customApps.filter((x) => x.id !== c.id);
      saveState(); applyUI(); renderCustomAppsList();
    };
    row.append(sp, del); el.appendChild(row);
  });
}

// =====================================================================
// Screen Reader / Vision (Live Screen Share + Screenshot + Camera)
// =====================================================================
function openScreenModal() { $("screen-modal").classList.remove("hidden"); }
function closeScreenModal() { $("screen-modal").classList.add("hidden"); }

function compressImageToPending(sourceCanvas, sourceLabel) {
  const maxW = Number(data.config.imgWidth) || 1280;
  const qual = Number(data.config.imgQuality) || 0.8;
  let w = sourceCanvas.width, h = sourceCanvas.height;
  if (w > maxW) {
    h = Math.round(h * (maxW / w));
    w = maxW;
  }
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d").drawImage(sourceCanvas, 0, 0, w, h);
  const dataUrl = c.toDataURL("image/jpeg", qual);
  const base64 = dataUrl.split(",")[1];
  rt.pendingImage = { dataUrl, base64, mimeType: "image/jpeg", source: sourceLabel };
  $("attach-img").src = dataUrl;
  $("attach-label").textContent = `${sourceLabel.toUpperCase()} (${w}×${h}) · READY`;
  $("attach-preview").classList.remove("hidden");
  switchView("console");
}

function clearPendingImage() {
  rt.pendingImage = null;
  $("attach-preview").classList.add("hidden");
  $("attach-img").removeAttribute("src");
}

async function captureLiveScreen() {
  closeScreenModal();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
    toast("Is device pe Live Screen Share nahi — Screenshot upload karein.", 3200);
    $("input-screenshot-file").click();
    return;
  }
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: "always" }, audio: false });
    const video = document.createElement("video");
    video.srcObject = stream;
    video.muted = true;
    await video.play();
    await new Promise((r) => setTimeout(r, 250));
    const frame = document.createElement("canvas");
    frame.width = video.videoWidth || 1280;
    frame.height = video.videoHeight || 720;
    frame.getContext("2d").drawImage(video, 0, 0, frame.width, frame.height);
    stream.getTracks().forEach((t) => t.stop());
    compressImageToPending(frame, "Live Screen");
    // Auto-read immediately!
    const defaultPrompt = SCREEN_PROMPTS[data.config.screenAction] || SCREEN_PROMPTS.describe;
    handleMessage(defaultPrompt, true);
  } catch (err) {
    if (stream) stream.getTracks().forEach((t) => t.stop());
    if (err.name !== "NotAllowedError") {
      toast("Screen capture fail hua — Screenshot upload try karein.", 3000);
    }
  }
}

function handleImageFilePicked(file, label) {
  if (!file) return;
  closeScreenModal();
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth || img.width;
      c.height = img.naturalHeight || img.height;
      c.getContext("2d").drawImage(img, 0, 0);
      compressImageToPending(c, label);
      toast("Image attached! Enter dabayein ya sawaal likhein.");
      // Focus input so user can ask custom question or submit default
      $("chat-input").placeholder = "Is screen ke baare mein poochhein (ya Send dabayein)...";
      $("chat-input").focus();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

// =====================================================================
// Gemini Model Discovery & Diagnostics
// =====================================================================
function explainGeminiError(status, rawMsg) {
  const m = String(rawMsg || ""), low = m.toLowerCase();
  if (status === 400 && (low.includes("api key") || low.includes("api_key_invalid"))) {
    return "Key galat hai — Google AI Studio se poori key dobara copy karein.";
  }
  if (status === 403 || low.includes("permission") || low.includes("blocked") || low.includes("location")) {
    return `Access error (${status}): ${m || "API disabled ya region restricted."}`;
  }
  if (status === 404 || low.includes("not found") || low.includes("deprecated")) {
    return `Model available nahi (${m}). Auto mode switch karega.`;
  }
  if (status === 429 || low.includes("quota") || low.includes("rate")) {
    return "Rate limit/quota hit hua — 30 sec baad retry karein.";
  }
  if (low.includes("failed to fetch") || low.includes("networkerror")) {
    return "Network/adblock error. Internet check karein.";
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
  let best = MODEL_PRIORITY.find((p) => all.includes(p)) || all.find((id) => id.includes("flash-lite")) || all.find((id) => id.includes("flash")) || all[0] || "gemini-3.5-flash-lite";
  data.config.discoveredModels = all.slice(0, 12);
  data.config.resolvedModel = best;
  saveState(); populateModelSelect();
  return { best, all };
}

// =====================================================================
// Canvas Acoustic Core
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
  const w = rect.width, h = rect.height;
  if (w > 0 && h > 0) {
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.45;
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
    const g = ctx.createRadialGradient(cx, cy - R * 0.2, R * 0.08, cx, cy, R);
    g.addColorStop(0, "#171b24"); g.addColorStop(1, "#090b10");
    ctx.beginPath(); ctx.arc(cx, cy, R * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = `rgba(${col.accentRgb}, 0.2)`; ctx.stroke();

    const tickCount = w < 90 ? 36 : 60;
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2 - Math.PI / 2;
      const major = i % (w < 90 ? 6 : 5) === 0;
      const r1 = R * (major ? 0.84 : 0.89);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95);
      ctx.strokeStyle = major ? `rgba(${col.accentRgb}, 0.45)` : `rgba(${col.accentRgb}, 0.14)`;
      ctx.lineWidth = major ? 1.1 : 0.7; ctx.stroke();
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

    const bars = w < 90 ? 11 : 15, span = R * 0.86, maxH = R * (0.48 + rt.coreEnergy * 0.36);
    for (let i = 0; i < bars; i++) {
      const n = (i / (bars - 1)) * 2 - 1, env = Math.max(0.1, Math.pow(1 - Math.abs(n), 1.4));
      let amp = env * (0.28 + Math.sin(rt.corePhase * 2.6 + i * 0.6) * 0.1);
      if (rt.analyser && rt.analyserBins && rt.mode === "speaking") amp = env * (0.22 + (rt.analyserBins[Math.floor(Math.abs(n) * rt.analyserBins.length * 0.55)] / 255) * 1.15);
      else if (active) amp = env * (0.36 + Math.abs(Math.sin(rt.corePhase * 4.2 + i * 0.65)) * 0.8);
      else if (rt.mode === "thinking") amp = env * (0.22 + Math.abs(Math.sin(rt.corePhase * 5 - i * 0.5)) * 0.45);
      const bh = Math.max(3, amp * maxH), x = cx + n * (span / 2);
      ctx.beginPath(); ctx.moveTo(x, cy - bh / 2); ctx.lineTo(x, cy + bh / 2);
      ctx.lineWidth = w < 90 ? 1.8 : 2; ctx.lineCap = "round";
      ctx.strokeStyle = Math.abs(n) < 0.35 ? stroke : `rgba(${col.accentRgb}, ${0.42 + env * 0.45})`; ctx.stroke();
    }
  }
  requestAnimationFrame(drawCore);
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();
requestAnimationFrame(drawCore);

// ---------------- Voice Synthesis ----------------
function stopSpeaking() {
  if (rt.activeAudio) { try { rt.activeAudio.pause(); } catch {} rt.activeAudio = null; }
  rt.analyser = null; rt.analyserBins = null;
  try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch {}
}
function cleanSpeech(t) { return String(t || "").replace(/https?:\/\/\S+/g, "").replace(/[*_`#>~|]/g, "").replace(/\s+/g, " ").trim().slice(0, 720); }
function pcmToWavUrl(b64, rate = 24000) {
  const bin = atob(b64), len = bin.length, buf = new ArrayBuffer(44 + len), v = new DataView(buf);
  const s = (o, str) => { for (let i = 0; i < str.length; i++) v.setUint8(o + i, str.charCodeAt(i)); };
  s(0, "RIFF"); v.setUint32(4, 36 + len, true); s(8, "WAVE"); s(12, "fmt "); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, len, true);
  for (let i = 0; i < len; i++) v.setUint8(44 + i, bin.charCodeAt(i));
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}
function speakBrowser(text, onDone) {
  if (!("speechSynthesis" in window)) { onDone?.(); return; }
  const u = new SpeechSynthesisUtterance(cleanSpeech(text));
  u.lang = data.config.sttLang || "en-IN";
  u.rate = Number(data.config.speechRate) || 1.0;
  u.pitch = Number(data.config.speechPitch) || 1.0;
  u.volume = Number(data.config.volume) || 1.0;
  u.onstart = () => setMode("speaking", "SPEAKING · SYSTEM VOICE");
  u.onend = u.onerror = () => onDone?.();
  window.speechSynthesis.speak(u);
}
async function speakText(text, forceVoice, onDone, isScreen = false) {
  if (isScreen && !data.config.screenSpeak && !forceVoice) { onDone?.(); return; }
  if (!isScreen && !data.config.autoSpeak && !forceVoice) { onDone?.(); return; }
  stopSpeaking();
  const clean = cleanSpeech(text);
  if (!clean) { onDone?.(); return; }
  const mode = data.config.ttsMode || "auto", key = sanitizeKey(data.config.geminiKey);
  if (mode === "browser" || !key) {
    if (mode === "gemini" && !key) { onDone?.(); return; }
    speakBrowser(clean, onDone); return;
  }
  const vName = forceVoice || data.config.voiceName || "Kore";
  for (const ttsModel of TTS_MODEL_CHAIN) {
    try {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${ttsModel}:generateContent?key=${encodeURIComponent(key)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `Speak naturally in a clear ${data.config.lang} tone: ${clean}` }] }],
          generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: vName } } } }
        })
      });
      if (!resp.ok) continue;
      const json = await resp.json();
      const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (!part) continue;
      const rm = String(part.inlineData.mimeType || "").match(/rate=(\d+)/);
      const url = pcmToWavUrl(part.inlineData.data, rm ? Number(rm[1]) : 24000);
      const audio = new Audio(url);
      audio.playbackRate = Number(data.config.speechRate) || 1.0;
      audio.volume = Number(data.config.volume) || 1.0;
      rt.activeAudio = audio;
      try {
        if (!rt.audioCtx) rt.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (rt.audioCtx.state === "suspended") rt.audioCtx.resume();
        const src = rt.audioCtx.createMediaElementSource(audio), an = rt.audioCtx.createAnalyser(); an.fftSize = 64;
        src.connect(an); an.connect(rt.audioCtx.destination);
        rt.analyser = an; rt.analyserBins = new Uint8Array(an.frequencyBinCount);
      } catch {}
      audio.onplay = () => setMode("speaking", `SPEAKING · ${vName.toUpperCase()}`);
      audio.onended = () => { rt.analyser = null; URL.revokeObjectURL(url); rt.activeAudio = null; onDone?.(); };
      audio.onerror = () => { rt.analyser = null; rt.activeAudio = null; speakBrowser(clean, onDone); };
      await audio.play(); return;
    } catch {}
  }
  if (mode !== "gemini") speakBrowser(clean, onDone); else onDone?.();
}

// =====================================================================
// Tools (Weather, Markets, YouTube, WhatsApp, Memory, Tasks, Timers, Apps)
// =====================================================================
async function toolWeather(city) {
  const target = (city || data.config.city || "Karachi").trim();
  const gJson = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(target)}&count=1&format=json`)).json();
  if (!gJson.results?.length) return { ok: false, error: `City "${target}" nahi mili.` };
  const loc = gJson.results[0];
  const unit = data.config.tempUnit === "F" ? "fahrenheit" : "celsius";
  const cur = (await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&temperature_unit=${unit}&timezone=auto`)).json()).current || {};
  return { ok: true, city: loc.name, country: loc.country || "", unit: data.config.tempUnit === "F" ? "°F" : "°C", temp: cur.temperature_2m, feels: cur.apparent_temperature, humidity: cur.relative_humidity_2m, wind: cur.wind_speed_10m, condition: WMO[cur.weather_code] || "Mixed" };
}
async function toolCrypto(ids) {
  const list = ids || data.config.cryptoIds || "bitcoin,ethereum,solana";
  const resp = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(list)}&vs_currencies=usd&include_24hr_change=true`);
  if (!resp.ok) throw new Error("Market feed unavailable");
  return { ok: true, coins: await resp.json() };
}
async function toolYouTube(channelInput) {
  const key = sanitizeKey(data.config.ytKey), target = (channelInput || data.config.ytChannel || "").trim();
  if (!key || !target) return { ok: false, error: "Settings → Apps & Tools mein YouTube API key aur @handle add karein." };
  const param = target.startsWith("@") ? `forHandle=${encodeURIComponent(target)}` : `id=${encodeURIComponent(target)}`;
  const json = await (await fetch(`https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&${param}&key=${encodeURIComponent(key)}`)).json();
  const ch = json.items?.[0];
  if (!ch) return { ok: false, error: json.error?.message || `Channel "${target}" nahi mila.` };
  return { ok: true, title: ch.snippet?.title || target, handle: ch.snippet?.customUrl || "", subs: Number(ch.statistics?.subscriberCount || 0), views: Number(ch.statistics?.viewCount || 0), videos: Number(ch.statistics?.videoCount || 0) };
}
function toolWhatsApp(recipient, message) {
  let digits = String(recipient || "").replace(/\D/g, "");
  if (digits.length < 7) {
    const low = String(recipient || "").trim().toLowerCase();
    const hit = Object.entries(data.contacts).find(([k]) => k.toLowerCase() === low || k.toLowerCase().includes(low));
    if (hit) digits = String(hit[1]).replace(/\D/g, "");
  }
  if (digits.length < 7) return { ok: false, error: `"${recipient}" ka number nahi mila — Settings → Tasks & Data mein contact save karein.` };
  const cc = data.config.waCC || "92";
  if (digits.startsWith("0")) digits = cc + digits.slice(1);
  else if (digits.length === 10) digits = cc + digits;
  const msg = String(message || "Assalam o alaikum").trim();
  return { ok: true, phone: digits, message: msg, url: `https://wa.me/${digits}?text=${encodeURIComponent(msg)}` };
}
function addMemory(text) {
  const clean = String(text || "").trim(); if (!clean) return { ok: false };
  if (!data.memories.some((m) => m.text.toLowerCase() === clean.toLowerCase())) {
    data.memories.push({ id: "m_" + Date.now().toString(36), text: clean, createdAt: new Date().toISOString() });
    saveState(); applyUI();
  }
  return { ok: true, text: clean };
}
function addTask(text) {
  const clean = String(text || "").trim(); if (!clean) return { ok: false };
  data.tasks.unshift({ id: "t_" + Date.now().toString(36), text: clean, done: false });
  saveState(); applyUI(); return { ok: true, text: clean };
}
function addTimer(seconds, label = "Timer") {
  rt.timers.push({ id: "tm_" + Date.now().toString(36), label, endAt: Date.now() + seconds * 1000 });
  renderTimers(); cue(740, 0.08); return { ok: true, seconds, label };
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
      cue(880, 0.12); setTimeout(() => cue(1040, 0.14), 160); vibrate(60);
      const msg = `${data.config.nickname || "Boss"}, timer "${t.label}" complete ho gaya.`;
      appendMessage("ultron", msg); speakText(msg, null, () => afterReply());
    });
  }
  renderTimers();
}, 1000);

// =====================================================================
// Gemini Multimodal + Function Calling Brain
// =====================================================================
const GEMINI_TOOLS = [{
  functionDeclarations: [
    { name: "open_app", description: "Open an installed app or website directly (e.g. Instagram, WhatsApp, YouTube, Facebook, TikTok, X, Snapchat, Telegram, Gmail, Maps, Spotify, Google, Calendar, Drive, Phone, Messages, or custom apps).", parameters: { type: "OBJECT", properties: { app_name: { type: "STRING" } }, required: ["app_name"] } },
    { name: "get_weather", description: "Get live weather for a city", parameters: { type: "OBJECT", properties: { city: { type: "STRING" } } } },
    { name: "get_crypto_prices", description: "Get live crypto prices in USD", parameters: { type: "OBJECT", properties: { ids: { type: "STRING" } } } },
    { name: "get_youtube_stats", description: "Get YouTube channel stats", parameters: { type: "OBJECT", properties: { channel: { type: "STRING" } } } },
    { name: "create_whatsapp_link", description: "Create a clickable wa.me WhatsApp chat link", parameters: { type: "OBJECT", properties: { recipient: { type: "STRING" }, message: { type: "STRING" } }, required: ["recipient", "message"] } },
    { name: "remember_fact", description: "Save a personal fact into memory", parameters: { type: "OBJECT", properties: { fact: { type: "STRING" } }, required: ["fact"] } },
    { name: "add_task", description: "Add a task item to the checklist", parameters: { type: "OBJECT", properties: { text: { type: "STRING" } }, required: ["text"] } },
    { name: "set_timer", description: "Set a countdown timer in seconds", parameters: { type: "OBJECT", properties: { seconds: { type: "INTEGER" }, label: { type: "STRING" } }, required: ["seconds"] } }
  ]
}];

function buildSystemPrompt() {
  const c = data.config;
  const aName = c.assistantName || "ULTRON";
  const persona = PERSONAS[c.persona] || PERSONAS.ultron;
  const lenRule = c.length === "short" ? "Keep answers crisp (1-3 short sentences)."
    : c.length === "medium" ? "Keep answers clear (3-5 sentences)."
    : "Give thorough, detailed answers.";
  const appNames = allApps().map((a) => a.name).join(", ");
  return `Your name is ${aName}. ${persona}
Call the user "${c.nickname || "boss"}".
Always understand and reply in ${c.lang}. ${lenRule}
Avoid heavy markdown symbols (** or ###) so voice replies sound clean.
When the user asks to open any app (like Instagram, YouTube, WhatsApp, Maps, TikTok, etc.), immediately call open_app.
When the user sends a screen capture or photo, read it carefully and answer directly.
When the user says "yaad rakhna" or shares a personal fact, call remember_fact.
Available apps: ${appNames}
Current time: ${new Date().toString()}
City: ${c.city}
${c.customPrompt ? "Custom directive: " + c.customPrompt : ""}

ACTIVE TASKS:
${data.tasks.filter((t) => !t.done).map((t) => `- ${t.text}`).join("\n") || "None"}

MEMORY:
${data.memories.map((m) => `- ${m.text}`).join("\n") || "None"}

WHATSAPP CONTACTS:
${Object.entries(data.contacts).map(([k, v]) => `${k}: ${v}`).join(", ") || "None"}`;
}

async function execTool(name, args) {
  try {
    if (name === "open_app") {
      const app = findAppByName(args.app_name);
      if (!app) return { res: { ok: false, error: `App "${args.app_name}" list mein nahi mili.` }, card: null };
      if (data.config.autoOpenApp) launchApp(app, true);
      return { res: { ok: true, opened: app.name, url: app.url }, card: { type: "app_launch", data: app } };
    }
    if (name === "get_weather") { const r = await toolWeather(args.city); return { res: r, card: r.ok ? { type: "weather", data: r } : null }; }
    if (name === "get_crypto_prices") { const r = await toolCrypto(args.ids); return { res: r, card: r.ok ? { type: "crypto", data: r.coins } : null }; }
    if (name === "get_youtube_stats") { const r = await toolYouTube(args.channel); return { res: r, card: r.ok ? { type: "youtube", data: r } : null }; }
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
    generationConfig: { maxOutputTokens: Number(data.config.maxTokens) || 700 }
  };
  if (useTools) payload.tools = GEMINI_TOOLS;
  const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(key)}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
  });
  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) { const err = new Error(json.error?.message || `HTTP ${resp.status}`); err.status = resp.status; throw err; }
  return json;
}

async function callGemini(userText, imageObj = null) {
  const key = sanitizeKey(data.config.geminiKey);
  if (!key) throw new Error("Gemini API key missing hai.");
  let candidates = [];
  if (data.config.model && data.config.model !== "auto") candidates.push(data.config.model);
  else {
    if (!data.config.resolvedModel) {
      try { await discoverModels(key); } catch (e) { if (e.status === 400 || e.status === 403) throw e; }
    }
    if (data.config.resolvedModel) candidates.push(data.config.resolvedModel);
  }
  if (data.config.autoFallback) {
    for (const m of [...(data.config.discoveredModels || []), ...MODEL_PRIORITY]) {
      if (m && !candidates.includes(m)) candidates.push(m);
    }
  }

  const userParts = [];
  if (imageObj && imageObj.base64) {
    userParts.push({ inlineData: { mimeType: imageObj.mimeType || "image/jpeg", data: imageObj.base64 } });
  }
  userParts.push({ text: userText });

  const turnsKeep = Math.max(4, Math.min(24, Number(data.config.contextTurns) || 10));
  let lastErr = null;
  for (const modelId of candidates.slice(0, 4)) {
    const contents = [...data.history.slice(-turnsKeep), { role: "user", parts: userParts }];
    const cards = [], toolsUsed = [];
    let reply = "", useTools = true;
    try {
      for (let hop = 0; hop < 3; hop++) {
        let json;
        try { json = await generateWithModel(key, modelId, contents, useTools); }
        catch (err) {
          if (useTools && err.status === 400 && String(err.message).toLowerCase().includes("tool")) {
            useTools = false; json = await generateWithModel(key, modelId, contents, false);
          } else throw err;
        }
        const parts = json.candidates?.[0]?.content?.parts || [];
        const fnCalls = parts.filter((p) => p.functionCall);
        if (!fnCalls.length) { reply = parts.map((p) => p.text || "").join("").trim(); break; }
        contents.push({ role: "model", parts });
        const fnResps = [];
        for (const p of fnCalls) {
          toolsUsed.push(p.functionCall.name);
          const { res, card } = await execTool(p.functionCall.name, p.functionCall.args || {});
          if (card) cards.push(card);
          const fr = { name: p.functionCall.name, response: { result: res } };
          if (p.functionCall.id) fr.id = p.functionCall.id;
          fnResps.push({ functionResponse: fr });
        }
        contents.push({ role: "user", parts: fnResps });
      }
      data.config.resolvedModel = modelId;
      if (!reply) reply = `Ho gaya ${data.config.nickname || "boss"}.`;
      data.history.push({ role: "user", parts: [{ text: imageObj ? `[Screen Image] ${userText}` : userText }] });
      data.history.push({ role: "model", parts: [{ text: reply }] });
      data.history = data.history.slice(-24);
      saveState(); applyUI();
      return { reply, cards, toolsUsed };
    } catch (err) {
      lastErr = err;
      const low = String(err.message || "").toLowerCase();
      if (data.config.autoFallback && (err.status === 404 || low.includes("not found") || low.includes("deprecated") || low.includes("no longer available"))) continue;
      throw new Error(explainGeminiError(err.status, err.message));
    }
  }
  throw new Error(explainGeminiError(lastErr?.status || 404, lastErr?.message || "Koi active model nahi mila."));
}

// =====================================================================
// Cards & Transcript Rendering
// =====================================================================
function buildCardHtml(card) {
  const d = card.data || {};
  if (card.type === "app_launch") {
    return `<div class="card"><div class="card-head"><span class="tag">APP LAUNCHER</span><span>${esc(d.cat || "APP")}</span></div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <strong>${esc(d.name)}</strong>
        <a class="card-btn primary" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">OPEN ${esc(d.name.toUpperCase())} ↗</a>
      </div></div>`;
  }
  if (card.type === "weather") {
    return `<div class="card"><div class="card-head"><span class="tag">WEATHER · ${esc(d.city)}</span><span>${esc(d.country)}</span></div>
      <div style="display:flex;justify-content:space-between;align-items:baseline;"><strong class="mono" style="font-size:20px;">${esc(d.temp)}${esc(d.unit || "°C")}</strong><span>${esc(d.condition)}</span></div>
      <div class="mono" style="font-size:10.5px;color:var(--muted);">FEELS ${esc(d.feels)}${esc(d.unit || "°C")} · HUM ${esc(d.humidity)}% · WIND ${esc(d.wind)} km/h</div></div>`;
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

function appendMessage(role, text, opts = {}) {
  const wrap = document.createElement("div");
  wrap.className = `msg ${role}`;
  const who = role === "user" ? (data.config.nickname || "BOSS").toUpperCase() : (data.config.assistantName || "ULTRON").toUpperCase();
  const meta = document.createElement("div");
  meta.className = "msg-meta";
  meta.innerHTML = `<span>${esc(who)}</span><span class="msg-time">${formatTime()}</span>`;
  if (data.config.toolBadges && opts.toolsUsed?.length) {
    meta.innerHTML += `<span class="msg-tool-badge">${esc(opts.toolsUsed.join(", ").toUpperCase())}</span>`;
  }
  if (role === "ultron" && text) {
    const sp = document.createElement("button"); sp.className = "msg-action-mini"; sp.type = "button"; sp.textContent = "SPEAK";
    sp.onclick = () => speakText(text, null, () => afterReply());
    const cp = document.createElement("button"); cp.className = "msg-action-mini"; cp.type = "button"; cp.textContent = "COPY";
    cp.onclick = () => copyText(text);
    meta.append(sp, cp);
  }
  wrap.appendChild(meta);
  if (opts.imageUrl) {
    const img = document.createElement("img");
    img.src = opts.imageUrl; img.className = "msg-img-thumb"; img.alt = "Screen capture";
    wrap.appendChild(img);
  }
  const bub = document.createElement("div"); bub.className = "bubble"; bub.textContent = text;
  wrap.appendChild(bub);

  for (const c of opts.cards || []) {
    const h = buildCardHtml(c); if (!h) continue;
    const holder = document.createElement("div"); holder.style.width = "100%"; holder.innerHTML = h;
    if (c.type === "whatsapp_form") {
      holder.querySelector(".wa-go").onclick = () => {
        const res = toolWhatsApp(holder.querySelector(".wa-to").value.trim(), holder.querySelector(".wa-msg").value.trim() || "Assalam o alaikum");
        if (res.ok) appendMessage("ultron", `Link ready ${data.config.nickname}.`, { cards: [{ type: "whatsapp", data: res }] });
        else toast(res.error, 3200);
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

// =====================================================================
// Message Pipeline
// =====================================================================
function afterReply() {
  setMode("idle");
  if (data.config.autoListen && !rt.recording && rt.view === "console") {
    setTimeout(() => startPTT(), 300);
  } else if (rt.wakeEnabled) {
    rt.wakePaused = false; startWakeLoop();
  }
}

async function handleMessage(raw, isScreenRead = false) {
  const attached = rt.pendingImage;
  const text = String(raw || "").trim() || (attached ? (SCREEN_PROMPTS[data.config.screenAction] || SCREEN_PROMPTS.describe) : "");
  if (!text) return;
  if (attached) clearPendingImage();
  $("chat-input").placeholder = "Bolein, 'Instagram kholo', ya screen poochhein...";

  pauseWakeTemp(); stopSpeaking(); cue(480, 0.04); vibrate(10);
  $("live-caption").textContent = "";
  appendMessage("user", text, { imageUrl: attached?.dataUrl });
  setMode("thinking", attached ? "READING SCREEN..." : "PROCESSING...");

  // Fast direct app-launch shortcut (works INSTANTLY — e.g. "Instagram kholo" goes straight to Instagram!)
  if (!attached) {
    const targetApp = matchAppOpenCommand(text);
    if (targetApp && text.split(/\s+/).length <= 5) {
      if (data.config.autoOpenApp) launchApp(targetApp, true);
      const msg = `${targetApp.name} open kar raha hoon ${data.config.nickname || "boss"}.`;
      appendMessage("ultron", msg, { cards: [{ type: "app_launch", data: targetApp }], toolsUsed: ["open_app"] });
      return speakText(msg, null, () => afterReply());
    }
  }

  const localCards = [];
  const yaad = !attached && text.match(/^(?:(?:hey|ok|hi)\s+\w+[\s,:-]+)?(?:yaad\s+rakh(?:na|o|iye)?|remember(?:\s+that)?)\s*[:,.-]?\s+(.+)$/i);
  if (yaad) {
    const saved = addMemory(yaad[1]);
    if (saved.ok) localCards.push({ type: "memory", data: saved });
  }

  if (!sanitizeKey(data.config.geminiKey)) {
    const low = text.toLowerCase(), nick = data.config.nickname || "boss";
    if (attached) {
      const r = `Screen read karne ke liye Settings → AI & KEY mein Gemini API key add karein ${nick}.`;
      appendMessage("ultron", r); return speakText(r, null, () => afterReply());
    }
    if (yaad) { const r = `Yaad rakh liya ${nick}: "${yaad[1]}".`; appendMessage("ultron", r, { cards: localCards }); return speakText(r, null, () => afterReply()); }
    const tm = low.match(/(\d+)\s*(min|minute|sec|second)/);
    if (tm && low.includes("timer")) { addTimer(tm[2].startsWith("min") ? Number(tm[1]) * 60 : Number(tm[1]), `${tm[1]} ${tm[2]}`); const r = `Timer set ${nick}.`; appendMessage("ultron", r); return speakText(r, null, () => afterReply()); }
    if (low.includes("weather") || low.includes("mausam")) return runAction("weather");
    if (low.includes("briefing")) return runAction("briefing");
    if (low.includes("crypto") || low.includes("market") || low.includes("btc")) return runAction("crypto");
    if (low.includes("youtube")) return runAction("youtube");
    if (low.includes("whatsapp")) return runAction("whatsapp");
    const r = `AI chat & Screen Reader ke liye Settings (⚙) → AI & KEY mein Gemini API key add karein ${nick}.`;
    appendMessage("ultron", r); return speakText(r, null, () => afterReply());
  }

  try {
    const { reply, cards, toolsUsed } = await callGemini(text, attached);
    appendMessage("ultron", reply, { cards: [...localCards, ...cards], toolsUsed: attached ? ["screen_vision", ...toolsUsed] : toolsUsed });
    speakText(reply, null, () => afterReply(), isScreenRead || !!attached);
  } catch (err) {
    setMode("error", "API ERROR · CHECK KEY");
    appendMessage("ultron", `Error ${data.config.nickname}: ${err.message}`, { cards: localCards });
    setTimeout(() => afterReply(), 2000);
  }
}

async function runAction(action) {
  pauseWakeTemp(); stopSpeaking();
  const nick = data.config.nickname || "boss";
  if (action === "screen") return openScreenModal();
  if (action === "open_instagram") {
    const ig = findAppByName("instagram");
    launchApp(ig);
    appendMessage("ultron", `Instagram open kar raha hoon ${nick}.`, { cards: [{ type: "app_launch", data: ig }], toolsUsed: ["open_app"] });
    return;
  }
  if (action === "whatsapp") { appendMessage("ultron", `Number ya saved contact likhein ${nick}:`, { cards: [{ type: "whatsapp_form" }] }); return afterReply(); }
  if (action === "timer") { addTimer(300, "5m Timer"); const msg = `5 minute timer started ${nick}.`; appendMessage("ultron", msg); return speakText(msg, null, () => afterReply()); }
  if (action === "weather") {
    setMode("thinking", "WEATHER...");
    try { const w = await toolWeather(); if (!w.ok) throw new Error(w.error); const m = `${w.city}: ${w.temp}${w.unit}, ${w.condition}.`; appendMessage("ultron", m, { cards: [{ type: "weather", data: w }], toolsUsed: ["weather"] }); return speakText(m, null, () => afterReply()); }
    catch (e) { appendMessage("ultron", `Weather error: ${e.message}`); return afterReply(); }
  }
  if (action === "crypto") {
    setMode("thinking", "MARKETS...");
    try { const c = await toolCrypto(); const m = `BTC $${Number(c.coins.bitcoin?.usd || 0).toLocaleString()}.`; appendMessage("ultron", m, { cards: [{ type: "crypto", data: c.coins }], toolsUsed: ["markets"] }); return speakText(m, null, () => afterReply()); }
    catch (e) { appendMessage("ultron", `Market error: ${e.message}`); return afterReply(); }
  }
  if (action === "youtube") {
    setMode("thinking", "YOUTUBE...");
    try { const y = await toolYouTube(); if (!y.ok) { appendMessage("ultron", y.error); return afterReply(); } const m = `${y.title}: ${y.subs.toLocaleString()} subs, ${y.views.toLocaleString()} views.`; appendMessage("ultron", m, { cards: [{ type: "youtube", data: y }], toolsUsed: ["youtube"] }); return speakText(m, null, () => afterReply()); }
    catch (e) { appendMessage("ultron", `YouTube error: ${e.message}`); return afterReply(); }
  }
  if (action === "briefing") {
    setMode("thinking", "BRIEFING...");
    const cards = [], lines = [`Good day ${nick}.`];
    try { const w = await toolWeather(); if (w.ok) { cards.push({ type: "weather", data: w }); lines.push(`${w.city} ${w.temp}${w.unit}, ${w.condition}.`); } } catch {}
    try { const c = await toolCrypto(); if (c.ok) { cards.push({ type: "crypto", data: c.coins }); lines.push(`BTC $${Number(c.coins.bitcoin?.usd || 0).toLocaleString()}.`); } } catch {}
    lines.push(`${data.tasks.filter((t) => !t.done).length} tasks pending.`);
    const m = lines.join(" "); appendMessage("ultron", m, { cards, toolsUsed: ["briefing"] }); return speakText(m, null, () => afterReply());
  }
}

// ---------------- Voice Input (PTT + Custom Wake Word) ----------------
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

function startPTT() {
  if (rt.recording) { try { rt.pttRec?.stop(); } catch {} return; }
  if (!SR) { toast("Voice mic Chrome/Safari mein support hota hai."); return; }
  stopSpeaking(); pauseWakeTemp(); cue(660, 0.05); vibrate(18);
  rt.recording = true; $("btn-mic").classList.add("recording"); $("mic-label").textContent = "STOP";
  setMode("listening"); $("live-caption").textContent = "";
  const rec = new SR(); rt.pttRec = rec;
  rec.lang = data.config.sttLang || "en-IN"; rec.interimResults = true; rec.continuous = false;
  let finalText = "";
  rec.onresult = (ev) => {
    let interim = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      if (ev.results[i].isFinal) finalText += ev.results[i][0].transcript; else interim += ev.results[i][0].transcript;
    }
    $("live-caption").textContent = (finalText + " " + interim).trim();
  };
  rec.onerror = (ev) => {
    if (ev.error === "not-allowed") toast("Microphone permission allow karein.");
    rt.recording = false; $("btn-mic").classList.remove("recording"); $("mic-label").textContent = "SPEAK";
    setMode("idle");
  };
  rec.onend = () => {
    const heard = (finalText || $("live-caption").textContent).trim();
    rt.recording = false; $("btn-mic").classList.remove("recording"); $("mic-label").textContent = "SPEAK";
    if (heard) handleMessage(heard); else if (rt.wakeEnabled) { rt.wakePaused = false; setMode("idle"); startWakeLoop(); } else setMode("idle");
  };
  try { rec.start(); } catch { rt.recording = false; $("btn-mic").classList.remove("recording"); $("mic-label").textContent = "SPEAK"; setMode("idle"); }
}

function getWakeRegex() {
  const custom = (data.config.wakePhrase || "hey ultron").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:${custom}|hey\\s+ultron|ok\\s+ultron|हे\\s+अल्ट्रॉन)`, "i");
}
function pauseWakeTemp() { rt.wakePaused = true; try { rt.wakeRec?.stop(); } catch {} }
function startWakeLoop() {
  if (!rt.wakeEnabled || rt.wakePaused || rt.recording || !SR) return;
  try { rt.wakeRec?.stop(); } catch {}
  const rec = new SR(); rt.wakeRec = rec;
  rec.lang = data.config.sttLang || "en-IN"; rec.continuous = true; rec.interimResults = true;
  const rx = getWakeRegex();
  rec.onresult = (ev) => {
    if (!rt.wakeEnabled || rt.wakePaused || rt.recording) return;
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const heard = (ev.results[i][0].transcript || "").trim();
      const m = heard.match(rx);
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
    setMode("idle"); startWakeLoop(); toast(`Wake word ON — say '${data.config.wakePhrase || "hey ultron"}'`);
  }
}

// =====================================================================
// Settings Populate / Save / Lists / Diagnostics
// =====================================================================
function fillSettings() {
  const c = data.config;
  $("opt-gemini-key").value = c.geminiKey || "";
  populateModelSelect();
  $("opt-assistant-name").value = c.assistantName || "ULTRON";
  $("opt-nick").value = c.nickname || "boss";
  $("opt-persona").value = c.persona || "ultron";
  $("opt-lang").value = c.lang || "Hinglish";
  $("opt-length").value = c.length || "short";
  $("opt-max-tokens").value = c.maxTokens || 700; $("tok-val").textContent = String(c.maxTokens || 700);
  $("opt-mem-turns").value = c.contextTurns || 10; $("ctx-val").textContent = String(c.contextTurns || 10);
  $("opt-auto-fallback").checked = !!c.autoFallback;
  $("opt-tool-badges").checked = !!c.toolBadges;
  $("opt-custom").value = c.customPrompt || "";

  $("opt-tts-mode").value = c.ttsMode || "auto";
  $("opt-voice").value = c.voiceName || "Kore";
  $("opt-rate").value = c.speechRate ?? 1.0; $("rate-val").textContent = `${c.speechRate ?? 1.0}x`;
  $("opt-pitch").value = c.speechPitch ?? 1.0; $("pitch-val").textContent = String(c.speechPitch ?? 1.0);
  $("opt-volume").value = c.volume ?? 1.0; $("vol-val").textContent = `${Math.round((c.volume ?? 1.0) * 100)}%`;
  $("opt-stt-lang").value = c.sttLang || "en-IN";
  $("opt-wake-phrase").value = c.wakePhrase || "hey ultron";
  $("opt-autospeak").checked = !!c.autoSpeak;
  $("opt-autolisten").checked = !!c.autoListen;
  $("opt-sfx").checked = !!c.sfx;
  $("opt-haptics").checked = !!c.haptics;

  $("opt-screen-prompt").value = c.screenAction || "describe";
  $("opt-img-width").value = String(c.imgWidth || 1280);
  $("opt-img-quality").value = c.imgQuality ?? 0.8; $("qual-val").textContent = `${Math.round((c.imgQuality ?? 0.8) * 100)}%`;
  $("opt-screen-speak").checked = !!c.screenSpeak;

  $("opt-auto-open-app").checked = !!c.autoOpenApp;
  $("opt-city").value = c.city || "Karachi";
  $("opt-temp-unit").value = c.tempUnit || "C";
  $("opt-wa-cc").value = c.waCC || "92";
  $("opt-crypto-ids").value = c.cryptoIds || "bitcoin,ethereum,solana";
  $("opt-yt-key").value = c.ytKey || "";
  $("opt-yt-channel").value = c.ytChannel || "";

  $("opt-font-size").value = c.fontSize || "normal";
  $("opt-core-mode").value = c.coreMode || "standard";
  $("opt-clock-fmt").value = c.clockFmt || "12h";
  $("opt-ts").checked = !!c.showTimestamps;
  $("opt-enter-send").checked = !!c.enterSend;

  renderCustomAppsList();
  renderTasks();
  renderMemories();
}

function collectAndSaveSettings(silent = false) {
  const c = data.config;
  c.geminiKey = sanitizeKey($("opt-gemini-key").value);
  $("opt-gemini-key").value = c.geminiKey;
  c.model = $("opt-model").value || "auto";
  c.assistantName = $("opt-assistant-name").value.trim() || "ULTRON";
  c.nickname = $("opt-nick").value.trim() || "boss";
  c.persona = $("opt-persona").value;
  c.lang = $("opt-lang").value;
  c.length = $("opt-length").value;
  c.maxTokens = Number($("opt-max-tokens").value) || 700;
  c.contextTurns = Number($("opt-mem-turns").value) || 10;
  c.autoFallback = $("opt-auto-fallback").checked;
  c.toolBadges = $("opt-tool-badges").checked;
  c.customPrompt = $("opt-custom").value.trim();

  c.ttsMode = $("opt-tts-mode").value;
  c.voiceName = $("opt-voice").value;
  c.speechRate = Number($("opt-rate").value) || 1.0;
  c.speechPitch = Number($("opt-pitch").value) || 1.0;
  c.volume = Number($("opt-volume").value) || 1.0;
  c.sttLang = $("opt-stt-lang").value;
  c.wakePhrase = $("opt-wake-phrase").value.trim().toLowerCase() || "hey ultron";
  c.autoSpeak = $("opt-autospeak").checked;
  c.autoListen = $("opt-autolisten").checked;
  c.sfx = $("opt-sfx").checked;
  c.haptics = $("opt-haptics").checked;

  c.screenAction = $("opt-screen-prompt").value;
  c.imgWidth = Number($("opt-img-width").value) || 1280;
  c.imgQuality = Number($("opt-img-quality").value) || 0.8;
  c.screenSpeak = $("opt-screen-speak").checked;

  c.autoOpenApp = $("opt-auto-open-app").checked;
  c.city = $("opt-city").value.trim() || "Karachi";
  c.tempUnit = $("opt-temp-unit").value;
  c.waCC = $("opt-wa-cc").value;
  c.cryptoIds = $("opt-crypto-ids").value.trim() || "bitcoin,ethereum,solana";
  c.ytKey = sanitizeKey($("opt-yt-key").value);
  c.ytChannel = $("opt-yt-channel").value.trim();

  c.fontSize = $("opt-font-size").value;
  c.coreMode = $("opt-core-mode").value;
  c.clockFmt = $("opt-clock-fmt").value;
  c.showTimestamps = $("opt-ts").checked;
  c.enterSend = $("opt-enter-send").checked;

  saveState(); applyUI();
  if (!silent) toast("All settings saved.");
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

function renderDiagnostics() {
  const bytes = new Blob([JSON.stringify(data)]).size;
  const items = [
    ["VERSION", `v${APP_VERSION}`],
    ["MODE", isInstalledApp() ? "INSTALLED APP" : "BROWSER"],
    ["SCREEN SHARE", navigator.mediaDevices?.getDisplayMedia ? "SUPPORTED" : "USE SCREENSHOT"],
    ["VOICE MIC", SR ? "SUPPORTED" : "TEXT ONLY"],
    ["STORAGE", `${(bytes / 1024).toFixed(1)} KB`],
    ["MODEL", activeModelLabel()]
  ];
  $("diag-system").innerHTML = items.map(([k, v]) => `<div class="diag-item"><div class="k">${k}</div><div class="v">${esc(v)}</div></div>`).join("");
}

// ---------------- Install Modal ----------------
function isInAppBrowser() { return /FBAN|FBAV|Instagram|WhatsApp|Line|Telegram|Twitter|Snapchat|wv\)/i.test(navigator.userAgent || ""); }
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

window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); if (isInstalledApp()) return; rt.deferredInstall = e; $("btn-native-install")?.classList.remove("hidden"); });
window.addEventListener("appinstalled", () => { rt.deferredInstall = null; try { localStorage.setItem(INSTALLED_FLAG, "1"); } catch {} syncInstalledUI(); toast("App installed."); });

async function downloadBundledHtml() {
  try {
    const [hR, cR, jR] = await Promise.all([fetch("./index.html"), fetch("./styles.css"), fetch("./app.js")]);
    let html = await hR.text();
    const css = await cR.text(), js = await jR.text();
    html = html
      .replace('<link rel="stylesheet" href="./styles.css" />', () => `<style>\n${css}\n</style>`)
      .replace('<script src="./app.js"></script>', () => `<script>\n${js}\n</script>`);
    downloadFile("ULTRON.html", html, "text/html"); toast("ULTRON.html saved.");
  } catch { toast("Download unavailable offline."); }
}
function downloadFile(name, content, mime = "text/plain") {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([content], { type: mime }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1200);
}

// =====================================================================
// Event Wiring
// =====================================================================
document.querySelectorAll(".nav-btn").forEach((b) => b.onclick = () => switchView(b.dataset.view));
document.querySelectorAll(".scat-btn").forEach((b) => b.onclick = () => switchSettingsCat(b.dataset.scat));
$("btn-top-settings").onclick = () => switchView(rt.view === "settings" ? "console" : "settings");
$("btn-banner-key").onclick = () => { switchView("settings"); switchSettingsCat("s-ai"); };
$("btn-apps-manage").onclick = () => { switchView("settings"); switchSettingsCat("s-apps"); };
$("apps-search").oninput = (e) => renderAppsGrid(e.target.value);

$("btn-install-open").onclick = openInstallModal;
$("btn-open-install-2").onclick = openInstallModal;
$("btn-close-install").onclick = closeInstallModal;
$("install-modal").onclick = (e) => { if (e.target.id === "install-modal") closeInstallModal(); };
$("btn-copy-url").onclick = () => copyText(APP_URL);
$("btn-copy-url-warn").onclick = () => copyText(APP_URL);
$("btn-native-install").onclick = async () => {
  if (!rt.deferredInstall) return;
  rt.deferredInstall.prompt();
  const ch = await rt.deferredInstall.userChoice;
  if (ch?.outcome === "accepted") try { localStorage.setItem(INSTALLED_FLAG, "1"); } catch {}
  rt.deferredInstall = null; syncInstalledUI();
};

// Screen Reader modal & file inputs
$("btn-screen-attach").onclick = openScreenModal;
$("btn-screen-test").onclick = openScreenModal;
$("btn-close-screen").onclick = closeScreenModal;
$("screen-modal").onclick = (e) => { if (e.target.id === "screen-modal") closeScreenModal(); };
$("btn-screen-live").onclick = captureLiveScreen;
$("btn-screen-gallery").onclick = () => $("input-screenshot-file").click();
$("btn-screen-camera").onclick = () => $("input-camera-file").click();
$("input-screenshot-file").onchange = (e) => { handleImageFilePicked(e.target.files?.[0], "Screenshot"); e.target.value = ""; };
$("input-camera-file").onchange = (e) => { handleImageFilePicked(e.target.files?.[0], "Camera Scan"); e.target.value = ""; };
$("btn-attach-clear").onclick = clearPendingImage;

// Console actions
$("btn-mic").onclick = startPTT;
$("core-btn").onclick = startPTT;
$("btn-wake").onclick = toggleWake;
$("btn-audio").onclick = () => { data.config.autoSpeak = !data.config.autoSpeak; if (!data.config.autoSpeak) stopSpeaking(); saveState(); applyUI(); };
$("btn-reset-chat").onclick = () => { data.history = []; saveState(); $("transcript").innerHTML = ""; clearPendingImage(); appendMessage("ultron", `Fresh session ${data.config.nickname || "boss"}.`); switchView("console"); };
$("chat-form").onsubmit = (e) => { e.preventDefault(); const v = $("chat-input").value.trim(); if (!v && !rt.pendingImage) return; $("chat-input").value = ""; handleMessage(v); };
$("chat-input").onkeydown = (e) => { if (e.key === "Enter" && !data.config.enterSend) e.preventDefault(); };
document.querySelectorAll(".cmd-chip").forEach((ch) => ch.onclick = () => runAction(ch.dataset.action));

// Settings buttons & live sliders
$("btn-settings-save-all").onclick = () => collectAndSaveSettings(false);
$("btn-toggle-key").onclick = () => { const inp = $("opt-gemini-key"); const s = inp.type === "password"; inp.type = s ? "text" : "password"; $("btn-toggle-key").textContent = s ? "HIDE" : "SHOW"; };
$("btn-clear-key").onclick = () => { data.config.geminiKey = ""; data.config.resolvedModel = ""; $("opt-gemini-key").value = ""; showDiag("key-msg", "warn", "Key removed."); saveState(); applyUI(); populateModelSelect(); };
$("btn-test-key").onclick = async () => {
  collectAndSaveSettings(true);
  const k = data.config.geminiKey;
  if (!k) { showDiag("key-msg", "err", "Pehle Google AI Studio se Gemini API key paste karein."); return; }
  showDiag("key-msg", "warn", "Key saved. Verify & auto-model detect ho raha hai...");
  try { const { best } = await discoverModels(k); applyUI(); showDiag("key-msg", "ok", `✓ CONNECTED & SAVED · Model: ${best}`); toast("API key verified!"); }
  catch (e) { showDiag("key-msg", "err", `Key save ho gayi, par verify fail: ${e.message}`); }
};

$("opt-max-tokens").oninput = () => $("tok-val").textContent = $("opt-max-tokens").value;
$("opt-mem-turns").oninput = () => $("ctx-val").textContent = $("opt-mem-turns").value;
$("opt-rate").oninput = () => $("rate-val").textContent = `${$("opt-rate").value}x`;
$("opt-pitch").oninput = () => $("pitch-val").textContent = $("opt-pitch").value;
$("opt-volume").oninput = () => $("vol-val").textContent = `${Math.round(Number($("opt-volume").value) * 100)}%`;
$("opt-img-quality").oninput = () => $("qual-val").textContent = `${Math.round(Number($("opt-img-quality").value) * 100)}%`;

$("btn-test-voice").onclick = () => {
  collectAndSaveSettings(true);
  toast(`Testing ${data.config.voiceName}...`);
  speakText(`System online ${data.config.nickname || "boss"}. Voice ${data.config.voiceName} ready hai.`, data.config.voiceName, () => setMode("idle"));
};
document.querySelectorAll("[data-pick-theme]").forEach((b) => { b.onclick = () => { data.config.theme = b.dataset.pickTheme; saveState(); applyUI(); }; });

// Custom app shortcuts
$("custom-app-form").onsubmit = (e) => {
  e.preventDefault();
  const name = $("custom-app-name").value.trim();
  let url = $("custom-app-url").value.trim();
  if (!name || !url) { toast("App name aur URL dono daalein."); return; }
  if (!/^(https?:|tel:|sms:|mailto:)/i.test(url)) url = "https://" + url;
  data.customApps.push({ id: "app_" + Date.now().toString(36), name, url });
  $("custom-app-name").value = ""; $("custom-app-url").value = "";
  saveState(); applyUI(); renderCustomAppsList(); toast(`${name} Apps mein add ho gayi.`);
};

// Tasks / Memory / Contacts / Data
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
  r.onload = () => { try { Object.assign(data, JSON.parse(r.result)); saveState(); applyUI(); fillSettings(); toast("Backup restored."); } catch { toast("Invalid backup file."); } };
  r.readAsText(f);
};
$("btn-download-html").onclick = downloadBundledHtml;
$("btn-export-chat").onclick = () => downloadFile("ultron-chat.txt", Array.from($("transcript").querySelectorAll(".msg")).map((m) => m.innerText.replace(/\n+/g, " ")).join("\n\n"));
$("btn-clear-history").onclick = () => { data.history = []; saveState(); $("transcript").innerHTML = ""; toast("Chat history cleared."); };
$("btn-reset-settings").onclick = () => {
  const keepKey = data.config.geminiKey;
  data.config = Object.assign({}, DEFAULT_CONFIG, { geminiKey: keepKey });
  saveState(); applyUI(); fillSettings(); toast("Settings reset (key safe).");
};
$("btn-wipe-all").onclick = () => {
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  toast("All data wiped."); setTimeout(() => location.reload(), 450);
};

// ---------------- Service Worker v5 Auto-Update ----------------
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  let refreshing = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (refreshing) return; refreshing = true; location.reload(); });
  navigator.serviceWorker.register("./sw.js").then((reg) => reg.update().catch(() => {})).catch(() => {});
}

// ---------------- Boot ----------------
syncViewport();
applyUI();
populateModelSelect();
setMode("idle");

const aName = data.config.assistantName || "ULTRON";
appendMessage(
  "ultron",
  isInstalledApp()
    ? `${aName} ready hai ${data.config.nickname || "boss"}. Screen padhwani ho to "Read Screen", koi app kholni ho to "APPS" ya "Instagram kholo", aur saari settings ke liye neeche SETTINGS (⚙) kholein.`
    : `${aName} ready hai ${data.config.nickname || "boss"}. Home Screen pe install karne ke liye APP dabayein, screen padhne ke liye "Read Screen", aur apps kholne ke liye "APPS" tab.`
);

const qp = new URLSearchParams(location.search);
if (qp.get("view") === "apps") switchView("apps");
else if (qp.get("view") === "settings") switchView("settings");
else if (qp.get("action") === "screen") setTimeout(openScreenModal, 350);
