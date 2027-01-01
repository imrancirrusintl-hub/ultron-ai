/* =====================================================================
   ULTRON // Executive AI Command Console (PWA Controller)
   - Precision Canvas Harmonic Acoustic Core
   - Gemini 2.5 Flash + Function Calling (Weather, Markets, IG, YT, WA)
   - Gemini TTS (Kore default) + Browser SpeechSynthesis Fallback
   - Push-to-Talk Mic + "Hey Ultron" Wake Word
   - Instagram Quick Profile Link + Official Meta Graph API v21.0
   - Tasks, Persistent Memory ("yaad rakhna..."), Timers, Backup
   - Smart Home-Screen Install Sheet (beforeinstallprompt + iOS + WebView)
   ===================================================================== */

"use strict";

const APP_URL = "https://imrancirrusintl-hub.github.io/ultron-ai/";
const STORAGE_KEY = "ultron_obsidian_v3";

const DEFAULT_DATA = {
  config: {
    geminiKey: "",
    model: "gemini-2.5-flash",
    nickname: "boss",
    persona: "ultron",
    lang: "Hinglish",
    length: "short",
    temp: 0.6,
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
    { id: "t2", text: "AI & KEY tab mein Gemini API key add karna", done: false },
    { id: "t3", text: "Instagram profile link karna", done: false }
  ],
  memories: [
    { id: "m1", text: "Prefers sharp, executive, short replies in Hinglish.", createdAt: new Date().toISOString() }
  ],
  contacts: {},
  history: []
};

// Safe storage (works in standard browsers & sandboxed iframes)
const _memStore = {};
function loadState() {
  let raw = null;
  try {
    raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    // Migrate key/tasks/memories from earlier v2 if present
    if (!raw) {
      const legacy = JSON.parse(localStorage.getItem("ultron_standalone_v2") || "null");
      if (legacy) {
        raw = {
          config: Object.assign({}, DEFAULT_DATA.config, legacy.config || {}, { theme: "obsidian" }),
          tasks: Array.isArray(legacy.tasks) ? legacy.tasks : DEFAULT_DATA.tasks,
          memories: Array.isArray(legacy.memories) ? legacy.memories : DEFAULT_DATA.memories,
          contacts: legacy.contacts || {},
          history: []
        };
      }
    }
  } catch {
    raw = _memStore[STORAGE_KEY] || null;
  }
  const merged = Object.assign({}, DEFAULT_DATA, raw || {});
  merged.config = Object.assign({}, DEFAULT_DATA.config, (raw && raw.config) || {});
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
  ultron: "You are ULTRON, a razor-sharp, composed, witty executive AI assistant. Speak with quiet authority like an elite command system.",
  jarvis: "You are JARVIS, a refined, formal, deeply competent AI butler and strategist.",
  strategist: "You are a sharp business and content strategist. Be direct, data-minded, and actionable.",
  developer: "You are a senior software architect and engineer. Give crisp, practical technical solutions.",
  coach: "You are a disciplined performance and productivity coach focused on high-leverage execution."
};

const WMO = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
  45: "Fog", 48: "Frost fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 71: "Light snow", 73: "Snow",
  80: "Showers", 81: "Mod. showers", 82: "Heavy showers", 95: "Thunderstorm"
};

const $ = (id) => document.getElementById(id);

const rt = {
  mode: "idle", // idle | listening | thinking | speaking | error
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

// ---------------- Utility ----------------
function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function toast(msg, ms = 2600) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.add("hidden"), ms);
}

function cue(freq = 560, dur = 0.055) {
  if (!data.config.sfx) return;
  try {
    if (!rt.audioCtx) rt.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (rt.audioCtx.state === "suspended") rt.audioCtx.resume();
    const osc = rt.audioCtx.createOscillator();
    const gain = rt.audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.032, rt.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0008, rt.audioCtx.currentTime + dur);
    osc.connect(gain);
    gain.connect(rt.audioCtx.destination);
    osc.start();
    osc.stop(rt.audioCtx.currentTime + dur);
  } catch {}
}

function normalizeHandle(raw) {
  return String(raw || "").trim().replace(/^@+/, "").replace(/[^a-zA-Z0-9._]/g, "");
}

function setMode(mode, label) {
  rt.mode = mode;
  document.body.dataset.state = mode;
  const nick = (data.config.nickname || "boss").toUpperCase();
  const stateMap = { idle: "READY", listening: "LISTEN", thinking: "THINK", speaking: "SPEAK", error: "ALERT" };
  const statusMap = {
    idle: rt.wakeEnabled ? "WAKE ACTIVE · SAY 'HEY ULTRON'" : "STANDBY · TAP SPEAK OR ENTER COMMAND",
    listening: `RECEIVING VOICE · SPEAK ${nick}`,
    thinking: "ANALYZING REQUEST...",
    speaking: `TRANSMITTING · ${data.config.voiceName.toUpperCase()}`,
    error: "CONNECTION ALERT · CHECK CONFIG"
  };
  $("hdr-state").textContent = stateMap[mode] || "READY";
  $("core-status").textContent = label || statusMap[mode] || "STANDBY";
}

function applyUI() {
  const c = data.config;
  const ig = data.instagram;
  document.body.dataset.theme = c.theme || "obsidian";
  document.body.classList.toggle("compact-core", !!c.compactCore);
  document.body.classList.toggle("hide-timestamps", !c.showTimestamps);

  // Sync theme selector active state
  document.querySelectorAll(".theme-opt").forEach((b) => {
    b.classList.toggle("active", b.dataset.pickTheme === (c.theme || "obsidian"));
  });

  // Update meta-theme-color for Android status bar
  const bgVal = getComputedStyle(document.body).getPropertyValue("--bg").trim() || "#07080b";
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", bgVal);

  $("hdr-sub").textContent = `${c.model.toUpperCase()} · ${c.voiceName.toUpperCase()}`;
  $("key-banner").classList.toggle("hidden", !!c.geminiKey);
  $("tel-key").textContent = c.geminiKey ? "READY" : "OFF";
  $("tel-key").style.color = c.geminiKey ? "var(--green)" : "var(--amber)";

  const hasIgApi = !!(ig.accessToken && ig.userId);
  const igHandle = normalizeHandle(ig.username || (ig.profileCache && ig.profileCache.username));
  $("tel-ig").textContent = hasIgApi ? "API LIVE" : igHandle ? "@" + igHandle.slice(0, 14) : "UNLINKED";
  $("tel-ig").style.color = hasIgApi ? "var(--green)" : igHandle ? "var(--text)" : "var(--muted)";

  $("tel-tasks").textContent = String(data.tasks.filter((t) => !t.done).length);
  $("tel-mem").textContent = String(data.memories.length);

  // Badges inside drawer
  const bk = $("badge-key");
  bk.textContent = c.geminiKey ? "CONFIGURED" : "MISSING";
  bk.className = "badge" + (c.geminiKey ? " ok" : "");

  const bi = $("badge-ig");
  bi.textContent = igHandle ? "@" + igHandle : "UNLINKED";
  bi.className = "badge" + (igHandle ? " ok" : "");

  const ba = $("badge-ig-api");
  ba.textContent = hasIgApi ? "CONNECTED" : "API OFF";
  ba.className = "badge" + (hasIgApi ? " ok" : "");

  // Audio toggle
  $("btn-audio").classList.toggle("active", !!c.autoSpeak);
  $("btn-audio").setAttribute("aria-pressed", String(!!c.autoSpeak));
  $("audio-lbl").textContent = c.autoSpeak ? "AUDIO ON" : "MUTED";
}

// =====================================================================
// Precision Canvas Harmonic Acoustic Core (Zero Cartoon Orb!)
// =====================================================================
const canvas = $("core-canvas");
const ctx = canvas.getContext("2d");

function getThemeColors() {
  const s = getComputedStyle(document.body);
  return {
    accent: s.getPropertyValue("--accent").trim() || "#d8dee9",
    accentRgb: s.getPropertyValue("--accent-rgb").trim() || "216, 222, 233",
    signal: s.getPropertyValue("--signal").trim() || "#3b82f6",
    signalRgb: s.getPropertyValue("--signal-rgb").trim() || "59, 130, 246",
    amber: "#eab308",
    red: "#ef4444",
    green: "#22c55e"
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
  const w = canvas.getBoundingClientRect().width;
  const h = canvas.getBoundingClientRect().height;
  if (w > 0 && h > 0) {
    const cx = w / 2;
    const cy = h / 2;
    const R = Math.min(w, h) * 0.44;
    const col = getThemeColors();
    const isDarkActive = rt.mode === "listening" || rt.mode === "speaking";
    const speed = rt.mode === "thinking" ? 0.055 : isDarkActive ? 0.042 : 0.015;
    rt.corePhase += speed;

    // Sample live analyser if active
    let targetEnergy = 0;
    if (rt.analyser && rt.analyserBins && rt.mode === "speaking") {
      rt.analyser.getByteFrequencyData(rt.analyserBins);
      let sum = 0;
      for (let i = 0; i < rt.analyserBins.length; i++) sum += rt.analyserBins[i];
      targetEnergy = Math.min(1, (sum / rt.analyserBins.length) / 140);
    } else if (rt.mode === "speaking") {
      targetEnergy = 0.35 + Math.abs(Math.sin(rt.corePhase * 3.1)) * 0.42;
    } else if (rt.mode === "listening") {
      targetEnergy = 0.28 + Math.abs(Math.sin(rt.corePhase * 2.5)) * 0.28;
    } else if (rt.mode === "thinking") {
      targetEnergy = 0.16;
    } else {
      targetEnergy = 0.04;
    }
    rt.coreEnergy += (targetEnergy - rt.coreEnergy) * 0.18;

    ctx.clearRect(0, 0, w, h);

    // 1) Matte dark instrument plate
    const plateGrad = ctx.createRadialGradient(cx, cy - R * 0.25, R * 0.08, cx, cy, R * 1.02);
    plateGrad.addColorStop(0, "#171b24");
    plateGrad.addColorStop(0.75, "#0d0f14");
    plateGrad.addColorStop(1, "#07080b");
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.96, 0, Math.PI * 2);
    ctx.fillStyle = plateGrad;
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = `rgba(${col.accentRgb}, 0.2)`;
    ctx.stroke();

    // 2) Outer precision degree bezel ticks (60 hairlines)
    for (let i = 0; i < 60; i++) {
      const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const major = i % 5 === 0;
      const r1 = R * (major ? 0.85 : 0.89);
      const r2 = R * 0.95;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      ctx.strokeStyle = major ? `rgba(${col.accentRgb}, 0.45)` : `rgba(${col.accentRgb}, 0.14)`;
      ctx.lineWidth = major ? 1.25 : 0.75;
      ctx.stroke();
    }

    // 3) Mode-reactive segmented ring arc
    const strokeMain =
      rt.mode === "thinking" ? col.amber
      : rt.mode === "error" ? col.red
      : rt.mode === "listening" ? col.signal
      : col.accent;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rt.mode === "thinking" ? rt.corePhase * 2.2 : rt.corePhase * 0.4);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = strokeMain;
    const segs = rt.mode === "thinking" ? 3 : 4;
    for (let s = 0; s < segs; s++) {
      const start = (s / segs) * Math.PI * 2;
      const span = (rt.mode === "thinking" ? 0.42 : 0.28) * (Math.PI * 2 / segs);
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.78, start, start + span);
      ctx.stroke();
    }
    ctx.restore();

    // 4) Inner hairline reference ring
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.58, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${col.accentRgb}, 0.18)`;
    ctx.lineWidth = 1;
    ctx.stroke();

    // 5) Central symmetrical harmonic audio bars (like luxury hardware emblem)
    const barCount = 15;
    const barAreaW = R * 0.86;
    const step = barAreaW / (barCount - 1);
    const maxBarH = R * (0.48 + rt.coreEnergy * 0.36);

    for (let i = 0; i < barCount; i++) {
      const norm = (i / (barCount - 1)) * 2 - 1; // -1..1
      const envelope = Math.max(0.08, Math.pow(1 - Math.abs(norm), 1.45));
      let amp = envelope * (0.28 + Math.sin(rt.corePhase * 2.6 + i * 0.55) * 0.12);
      if (rt.analyser && rt.analyserBins && rt.mode === "speaking") {
        const binIdx = Math.floor(Math.abs(norm) * (rt.analyserBins.length * 0.55));
        amp = envelope * (0.22 + (rt.analyserBins[binIdx] / 255) * 1.15);
      } else if (isDarkActive) {
        amp = envelope * (0.35 + Math.abs(Math.sin(rt.corePhase * 4.2 + i * 0.65)) * 0.82);
      } else if (rt.mode === "thinking") {
        amp = envelope * (0.2 + Math.abs(Math.sin(rt.corePhase * 5.0 - i * 0.45)) * 0.45);
      }

      const bh = Math.max(3, amp * maxBarH);
      const x = cx + norm * (barAreaW / 2);
      ctx.beginPath();
      ctx.moveTo(x, cy - bh / 2);
      ctx.lineTo(x, cy + bh / 2);
      ctx.lineWidth = i === Math.floor(barCount / 2) ? 2.4 : 1.75;
      ctx.lineCap = "round";
      ctx.strokeStyle = Math.abs(norm) < 0.35 ? strokeMain : `rgba(${col.accentRgb}, ${0.42 + envelope * 0.48})`;
      ctx.stroke();
    }
  }
  requestAnimationFrame(drawCore);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();
requestAnimationFrame(drawCore);

// ---------------- Voice Synthesis (Gemini TTS + Browser Fallback) ----------------
function stopSpeaking() {
  if (rt.activeAudio) {
    try { rt.activeAudio.pause(); } catch {}
    rt.activeAudio = null;
  }
  rt.analyser = null;
  rt.analyserBins = null;
  try { if ("speechSynthesis" in window) window.speechSynthesis.cancel(); } catch {}
}

function cleanSpeech(text) {
  return String(text || "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_`#>~|]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 720);
}

function pcmBase64ToWavUrl(base64Pcm, sampleRate = 24000) {
  const bin = atob(base64Pcm);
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
  if (!("speechSynthesis" in window) || !data.config.autoSpeak) { onDone?.(); return; }
  const u = new SpeechSynthesisUtterance(cleanSpeech(text));
  u.lang = data.config.sttLang || "en-IN";
  u.rate = Number(data.config.speechRate) || 1.0;
  u.onstart = () => setMode("speaking", "TRANSMITTING · SYSTEM VOICE");
  u.onend = u.onerror = () => onDone?.();
  window.speechSynthesis.speak(u);
}

async function speakText(text, forceVoice, onDone) {
  if (!data.config.autoSpeak && !forceVoice) { onDone?.(); return; }
  stopSpeaking();
  const clean = cleanSpeech(text);
  if (!clean) { onDone?.(); return; }

  const mode = data.config.ttsMode || "auto";
  if (mode === "browser" || !data.config.geminiKey) {
    if (mode === "gemini" && !data.config.geminiKey) {
      toast("Gemini TTS ke liye API key add karein.");
      onDone?.();
      return;
    }
    speakBrowser(clean, onDone);
    return;
  }

  try {
    const vName = forceVoice || data.config.voiceName || "Kore";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(data.config.geminiKey)}`;
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Speak naturally in a composed, clear ${data.config.lang} tone: ${clean}` }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: vName } } }
        }
      })
    });
    if (!resp.ok) throw new Error("TTS HTTP " + resp.status);
    const json = await resp.json();
    const part = json.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
    if (!part) throw new Error("No audio data");
    const rateMatch = String(part.inlineData.mimeType || "").match(/rate=(\d+)/);
    const wavUrl = pcmBase64ToWavUrl(part.inlineData.data, rateMatch ? Number(rateMatch[1]) : 24000);
    const audio = new Audio(wavUrl);
    audio.playbackRate = Number(data.config.speechRate) || 1.0;
    rt.activeAudio = audio;

    try {
      if (!rt.audioCtx) rt.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (rt.audioCtx.state === "suspended") rt.audioCtx.resume();
      const src = rt.audioCtx.createMediaElementSource(audio);
      const analyser = rt.audioCtx.createAnalyser();
      analyser.fftSize = 64;
      src.connect(analyser);
      analyser.connect(rt.audioCtx.destination);
      rt.analyser = analyser;
      rt.analyserBins = new Uint8Array(analyser.frequencyBinCount);
    } catch {}

    audio.onplay = () => setMode("speaking", `TRANSMITTING · ${vName.toUpperCase()}`);
    audio.onended = () => {
      rt.analyser = null;
      rt.analyserBins = null;
      URL.revokeObjectURL(wavUrl);
      rt.activeAudio = null;
      onDone?.();
    };
    audio.onerror = () => {
      rt.analyser = null;
      rt.activeAudio = null;
      speakBrowser(clean, onDone);
    };
    await audio.play();
  } catch {
    if (mode === "gemini") {
      toast("Gemini TTS failed — Browser voice fallback recommended.");
      onDone?.();
    } else {
      speakBrowser(clean, onDone);
    }
  }
}

// =====================================================================
// Live Tools (Instagram, Weather, Markets, YouTube, WhatsApp, Memory, Tasks, Timers)
// =====================================================================
async function toolWeather(city) {
  const target = (city || data.config.city || "Karachi").trim();
  const gResp = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(target)}&count=1&format=json`);
  const gJson = await gResp.json();
  if (!gJson.results?.length) return { ok: false, error: `City "${target}" nahi mili.` };
  const loc = gJson.results[0];
  const wResp = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=auto`);
  const wJson = await wResp.json();
  const cur = wJson.current || {};
  return {
    ok: true,
    city: loc.name,
    country: loc.country || "",
    temp: cur.temperature_2m,
    feels: cur.apparent_temperature,
    humidity: cur.relative_humidity_2m,
    wind: cur.wind_speed_10m,
    condition: WMO[cur.weather_code] || "Mixed"
  };
}

async function toolCrypto(ids = "bitcoin,ethereum,solana") {
  const resp = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(ids)}&vs_currencies=usd&include_24hr_change=true`);
  if (!resp.ok) throw new Error("Market feed unavailable");
  return { ok: true, coins: await resp.json() };
}

async function toolYouTube(channelInput) {
  const key = (data.config.ytKey || "").trim();
  const target = (channelInput || data.config.ytChannel || "").trim();
  if (!key || !target) {
    return { ok: false, error: "CONFIG → VOICE & UI mein YouTube API key aur @handle add karein." };
  }
  const param = target.startsWith("@") ? `forHandle=${encodeURIComponent(target)}` : `id=${encodeURIComponent(target)}`;
  const resp = await fetch(`https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&${param}&key=${encodeURIComponent(key)}`);
  const json = await resp.json();
  const ch = json.items?.[0];
  if (!ch) return { ok: false, error: `Channel "${target}" nahi mila.` };
  return {
    ok: true,
    title: ch.snippet?.title || target,
    handle: ch.snippet?.customUrl || "",
    subs: Number(ch.statistics?.subscriberCount || 0),
    views: Number(ch.statistics?.viewCount || 0),
    videos: Number(ch.statistics?.videoCount || 0)
  };
}

// --- Instagram Graph API v21.0 (Supports Instagram Login & Facebook Graph endpoints) ---
async function toolInstagramStats() {
  const ig = data.instagram;
  const handle = normalizeHandle(ig.username);
  if (!ig.accessToken || !ig.userId) {
    if (handle) {
      return {
        ok: true,
        mode: "profile_only",
        username: handle,
        niche: ig.niche || "",
        goal: ig.goal || "",
        url: `https://www.instagram.com/${handle}/`,
        note: "Live followers ke liye Meta Access Token optional hai — abhi profile linked hai."
      };
    }
    return { ok: false, error: "INSTAGRAM tab mein @username ya Meta Access Token connect karein." };
  }

  const uid = encodeURIComponent(ig.userId.trim());
  const tok = encodeURIComponent(ig.accessToken.trim());
  const endpoints = [
    `https://graph.instagram.com/v21.0/${uid}?fields=id,username,name,account_type,biography,followers_count,follows_count,media_count,profile_picture_url&access_token=${tok}`,
    `https://graph.facebook.com/v21.0/${uid}?fields=id,username,name,biography,followers_count,follows_count,media_count,profile_picture_url&access_token=${tok}`
  ];

  let lastErr = "Instagram API error";
  for (const url of endpoints) {
    try {
      const resp = await fetch(url);
      const json = await resp.json();
      if (resp.ok && json.username) {
        ig.profileCache = json;
        ig.username = json.username;
        saveState();
        applyUI();
        return {
          ok: true,
          mode: "live_api",
          username: json.username,
          name: json.name || json.username,
          account_type: json.account_type || "CREATOR/BUSINESS",
          biography: json.biography || "",
          followers: Number(json.followers_count || 0),
          following: Number(json.follows_count || 0),
          posts: Number(json.media_count || 0),
          avatar: json.profile_picture_url || "",
          url: `https://www.instagram.com/${json.username}/`
        };
      }
      lastErr = json.error?.message || lastErr;
    } catch (e) {
      lastErr = e.message;
    }
  }
  return { ok: false, error: lastErr };
}

async function toolInstagramPosts(limit = 5) {
  const ig = data.instagram;
  if (!ig.accessToken || !ig.userId) {
    return { ok: false, error: "Recent posts ke liye INSTAGRAM tab mein User ID aur Access Token add karein." };
  }
  const uid = encodeURIComponent(ig.userId.trim());
  const tok = encodeURIComponent(ig.accessToken.trim());
  const n = Math.max(1, Math.min(10, Number(limit) || 5));
  const endpoints = [
    `https://graph.instagram.com/v21.0/${uid}/media?fields=id,caption,media_type,like_count,comments_count,timestamp,permalink&limit=${n}&access_token=${tok}`,
    `https://graph.facebook.com/v21.0/${uid}/media?fields=id,caption,media_type,like_count,comments_count,timestamp,permalink&limit=${n}&access_token=${tok}`
  ];
  let lastErr = "Could not load posts";
  for (const url of endpoints) {
    try {
      const resp = await fetch(url);
      const json = await resp.json();
      if (resp.ok && Array.isArray(json.data)) {
        ig.postsCache = json.data;
        saveState();
        return { ok: true, count: json.data.length, posts: json.data };
      }
      lastErr = json.error?.message || lastErr;
    } catch (e) {
      lastErr = e.message;
    }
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
  if (digits.length < 7) {
    return { ok: false, error: `"${recipient}" ka number nahi mila — DATA tab mein contact save karein.` };
  }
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
    saveState();
    applyUI();
  }
  return { ok: true, text: clean };
}

function addTask(text) {
  const clean = String(text || "").trim();
  if (!clean) return { ok: false };
  data.tasks.unshift({ id: "t_" + Date.now().toString(36), text: clean, done: false });
  saveState();
  applyUI();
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
  renderTimers();
  cue(740, 0.08);
  return { ok: true, seconds, label };
}

function renderTimers() {
  const bar = $("timers-bar");
  if (!rt.timers.length) { bar.classList.add("hidden"); bar.innerHTML = ""; return; }
  bar.classList.remove("hidden");
  bar.innerHTML = rt.timers.map((t) => {
    const left = Math.max(0, Math.ceil((t.endAt - Date.now()) / 1000));
    const mm = String(Math.floor(left / 60)).padStart(2, "0");
    const ss = String(left % 60).padStart(2, "0");
    return `<span class="timer-tag">${esc(t.label)} · ${mm}:${ss}</span>`;
  }).join("");
}

setInterval(() => {
  if (!rt.timers.length) return;
  const done = rt.timers.filter((t) => t.endAt <= Date.now());
  if (done.length) {
    rt.timers = rt.timers.filter((t) => t.endAt > Date.now());
    done.forEach((t) => {
      cue(880, 0.12);
      setTimeout(() => cue(1040, 0.14), 160);
      const msg = `${data.config.nickname || "Boss"}, timer "${t.label}" complete ho gaya.`;
      appendMessage("ultron", msg);
      speakText(msg, null, () => resumeWake());
    });
  }
  renderTimers();
}, 1000);

// =====================================================================
// Gemini 2.5 Flash REST + Function Calling
// =====================================================================
const GEMINI_TOOLS = [{
  functionDeclarations: [
    { name: "get_weather", description: "Get live current weather for a city", parameters: { type: "OBJECT", properties: { city: { type: "STRING" } } } },
    { name: "get_crypto_prices", description: "Get live crypto prices in USD (bitcoin, ethereum, solana)", parameters: { type: "OBJECT", properties: { ids: { type: "STRING" } } } },
    { name: "get_youtube_stats", description: "Get YouTube channel stats", parameters: { type: "OBJECT", properties: { channel: { type: "STRING" } } } },
    { name: "get_instagram_stats", description: "Get linked Instagram profile info and live follower/post counts", parameters: { type: "OBJECT", properties: {} } },
    { name: "get_instagram_recent_posts", description: "Get recent Instagram posts with likes and comments count", parameters: { type: "OBJECT", properties: { limit: { type: "INTEGER" } } } },
    { name: "save_instagram_draft", description: "Save an Instagram caption, reel script, bio, or DM draft for the user", parameters: { type: "OBJECT", properties: { title: { type: "STRING" }, body: { type: "STRING" } }, required: ["title", "body"] } },
    { name: "create_whatsapp_link", description: "Create a clickable wa.me WhatsApp chat link", parameters: { type: "OBJECT", properties: { recipient: { type: "STRING" }, message: { type: "STRING" } }, required: ["recipient", "message"] } },
    { name: "remember_fact", description: "Save a personal fact into persistent memory", parameters: { type: "OBJECT", properties: { fact: { type: "STRING" } }, required: ["fact"] } },
    { name: "add_task", description: "Add a task item to the task checklist", parameters: { type: "OBJECT", properties: { text: { type: "STRING" } }, required: ["text"] } },
    { name: "set_timer", description: "Set a countdown timer in seconds", parameters: { type: "OBJECT", properties: { seconds: { type: "INTEGER" }, label: { type: "STRING" } }, required: ["seconds"] } }
  ]
}];

function buildSystemPrompt() {
  const c = data.config;
  const ig = data.instagram;
  const persona = PERSONAS[c.persona] || PERSONAS.ultron;
  const lenRule = c.length === "short" ? "Keep answers very crisp (1–3 short sentences) suitable for voice."
    : c.length === "medium" ? "Keep answers clear and concise (3–5 sentences)."
    : "Give thorough, well-structured responses.";
  const memText = data.memories.map((m) => `- ${m.text}`).join("\n") || "None";
  const taskText = data.tasks.filter((t) => !t.done).map((t) => `- ${t.text}`).join("\n") || "None";
  const contactText = Object.entries(data.contacts).map(([k, v]) => `${k}: ${v}`).join(", ") || "None";
  const igText = ig.username
    ? `@${normalizeHandle(ig.username)} (Niche: ${ig.niche || "General"}, Goal: ${ig.goal || "Growth"}, Live API: ${ig.accessToken ? "Connected" : "Profile-only"})`
    : "Not linked yet";

  return `${persona}
Call the user "${c.nickname || "boss"}".
Always understand and reply in ${c.lang}. ${lenRule}
Avoid heavy markdown symbols (like ** or ###) so voice output sounds sharp and natural.
When the user says "yaad rakhna" or shares a personal detail, call remember_fact.
When drafting Instagram captions, reel scripts, bios, or DM replies, you can also call save_instagram_draft so it is stored cleanly.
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
    if (name === "get_weather") {
      const r = await toolWeather(args.city);
      return { res: r, card: r.ok ? { type: "weather", data: r } : null };
    }
    if (name === "get_crypto_prices") {
      const r = await toolCrypto(args.ids || "bitcoin,ethereum,solana");
      return { res: r, card: r.ok ? { type: "crypto", data: r.coins } : null };
    }
    if (name === "get_youtube_stats") {
      const r = await toolYouTube(args.channel);
      return { res: r, card: r.ok ? { type: "youtube", data: r } : null };
    }
    if (name === "get_instagram_stats") {
      const r = await toolInstagramStats();
      return { res: r, card: r.ok ? { type: "ig_profile", data: r } : null };
    }
    if (name === "get_instagram_recent_posts") {
      const r = await toolInstagramPosts(args.limit || 5);
      return { res: r, card: r.ok ? { type: "ig_posts", data: r } : null };
    }
    if (name === "save_instagram_draft") {
      const r = saveIgDraft(args.title, args.body);
      return { res: r, card: r.ok ? { type: "ig_draft", data: { title: args.title, body: args.body } } : null };
    }
    if (name === "create_whatsapp_link") {
      const r = toolWhatsApp(args.recipient, args.message);
      return { res: r, card: r.ok ? { type: "whatsapp", data: r } : null };
    }
    if (name === "remember_fact") {
      const r = addMemory(args.fact);
      return { res: r, card: r.ok ? { type: "memory", data: r } : null };
    }
    if (name === "add_task") {
      const r = addTask(args.text);
      return { res: r, card: r.ok ? { type: "task", data: r } : null };
    }
    if (name === "set_timer") {
      const r = addTimer(Math.max(5, Number(args.seconds || 60)), args.label || "Timer");
      return { res: r, card: null };
    }
  } catch (e) {
    return { res: { ok: false, error: e.message }, card: null };
  }
  return { res: { ok: false, error: "Unknown tool" }, card: null };
}

async function callGemini(userText) {
  const key = data.config.geminiKey.trim();
  const model = data.config.model || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
  const contents = [...data.history.slice(-12), { role: "user", parts: [{ text: userText }] }];
  const cards = [];
  let reply = "";

  for (let hop = 0; hop < 3; hop++) {
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildSystemPrompt() }] },
        contents,
        tools: GEMINI_TOOLS,
        generationConfig: { temperature: Number(data.config.temp) || 0.6, maxOutputTokens: 600 }
      })
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({}));
      throw new Error(err.error?.message || `HTTP ${resp.status}`);
    }
    const json = await resp.json();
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
      fnResps.push({ functionResponse: { name: p.functionCall.name, response: { result: res } } });
    }
    contents.push({ role: "user", parts: fnResps });
  }

  if (!reply) reply = `Complete ${data.config.nickname || "boss"}.`;
  data.history.push({ role: "user", parts: [{ text: userText }] });
  data.history.push({ role: "model", parts: [{ text: reply }] });
  data.history = data.history.slice(-20);
  saveState();
  return { reply, cards };
}

// =====================================================================
// Card & Message Rendering
// =====================================================================
function buildCardHtml(card) {
  const d = card.data || {};
  if (card.type === "weather") {
    return `<div class="card">
      <div class="card-head"><span class="tag">WEATHER // ${esc(d.city)}</span><span>${esc(d.country)}</span></div>
      <div style="display:flex;justify-content:space-between;align-items:baseline;">
        <strong class="mono" style="font-size:20px;">${esc(d.temp)}°C</strong>
        <span>${esc(d.condition)}</span>
      </div>
      <div class="mono" style="font-size:11px;color:var(--muted);">FEELS ${esc(d.feels)}°C · HUM ${esc(d.humidity)}% · WIND ${esc(d.wind)} km/h</div>
    </div>`;
  }
  if (card.type === "crypto") {
    const rows = Object.entries(d).map(([name, info]) => {
      const ch = Number(info.usd_24h_change || 0);
      return `<div class="data-row"><span style="text-transform:uppercase;">${esc(name)}</span><span>$${Number(info.usd).toLocaleString()} <span class="${ch >= 0 ? "up" : "down"}">${ch >= 0 ? "+" : ""}${ch.toFixed(2)}%</span></span></div>`;
    }).join("");
    return `<div class="card"><div class="card-head"><span class="tag">MARKETS // CRYPTO</span><span>USD 24H</span></div>${rows}</div>`;
  }
  if (card.type === "youtube") {
    return `<div class="card">
      <div class="card-head"><span class="tag">YOUTUBE</span><span>${esc(d.handle)}</span></div>
      <strong>${esc(d.title)}</strong>
      <div class="card-metrics">
        <div class="metric-box"><div class="k">SUBS</div><div class="v">${d.subs.toLocaleString()}</div></div>
        <div class="metric-box"><div class="k">VIEWS</div><div class="v">${d.views.toLocaleString()}</div></div>
        <div class="metric-box"><div class="k">VIDEOS</div><div class="v">${d.videos.toLocaleString()}</div></div>
      </div>
    </div>`;
  }
  if (card.type === "ig_profile") {
    const initial = (d.username || "IG").slice(0, 2).toUpperCase();
    const avatarHtml = d.avatar
      ? `<img class="ig-avatar" src="${esc(d.avatar)}" alt="${esc(d.username)}" />`
      : `<div class="ig-avatar">${esc(initial)}</div>`;
    const metrics = d.mode === "live_api"
      ? `<div class="card-metrics">
          <div class="metric-box"><div class="k">FOLLOWERS</div><div class="v">${d.followers.toLocaleString()}</div></div>
          <div class="metric-box"><div class="k">FOLLOWING</div><div class="v">${d.following.toLocaleString()}</div></div>
          <div class="metric-box"><div class="k">POSTS</div><div class="v">${d.posts.toLocaleString()}</div></div>
        </div>`
      : `<div class="hint">${esc(d.note || "Profile linked. Add Meta Access Token in INSTAGRAM tab for live follower counts.")}</div>`;
    return `<div class="card">
      <div class="card-head"><span class="tag">INSTAGRAM // ${d.mode === "live_api" ? "LIVE" : "LINKED"}</span><span>@${esc(d.username)}</span></div>
      <div style="display:flex;align-items:center;gap:10px;">
        ${avatarHtml}
        <div style="min-width:0;flex:1;">
          <strong>${esc(d.name || "@" + d.username)}</strong>
          <div class="hint">${esc(d.biography || d.niche || "Instagram Profile")}</div>
        </div>
      </div>
      ${metrics}
      <div class="grid-2">
        <a class="card-btn primary" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">OPEN PROFILE ↗</a>
        <button class="card-btn" type="button" data-open-tab="tab-ig">IG STUDIO</button>
      </div>
    </div>`;
  }
  if (card.type === "ig_posts") {
    const list = (d.posts || []).map((p) => {
      const cap = (p.caption || "(No caption)").slice(0, 120);
      return `<div class="ig-post-row">
        <div class="ig-post-cap">${esc(cap)}</div>
        <div class="ig-post-stats">
          <span>${esc(p.media_type || "POST")} · ♥ ${Number(p.like_count || 0).toLocaleString()} · 💬 ${Number(p.comments_count || 0).toLocaleString()}</span>
          ${p.permalink ? `<a href="${esc(p.permalink)}" target="_blank" rel="noopener noreferrer">VIEW ↗</a>` : ""}
        </div>
      </div>`;
    }).join("");
    return `<div class="card"><div class="card-head"><span class="tag">INSTAGRAM // POSTS</span><span>${d.count || 0}</span></div>${list || "<div class='hint'>No posts found.</div>"}</div>`;
  }
  if (card.type === "ig_draft") {
    return `<div class="card">
      <div class="card-head"><span class="tag">IG DRAFT SAVED</span><span>${esc(d.title)}</span></div>
      <div style="white-space:pre-wrap;color:var(--text-soft);">${esc(d.body)}</div>
      <button class="card-btn" type="button" data-copy-text="${esc(d.body)}">COPY DRAFT</button>
    </div>`;
  }
  if (card.type === "whatsapp") {
    return `<div class="card">
      <div class="card-head"><span class="tag">WHATSAPP // READY</span><span>+${esc(d.phone)}</span></div>
      <div>${esc(d.message)}</div>
      <a class="card-btn primary" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">OPEN WHATSAPP ↗</a>
    </div>`;
  }
  if (card.type === "whatsapp_form") {
    return `<div class="card">
      <div class="card-head"><span class="tag">WHATSAPP // COMPOSE</span><span>QUICK SEND</span></div>
      <input class="input wa-to" type="text" placeholder="Phone number ya saved contact name" />
      <input class="input wa-msg" type="text" placeholder="Message likhein..." />
      <button class="card-btn primary wa-go" type="button">GENERATE LINK</button>
    </div>`;
  }
  if (card.type === "memory") {
    return `<div class="card"><div class="card-head"><span class="tag">MEMORY // STORED</span><span>PERSISTENT</span></div><div>"${esc(d.text)}"</div></div>`;
  }
  if (card.type === "task") {
    return `<div class="card"><div class="card-head"><span class="tag">TASK // ADDED</span><span>LIST</span></div><div>${esc(d.text)}</div></div>`;
  }
  return "";
}

function appendMessage(role, text, cards = []) {
  const wrap = document.createElement("div");
  wrap.className = `msg ${role}`;
  const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const who = role === "user" ? (data.config.nickname || "BOSS").toUpperCase() : "ULTRON";

  const meta = document.createElement("div");
  meta.className = "msg-meta";
  meta.innerHTML = `<span>${esc(who)}</span><span class="msg-time">${time}</span>`;
  if (role === "ultron" && text) {
    const sp = document.createElement("button");
    sp.className = "msg-action-mini";
    sp.type = "button";
    sp.textContent = "SPEAK";
    sp.onclick = () => speakText(text, null, () => resumeWake());
    const cp = document.createElement("button");
    cp.className = "msg-action-mini";
    cp.type = "button";
    cp.textContent = "COPY";
    cp.onclick = () => copyText(text);
    meta.append(sp, cp);
  }

  const bub = document.createElement("div");
  bub.className = "bubble";
  bub.textContent = text;
  wrap.append(meta, bub);

  for (const c of cards) {
    const h = buildCardHtml(c);
    if (!h) continue;
    const holder = document.createElement("div");
    holder.style.width = "100%";
    holder.innerHTML = h;
    holder.querySelectorAll("[data-open-tab]").forEach((btn) => {
      btn.onclick = () => openDrawer(btn.dataset.openTab);
    });
    holder.querySelectorAll("[data-copy-text]").forEach((btn) => {
      btn.onclick = () => copyText(btn.dataset.copyText);
    });
    if (c.type === "whatsapp_form") {
      holder.querySelector(".wa-go").onclick = () => {
        const res = toolWhatsApp(holder.querySelector(".wa-to").value.trim(), holder.querySelector(".wa-msg").value.trim() || "Assalam o alaikum");
        if (res.ok) appendMessage("ultron", `Link ready hai ${data.config.nickname}.`, [{ type: "whatsapp", data: res }]);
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
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(txt).then(() => toast("Copied.")).catch(() => fallbackCopy(txt));
  } else {
    fallbackCopy(txt);
  }
}
function fallbackCopy(txt) {
  const ta = document.createElement("textarea");
  ta.value = txt;
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand("copy"); toast("Copied."); } catch { toast("Copy failed."); }
  ta.remove();
}

// =====================================================================
// Command Processing
// =====================================================================
async function handleMessage(raw) {
  const text = String(raw || "").trim();
  if (!text) return;
  pauseWakeTemp();
  stopSpeaking();
  cue(480, 0.045);
  $("live-caption").textContent = "";
  appendMessage("user", text);
  setMode("thinking");

  const localCards = [];
  const yaad = text.match(/^(?:(?:hey|ok|hi)\s+ultron[\s,:-]+)?(?:yaad\s+rakh(?:na|o|iye)?|remember(?:\s+that)?)\s*[:,.-]?\s+(.+)$/i);
  if (yaad) {
    const saved = addMemory(yaad[1]);
    if (saved.ok) localCards.push({ type: "memory", data: saved });
  }

  if (!data.config.geminiKey.trim()) {
    const low = text.toLowerCase();
    const nick = data.config.nickname || "boss";
    if (yaad) {
      const r = `Saved ${nick}. Yaad rakh liya: "${yaad[1]}".`;
      appendMessage("ultron", r, localCards);
      return speakText(r, null, () => resumeWake());
    }
    const tm = low.match(/(\d+)\s*(min|minute|sec|second)/);
    if (tm && low.includes("timer")) {
      const n = Number(tm[1]);
      addTimer(tm[2].startsWith("min") ? n * 60 : n, `${n} ${tm[2]}`);
      const r = `Timer set ${nick}: ${n} ${tm[2]}.`;
      appendMessage("ultron", r);
      return speakText(r, null, () => resumeWake());
    }
    if (low.includes("instagram") || low.includes("insta") || low.includes("follower")) return runAction("instagram");
    if (low.includes("weather") || low.includes("mausam")) return runAction("weather");
    if (low.includes("briefing")) return runAction("briefing");
    if (low.includes("crypto") || low.includes("market") || low.includes("btc")) return runAction("crypto");
    if (low.includes("youtube")) return runAction("youtube");
    if (low.includes("whatsapp")) return runAction("whatsapp");
    if (low.includes("task")) return runAction("tasks");
    const r = `System online hai ${nick}. Full AI chat ke liye CONFIG → AI & KEY mein apni Gemini API key add karein.`;
    appendMessage("ultron", r);
    return speakText(r, null, () => resumeWake());
  }

  try {
    const { reply, cards } = await callGemini(text);
    appendMessage("ultron", reply, [...localCards, ...cards]);
    speakText(reply, null, () => resumeWake());
  } catch (err) {
    setMode("error", "API ERROR · VERIFY KEY");
    appendMessage("ultron", `Gemini request fail hui ${data.config.nickname}: ${err.message}. CONFIG mein apni API key verify karein.`, localCards);
    setTimeout(() => resumeWake(), 2200);
  }
}

async function runAction(action) {
  pauseWakeTemp();
  stopSpeaking();
  const nick = data.config.nickname || "boss";

  if (action === "instagram") {
    setMode("thinking", "FETCHING INSTAGRAM...");
    const stats = await toolInstagramStats();
    if (!stats.ok) {
      appendMessage("ultron", `${nick}, ${stats.error}`);
      openDrawer("tab-ig");
      return resumeWake();
    }
    const cards = [{ type: "ig_profile", data: stats }];
    if (stats.mode === "live_api") {
      const posts = await toolInstagramPosts(3);
      if (posts.ok && posts.posts.length) cards.push({ type: "ig_posts", data: posts });
      const msg = `${nick}, @${stats.username} pe ${stats.followers.toLocaleString()} followers aur ${stats.posts.toLocaleString()} posts hain.`;
      appendMessage("ultron", msg, cards);
      return speakText(msg, null, () => resumeWake());
    }
    const msg = `Instagram @${stats.username} linked hai ${nick}. Live analytics ke liye INSTAGRAM tab mein Meta token optional hai.`;
    appendMessage("ultron", msg, cards);
    return speakText(msg, null, () => resumeWake());
  }

  if (action === "whatsapp") {
    appendMessage("ultron", `Recipient number ya saved contact likhein ${nick}:`, [{ type: "whatsapp_form" }]);
    return resumeWake();
  }
  if (action === "timer") {
    addTimer(300, "5m Timer");
    const msg = `5 minute timer started ${nick}.`;
    appendMessage("ultron", msg);
    return speakText(msg, null, () => resumeWake());
  }
  if (action === "tasks") {
    const open = data.tasks.filter((t) => !t.done);
    const msg = open.length
      ? `${nick}, ${open.length} active tasks: ${open.slice(0, 4).map((t) => t.text).join("; ")}.`
      : `Clear schedule ${nick} — zero pending tasks.`;
    appendMessage("ultron", msg);
    return speakText(msg, null, () => resumeWake());
  }
  if (action === "weather") {
    setMode("thinking", "FETCHING WEATHER...");
    try {
      const w = await toolWeather();
      if (!w.ok) throw new Error(w.error);
      const msg = `${w.city}: ${w.temp}°C, ${w.condition}.`;
      appendMessage("ultron", msg, [{ type: "weather", data: w }]);
      return speakText(msg, null, () => resumeWake());
    } catch (e) {
      appendMessage("ultron", `Weather error: ${e.message}`);
      return resumeWake();
    }
  }
  if (action === "crypto") {
    setMode("thinking", "FETCHING MARKETS...");
    try {
      const c = await toolCrypto();
      const btc = Number(c.coins.bitcoin?.usd || 0).toLocaleString();
      const msg = `Live markets updated ${nick}. Bitcoin $${btc}.`;
      appendMessage("ultron", msg, [{ type: "crypto", data: c.coins }]);
      return speakText(msg, null, () => resumeWake());
    } catch (e) {
      appendMessage("ultron", `Market feed error: ${e.message}`);
      return resumeWake();
    }
  }
  if (action === "youtube") {
    setMode("thinking", "FETCHING YOUTUBE...");
    try {
      const y = await toolYouTube();
      if (!y.ok) { appendMessage("ultron", y.error); return resumeWake(); }
      const msg = `${y.title}: ${y.subs.toLocaleString()} subscribers, ${y.views.toLocaleString()} views.`;
      appendMessage("ultron", msg, [{ type: "youtube", data: y }]);
      return speakText(msg, null, () => resumeWake());
    } catch (e) {
      appendMessage("ultron", `YouTube error: ${e.message}`);
      return resumeWake();
    }
  }
  if (action === "briefing") {
    setMode("thinking", "COMPILING BRIEFING...");
    const cards = [];
    const lines = [`Good day ${nick}.`];
    try {
      const w = await toolWeather();
      if (w.ok) { cards.push({ type: "weather", data: w }); lines.push(`${w.city} ${w.temp}°C, ${w.condition}.`); }
    } catch {}
    try {
      const c = await toolCrypto();
      if (c.ok) { cards.push({ type: "crypto", data: c.coins }); lines.push(`BTC $${Number(c.coins.bitcoin?.usd || 0).toLocaleString()}.`); }
    } catch {}
    if (data.instagram.accessToken && data.instagram.userId) {
      const ig = await toolInstagramStats();
      if (ig.ok && ig.mode === "live_api") {
        cards.push({ type: "ig_profile", data: ig });
        lines.push(`Instagram @${ig.username}: ${ig.followers.toLocaleString()} followers.`);
      }
    }
    const open = data.tasks.filter((t) => !t.done).length;
    lines.push(`${open} pending tasks.`);
    const msg = lines.join(" ");
    appendMessage("ultron", msg, cards);
    return speakText(msg, null, () => resumeWake());
  }
}

// =====================================================================
// Voice Input (Push-to-Talk + "Hey Ultron" Wake Word)
// =====================================================================
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;

function startPTT() {
  if (rt.recording) { try { rt.pttRec?.stop(); } catch {} return; }
  if (!SR) {
    toast("Voice mic ke liye app ko Chrome ya Safari mein open karein.");
    return;
  }
  stopSpeaking();
  pauseWakeTemp();
  cue(660, 0.055);
  rt.recording = true;
  $("btn-mic").classList.add("recording");
  $("mic-label").textContent = "STOP";
  setMode("listening");
  $("live-caption").textContent = "";

  const rec = new SR();
  rt.pttRec = rec;
  rec.lang = data.config.sttLang || "en-IN";
  rec.interimResults = true;
  rec.continuous = false;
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
    rt.recording = false;
    $("btn-mic").classList.remove("recording");
    $("mic-label").textContent = "SPEAK";
    resumeWake();
  };
  rec.onend = () => {
    const heard = (finalText || $("live-caption").textContent).trim();
    rt.recording = false;
    $("btn-mic").classList.remove("recording");
    $("mic-label").textContent = "SPEAK";
    if (heard) handleMessage(heard);
    else resumeWake();
  };
  try { rec.start(); } catch { rt.recording = false; $("btn-mic").classList.remove("recording"); $("mic-label").textContent = "SPEAK"; resumeWake(); }
}

const WAKE_RE = /(?:hey|hi|ok|okay|hello)\s+ultron|हे\s+अल्ट्रॉन|अरे\s+अल्ट्रॉन/i;
function pauseWakeTemp() { rt.wakePaused = true; try { rt.wakeRec?.stop(); } catch {} }
function resumeWake() {
  setMode("idle");
  if (rt.wakeEnabled) { rt.wakePaused = false; startWakeLoop(); }
}
function startWakeLoop() {
  if (!rt.wakeEnabled || rt.wakePaused || rt.recording || !SR) return;
  try { rt.wakeRec?.stop(); } catch {}
  const rec = new SR();
  rt.wakeRec = rec;
  rec.lang = data.config.sttLang || "en-IN";
  rec.continuous = true;
  rec.interimResults = true;
  rec.onresult = (ev) => {
    if (!rt.wakeEnabled || rt.wakePaused || rt.recording) return;
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const heard = (ev.results[i][0].transcript || "").trim();
      const m = heard.match(WAKE_RE);
      if (m) {
        pauseWakeTemp();
        const rest = heard.slice(m.index + m[0].length).replace(/^[\s,.:;!?-]+/, "").trim();
        if (ev.results[i].isFinal && rest.length > 2) handleMessage(rest);
        else {
          const wr = `Haan ${data.config.nickname || "boss"}, boliye?`;
          appendMessage("ultron", wr);
          speakText(wr, null, () => startPTT());
        }
        return;
      }
    }
  };
  rec.onend = () => {
    if (rt.wakeEnabled && !rt.wakePaused && !rt.recording && rt.mode === "idle") {
      setTimeout(startWakeLoop, 380);
    }
  };
  try { rec.start(); } catch {}
}

function toggleWake() {
  if (rt.wakeEnabled) {
    rt.wakeEnabled = false;
    pauseWakeTemp();
    $("btn-wake").classList.remove("active");
    $("btn-wake").setAttribute("aria-pressed", "false");
    setMode("idle");
    toast("Wake word disabled.");
  } else {
    if (!SR) { toast("Is browser mein wake word supported nahi hai."); return; }
    rt.wakeEnabled = true;
    rt.wakePaused = false;
    $("btn-wake").classList.add("active");
    $("btn-wake").setAttribute("aria-pressed", "true");
    setMode("idle");
    startWakeLoop();
    toast("Wake word active — say 'Hey Ultron'.");
  }
}

// =====================================================================
// Configuration Drawer & Tabs
// =====================================================================
function fillDrawer() {
  const c = data.config;
  const ig = data.instagram;
  $("opt-gemini-key").value = c.geminiKey || "";
  $("opt-model").value = c.model || "gemini-2.5-flash";
  $("opt-nick").value = c.nickname || "boss";
  $("opt-persona").value = c.persona || "ultron";
  $("opt-lang").value = c.lang || "Hinglish";
  $("opt-length").value = c.length || "short";
  $("opt-temp").value = c.temp ?? 0.6;
  $("temp-val").textContent = String(c.temp ?? 0.6);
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

function openDrawer(tabId = "tab-ai") {
  $("backdrop").classList.remove("hidden");
  $("drawer").classList.remove("hidden");
  switchTab(tabId);
  fillDrawer();
}

function closeDrawer() {
  $("backdrop").classList.add("hidden");
  $("drawer").classList.add("hidden");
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
    const row = document.createElement("div");
    row.className = "list-item" + (t.done ? " done" : "");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!t.done;
    cb.onchange = () => { t.done = cb.checked; saveState(); applyUI(); renderTasks(); };
    const sp = document.createElement("span");
    sp.textContent = t.text;
    const del = document.createElement("button");
    del.className = "del-btn";
    del.textContent = "DEL";
    del.onclick = () => { data.tasks = data.tasks.filter((x) => x.id !== t.id); saveState(); applyUI(); renderTasks(); };
    row.append(cb, sp, del);
    el.appendChild(row);
  });
}

function renderMemories() {
  const el = $("mem-list");
  if (!data.memories.length) el.innerHTML = `<div class="hint">No memories stored.</div>`;
  else {
    el.innerHTML = "";
    data.memories.forEach((m) => {
      const row = document.createElement("div");
      row.className = "list-item";
      const sp = document.createElement("span");
      sp.textContent = m.text;
      const del = document.createElement("button");
      del.className = "del-btn";
      del.textContent = "DEL";
      del.onclick = () => { data.memories = data.memories.filter((x) => x.id !== m.id); saveState(); applyUI(); renderMemories(); };
      row.append(sp, del);
      el.appendChild(row);
    });
  }

  const cEl = $("contacts-list");
  const entries = Object.entries(data.contacts);
  cEl.innerHTML = entries.length
    ? entries.map(([n, p]) => `<span class="contact-tag">${esc(n)}: ${esc(p)} <button type="button" data-del-c="${esc(n)}">×</button></span>`).join("")
    : `<span class="hint">No contacts saved yet.</span>`;
  cEl.querySelectorAll("[data-del-c]").forEach((b) => {
    b.onclick = () => { delete data.contacts[b.dataset.delC]; saveState(); renderMemories(); };
  });
}

function renderIgDrafts() {
  const drafts = data.instagram.drafts || [];
  $("ig-draft-count").textContent = String(drafts.length);
  const el = $("ig-drafts-list");
  if (!drafts.length) { el.innerHTML = `<div class="hint">No saved drafts yet. Use Reel Script or Caption buttons above.</div>`; return; }
  el.innerHTML = "";
  drafts.forEach((d) => {
    const box = document.createElement("div");
    box.className = "ig-post-row";
    box.innerHTML = `<div class="ig-post-stats"><strong style="color:var(--text);">${esc(d.title)}</strong><span><button class="del-btn" data-cp="1">COPY</button><button class="del-btn" data-rm="1">DEL</button></span></div><div class="ig-post-cap">${esc(d.body)}</div>`;
    box.querySelector("[data-cp]").onclick = () => copyText(d.body);
    box.querySelector("[data-rm]").onclick = () => {
      data.instagram.drafts = data.instagram.drafts.filter((x) => x.id !== d.id);
      saveState();
      renderIgDrafts();
    };
    el.appendChild(box);
  });
}

// ---------------- Smart Home-Screen Install Modal ----------------
function isInAppBrowser() {
  const ua = navigator.userAgent || "";
  return /FBAN|FBAV|Instagram|WhatsApp|Line|Telegram|Twitter|Snapchat|wv\)/i.test(ua);
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
}

function openInstallModal() {
  $("install-modal").classList.remove("hidden");
  $("install-url-box").value = APP_URL;
  const intentUrl = "intent://" + APP_URL.replace(/^https?:\/\//, "") + "#Intent;scheme=https;package=com.android.chrome;end";
  $("btn-open-chrome").href = intentUrl;

  if (isStandalone()) {
    $("install-status-badge").textContent = "STATUS // ALREADY INSTALLED ON HOME SCREEN";
    $("install-status-badge").style.color = "var(--green)";
  } else if (rt.deferredInstall) {
    $("install-status-badge").textContent = "STATUS // READY FOR 1-TAP INSTALL";
    $("install-status-badge").style.color = "var(--green)";
  } else {
    $("install-status-badge").textContent = "STATUS // FOLLOW STEPS BELOW TO ADD TO HOME SCREEN";
    $("install-status-badge").style.color = "var(--accent)";
  }

  $("btn-native-install").classList.toggle("hidden", !rt.deferredInstall);
  $("inapp-warning").classList.toggle("hidden", !isInAppBrowser());
}

function closeInstallModal() {
  $("install-modal").classList.add("hidden");
}

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  rt.deferredInstall = e;
  $("btn-native-install").classList.remove("hidden");
  $("btn-install-open").title = "Install ULTRON (Ready!)";
});

window.addEventListener("appinstalled", () => {
  rt.deferredInstall = null;
  toast("ULTRON installed on Home Screen.");
  closeInstallModal();
});

// Bundle standalone downloadable ULTRON.html (inlines styles.css + app.js)
async function downloadBundledHtml() {
  try {
    const [htmlRes, cssRes, jsRes] = await Promise.all([
      fetch("./index.html"),
      fetch("./styles.css"),
      fetch("./app.js")
    ]);
    let html = await htmlRes.text();
    const css = await cssRes.text();
    const js = await jsRes.text();
    html = html
      .replace('<link rel="stylesheet" href="./styles.css" />', () => `<style>\n${css}\n</style>`)
      .replace('<script src="./app.js"></script>', () => `<script>\n${js}\n</script>`);
    downloadFile("ULTRON.html", html, "text/html");
    toast("ULTRON.html downloaded.");
  } catch {
    toast("Offline? Use Install on Home Screen instead.");
  }
}

function downloadFile(name, content, mime = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([content], { type: mime }));
  a.download = name;
  a.click();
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
  await rt.deferredInstall.userChoice;
  rt.deferredInstall = null;
  $("btn-native-install").classList.add("hidden");
};

$("btn-mic").onclick = startPTT;
$("core-btn").onclick = startPTT;
$("btn-wake").onclick = toggleWake;

$("btn-audio").onclick = () => {
  data.config.autoSpeak = !data.config.autoSpeak;
  if (!data.config.autoSpeak) stopSpeaking();
  saveState();
  applyUI();
};

$("btn-reset-chat").onclick = () => {
  data.history = [];
  saveState();
  $("transcript").innerHTML = "";
  appendMessage("ultron", `Session reset ${data.config.nickname || "boss"}. Ready for next directive.`);
  toast("New session started.");
};

$("chat-form").onsubmit = (e) => {
  e.preventDefault();
  const val = $("chat-input").value.trim();
  if (!val) return;
  $("chat-input").value = "";
  handleMessage(val);
};

document.querySelectorAll(".cmd-chip").forEach((ch) => {
  ch.onclick = () => runAction(ch.dataset.action);
});

// AI & KEY tab
$("btn-toggle-key").onclick = () => {
  const inp = $("opt-gemini-key");
  const show = inp.type === "password";
  inp.type = show ? "text" : "password";
  $("btn-toggle-key").textContent = show ? "HIDE" : "SHOW";
};

$("btn-test-key").onclick = async () => {
  const k = $("opt-gemini-key").value.trim();
  const msg = $("key-msg");
  if (!k) { msg.style.color = "var(--red)"; msg.textContent = "API key paste karein."; return; }
  msg.style.color = "var(--text-soft)";
  msg.textContent = "Verifying key...";
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent($("opt-model").value)}:generateContent?key=${encodeURIComponent(k)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: "Reply OK" }] }] })
    });
    if (!r.ok) throw new Error("HTTP " + r.status);
    msg.style.color = "var(--green)";
    msg.textContent = "VERIFIED · KEY ACTIVE";
    saveAiSettings();
  } catch (e) {
    msg.style.color = "var(--red)";
    msg.textContent = "FAILED · " + e.message;
  }
};

function saveAiSettings() {
  const c = data.config;
  c.geminiKey = $("opt-gemini-key").value.trim();
  c.model = $("opt-model").value;
  c.nickname = $("opt-nick").value.trim() || "boss";
  c.persona = $("opt-persona").value;
  c.lang = $("opt-lang").value;
  c.length = $("opt-length").value;
  c.temp = Number($("opt-temp").value);
  c.customPrompt = $("opt-custom").value.trim();
  c.city = $("opt-city").value.trim() || "Karachi";
  c.waCC = $("opt-wa-cc").value;
  saveState();
  applyUI();
  toast("AI settings saved.");
}
$("opt-temp").oninput = () => $("temp-val").textContent = $("opt-temp").value;
$("btn-save-ai").onclick = saveAiSettings;

// Instagram tab
$("btn-ig-save").onclick = () => {
  const handle = normalizeHandle($("ig-username").value);
  data.instagram.username = handle;
  data.instagram.niche = $("ig-niche").value.trim();
  data.instagram.goal = $("ig-goal").value.trim();
  saveState();
  applyUI();
  $("ig-username").value = handle ? "@" + handle : "";
  toast(handle ? `Instagram @${handle} connected.` : "Profile cleared.");
};

$("btn-ig-open").onclick = () => {
  const h = normalizeHandle($("ig-username").value || data.instagram.username);
  window.open(h ? `https://www.instagram.com/${h}/` : "https://www.instagram.com/", "_blank", "noopener,noreferrer");
};

$("btn-toggle-ig-tok").onclick = () => {
  const inp = $("ig-token");
  const show = inp.type === "password";
  inp.type = show ? "text" : "password";
  $("btn-toggle-ig-tok").textContent = show ? "HIDE" : "SHOW";
};

$("btn-ig-test").onclick = async () => {
  data.instagram.userId = $("ig-user-id").value.trim();
  data.instagram.accessToken = $("ig-token").value.trim();
  saveState();
  const msg = $("ig-api-msg");
  const preview = $("ig-live-preview");
  if (!data.instagram.userId || !data.instagram.accessToken) {
    msg.style.color = "var(--red)";
    msg.textContent = "User ID aur Access Token dono required hain.";
    return;
  }
  msg.style.color = "var(--text-soft)";
  msg.textContent = "Connecting to Meta Graph API...";
  const res = await toolInstagramStats();
  if (res.ok && res.mode === "live_api") {
    msg.style.color = "var(--green)";
    msg.textContent = `CONNECTED · @${res.username} (${res.followers.toLocaleString()} followers)`;
    preview.classList.remove("hidden");
    preview.innerHTML = buildCardHtml({ type: "ig_profile", data: res });
    preview.querySelectorAll("[data-open-tab]").forEach((b) => b.classList.add("hidden"));
    toast("Instagram Graph API connected.");
  } else {
    msg.style.color = "var(--red)";
    msg.textContent = "ERROR · " + (res.error || "Check ID & token");
  }
};

$("btn-ig-disconnect").onclick = () => {
  data.instagram.userId = "";
  data.instagram.accessToken = "";
  data.instagram.profileCache = null;
  data.instagram.postsCache = [];
  $("ig-user-id").value = "";
  $("ig-token").value = "";
  $("ig-live-preview").classList.add("hidden");
  $("ig-api-msg").textContent = "API credentials cleared.";
  saveState();
  applyUI();
  toast("Instagram API disconnected.");
};

document.querySelectorAll("[data-ig-task]").forEach((b) => {
  b.onclick = () => {
    const h = normalizeHandle(data.instagram.username) || "my Instagram page";
    const niche = data.instagram.niche || "general content";
    const prompts = {
      reel: `Mera Instagram account @${h} (${niche}) ke liye ek high-retention 30-sec Reel hook aur short script likho, aur save_instagram_draft se save bhi karo.`,
      caption: `@${h} (${niche}) ki next post ke liye ek punchy Hinglish caption + 8 focused hashtags likho aur save_instagram_draft se save karo.`,
      bio: `@${h} (${niche}, goal: ${data.instagram.goal || "growth"}) ke liye ek sharp, authority-building 3-line Instagram bio likho aur save_instagram_draft se save karo.`,
      dm: `Ek professional aur friendly Instagram DM reply template likho jab koi @${h} se pricing ya collab poochhe, aur save_instagram_draft se save karo.`
    };
    closeDrawer();
    handleMessage(prompts[b.dataset.igTask]);
  };
});

// VOICE & UI tab
$("opt-rate").oninput = () => $("rate-val").textContent = `${$("opt-rate").value}x`;
$("btn-test-voice").onclick = () => {
  const v = $("opt-voice").value;
  data.config.voiceName = v;
  data.config.ttsMode = $("opt-tts-mode").value;
  data.config.speechRate = Number($("opt-rate").value);
  toast(`Testing ${v}...`);
  speakText(`System online ${data.config.nickname || "boss"}. Voice profile ${v} active hai.`, v, () => setMode("idle"));
};

document.querySelectorAll("[data-pick-theme]").forEach((btn) => {
  btn.onclick = () => {
    data.config.theme = btn.dataset.pickTheme;
    saveState();
    applyUI();
  };
});

$("btn-save-voice").onclick = () => {
  const c = data.config;
  c.ttsMode = $("opt-tts-mode").value;
  c.voiceName = $("opt-voice").value;
  c.sttLang = $("opt-stt-lang").value;
  c.speechRate = Number($("opt-rate").value);
  c.autoSpeak = $("opt-autospeak").checked;
  c.sfx = $("opt-sfx").checked;
  c.compactCore = $("opt-compact").checked;
  c.showTimestamps = $("opt-ts").checked;
  c.ytKey = $("opt-yt-key").value.trim();
  c.ytChannel = $("opt-yt-channel").value.trim();
  saveState();
  applyUI();
  toast("Voice & UI saved.");
};

// TASKS tab
$("task-form").onsubmit = (e) => {
  e.preventDefault();
  if (!$("task-input").value.trim()) return;
  addTask($("task-input").value);
  $("task-input").value = "";
  renderTasks();
  toast("Task added.");
};
$("btn-export-tasks").onclick = () => {
  const md = "# ULTRON Tasks\n\n" + data.tasks.map((t) => `- [${t.done ? "x" : " "}] ${t.text}`).join("\n") + "\n";
  downloadFile("tasks.md", md, "text/markdown");
};
$("btn-clear-done").onclick = () => {
  data.tasks = data.tasks.filter((t) => !t.done);
  saveState(); applyUI(); renderTasks();
};

// DATA tab
$("mem-form").onsubmit = (e) => {
  e.preventDefault();
  if (!$("mem-input").value.trim()) return;
  addMemory($("mem-input").value);
  $("mem-input").value = "";
  renderMemories();
  toast("Memory stored.");
};
$("contact-form").onsubmit = (e) => {
  e.preventDefault();
  const n = $("contact-name").value.trim().toLowerCase();
  const p = $("contact-phone").value.replace(/[^\d+]/g, "");
  if (!n || p.length < 7) { toast("Valid naam aur phone number dein."); return; }
  data.contacts[n] = p;
  $("contact-name").value = "";
  $("contact-phone").value = "";
  saveState(); renderMemories();
  toast("Contact saved.");
};
$("btn-export-backup").onclick = () => {
  downloadFile("ultron-backup.json", JSON.stringify(data, null, 2), "application/json");
  toast("Backup exported.");
};
$("import-backup").onchange = (e) => {
  const f = e.target.files?.[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const parsed = JSON.parse(r.result);
      Object.assign(data, parsed);
      saveState(); applyUI(); fillDrawer();
      toast("Backup restored.");
    } catch { toast("Invalid backup file."); }
  };
  r.readAsText(f);
};
$("btn-download-html").onclick = downloadBundledHtml;
$("btn-export-chat").onclick = () => {
  const lines = Array.from($("transcript").querySelectorAll(".msg")).map((m) => m.innerText.replace(/\n+/g, " "));
  downloadFile("ultron-chat.txt", lines.join("\n\n"));
};
$("btn-wipe-all").onclick = () => {
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  toast("Data cleared. Reloading...");
  setTimeout(() => location.reload(), 500);
};

// ---------------- Boot ----------------
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
applyUI();
setMode("idle");

appendMessage(
  "ultron",
  `ULTRON online hai ${data.config.nickname || "boss"}. Upar APP button se Home Screen pe install karein, aur CONFIG mein Gemini API key ya Instagram link karein.`
);

// Handle Home Screen shortcut query parameters
const params = new URLSearchParams(location.search);
if (params.get("action") === "briefing") {
  setTimeout(() => runAction("briefing"), 450);
} else if (params.get("tab") === "instagram") {
  setTimeout(() => openDrawer("tab-ig"), 300);
}
