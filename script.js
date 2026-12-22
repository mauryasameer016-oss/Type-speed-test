"use strict";

/* =========================================================
   Typing Speed Test
   ========================================================= */
const PASSAGES = {
  easy: [
    "The sun is bright today.",
    "I like to read books at night.",
    "A cat sat on the warm mat.",
    "We went to the park after lunch.",
    "The dog runs fast in the field.",
    "She drinks a cup of tea every morning.",
    "Birds sing early in the spring.",
    "My friend has a red bicycle.",
    "It is fun to learn new things.",
    "The moon looks big tonight."
  ],
  medium: [
    "Practice makes progress, so keep typing every day and your speed will slowly improve over time.",
    "A good programmer writes code that humans can read, and only incidentally that computers can run.",
    "The quick brown fox jumps over the lazy dog while the sun sets behind the quiet green hills.",
    "Learning to type without looking at the keyboard is a skill that saves hours of time every week.",
    "Every morning the city wakes up slowly, with shops opening their doors and buses filling the streets.",
    "Reading a little each day builds a strong vocabulary and makes writing feel easier and more natural."
  ],
  hard: [
    "\"Success is not final, failure is not fatal: it is the courage to continue that counts,\" said Winston Churchill, 1874–1965.",
    "Photosynthesis, a remarkably complex biochemical process, converts sunlight, water & carbon dioxide into glucose; oxygen is released as a by-product.",
    "In 1969, Apollo 11's lunar module \"Eagle\" touched down at 20:17 UTC; Neil Armstrong then became the first human to walk on the Moon.",
    "Cryptography, particularly asymmetric encryption (e.g., RSA), relies upon the computational difficulty of factoring enormous prime numbers.",
    "\"The only way to do great work is to love what you do.\" — Steve Jobs; however, perseverance, discipline, and curiosity matter equally!",
    "Quantum entanglement—Einstein's \"spooky action at a distance\"—describes particles whose states remain correlated regardless of separation."
  ]
};
const JOIN_COUNT = { easy: 4, medium: 2, hard: 2 };
const $ = (id) => document.getElementById(id);
const screens = { welcome: $("welcome"), test: $("test"), result: $("result") };
const els = {
  difficulty: $("difficulty"), duration: $("duration"),
  startBtn: $("startBtn"), passage: $("passage"), input: $("typingInput"),
  liveWpm: $("liveWpm"), liveAcc: $("liveAcc"), liveTime: $("liveTime"),
  liveMistakes: $("liveMistakes"), liveChars: $("liveChars"),
  progressBar: $("progressBar"),
  restartLive: $("restartLive"), quitBtn: $("quitBtn"),
  finalWpm: $("finalWpm"), recordMsg: $("recordMsg"),
  resAcc: $("resAcc"), resTotal: $("resTotal"), resCorrect: $("resCorrect"),
  resWrong: $("resWrong"), resTime: $("resTime"), resBest: $("resBest"),
  perfMsg: $("perfMsg"), tryAgainBtn: $("tryAgainBtn"), changeLevelBtn: $("changeLevelBtn"),
  historyWrap: $("historyWrap"), historyBody: $("historyBody"),
  themeToggle: $("themeToggle"), soundToggle: $("soundToggle")
};
let state = { text: "", spans: [], duration: 60, timeLeft: 60, timerId: null, startTime: null, running: false, finished: false };
let bestWpm = 0;
let history = [];
let soundOn = true;
function showScreen(name) {
  Object.entries(screens).forEach(([key, el]) => el.classList.toggle("active", key === name));
}
function randomItem(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function generatePassage(level) {
  const pool = PASSAGES[level].slice();
  const picked = [];
  const count = Math.min(JOIN_COUNT[level], pool.length);
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked.join(" ");
}
let audioCtx = null;
let noiseBuffer = null;
function getAudioCtx() {
  if (!soundOn) return null;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    if (!noiseBuffer) {
      const len = Math.floor(audioCtx.sampleRate * 0.06);
      noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return audioCtx;
  } catch (e) { return null; }
}
function playKeySound(kind = "correct", ch = "") {
  const ctx = getAudioCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const jitter = 0.92 + Math.random() * 0.16;
  if (kind === "error") {
    const osc = ctx.createOscillator(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(165 * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(88, now + 0.075);
    filter.type = "lowpass"; filter.frequency.value = 420;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
    osc.start(now); osc.stop(now + 0.09); return;
  }
  const isSpace = ch === " ", isDelete = kind === "delete";
  const noise = ctx.createBufferSource(); noise.buffer = noiseBuffer;
  const band = ctx.createBiquadFilter(); band.type = "bandpass";
  band.frequency.value = (isSpace ? 1350 : isDelete ? 1700 : 2500) * jitter;
  band.Q.value = isSpace ? 1.8 : 2.4;
  const nGain = ctx.createGain();
  const clickVol = isDelete ? 0.055 : isSpace ? 0.09 : 0.075;
  nGain.gain.setValueAtTime(clickVol, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + (isSpace ? 0.022 : 0.015));
  noise.connect(band); band.connect(nGain); nGain.connect(ctx.destination);
  noise.start(now); noise.stop(now + 0.028);
  const body = ctx.createOscillator(), bGain = ctx.createGain();
  body.type = "sine";
  const baseFreq = (isSpace ? 128 : isDelete ? 148 : 190) * jitter;
  body.frequency.setValueAtTime(baseFreq, now);
  body.frequency.exponentialRampToValueAtTime(baseFreq * 0.42, now + 0.038);
  bGain.gain.setValueAtTime(0.001, now);
  bGain.gain.linearRampToValueAtTime(isSpace ? 0.14 : isDelete ? 0.065 : 0.095, now + 0.003);
  bGain.gain.exponentialRampToValueAtTime(0.001, now + (isSpace ? 0.052 : 0.04));
  body.connect(bGain); bGain.connect(ctx.destination);
  body.start(now); body.stop(now + 0.058);
}
function playTickSound(timeLeft) {
  const ctx = getAudioCtx(); if (!ctx) return;
  const now = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = "sine"; osc.frequency.setValueAtTime(timeLeft === 1 ? 880 : 620, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.055, now + 0.004);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
  osc.connect(gain); gain.connect(ctx.destination); osc.start(now); osc.stop(now + 0.095);
}
function playFinishSound(isRecord) {
  const ctx = getAudioCtx(); if (!ctx) return;
  const now = ctx.currentTime;
  const notes = isRecord ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 659.25, 783.99];
  notes.forEach((freq, i) => {
    const start = now + i * 0.085, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = isRecord ? "triangle" : "sine"; osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(isRecord ? 0.08 : 0.06, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
    osc.connect(gain); gain.connect(ctx.destination); osc.start(start); osc.stop(start + 0.36);
  });
}
let lastInputLen = 0;
function prepareTest() {
  clearInterval(state.timerId);
  state.duration = parseInt(els.duration.value, 10);
  state.timeLeft = state.duration; state.running = false; state.finished = false;
  state.startTime = null; lastInputLen = 0;
  state.text = generatePassage(els.difficulty.value);
  els.passage.innerHTML = ""; state.spans = [];
  for (const ch of state.text) {
    const s = document.createElement("span"); s.textContent = ch;
    els.passage.appendChild(s); state.spans.push(s);
  }
  els.passage.scrollTop = 0; els.input.value = ""; els.input.disabled = false;
  updateStats(); highlight(); showScreen("test"); els.input.focus();
}
function highlight() {
  const typed = els.input.value;
  for (let i = 0; i < state.spans.length; i++) {
    const span = state.spans[i]; span.className = "";
    if (i < typed.length) span.className = typed[i] === state.text[i] ? "correct" : "incorrect";
    else if (i === typed.length) span.className = "current";
  }
  const cur = state.spans[Math.min(typed.length, state.spans.length - 1)];
  if (cur && cur.offsetTop > els.passage.scrollTop + els.passage.clientHeight - 40) els.passage.scrollTop = cur.offsetTop - 40;
}
function computeStats() {
  const typed = els.input.value; let correct = 0;
  for (let i = 0; i < typed.length; i++) if (typed[i] === state.text[i]) correct++;
  const total = typed.length, wrong = total - correct;
  const elapsedSec = state.startTime ? (performance.now() - state.startTime) / 1000 : 0;
  const minutes = Math.max(elapsedSec, 1) / 60;
  const wpm = state.startTime ? Math.round((correct / 5) / minutes) : 0;
  const accuracy = total === 0 ? 100 : Math.round((correct / total) * 100);
  return { correct, wrong, total, wpm, accuracy, elapsedSec };
}
function updateStats() {
  const s = computeStats();
  els.liveWpm.textContent = s.wpm; els.liveAcc.textContent = s.accuracy + "%";
  els.liveTime.textContent = state.timeLeft + "s"; els.liveMistakes.textContent = s.wrong;
  els.liveChars.textContent = s.total;
  els.progressBar.style.width = (state.text ? (s.total / state.text.length) * 100 : 0) + "%";
  return s;
}
function startTimer() {
  state.running = true; state.startTime = performance.now();
  state.timerId = setInterval(() => {
    state.timeLeft--;
    if (state.timeLeft <= 5 && state.timeLeft > 0) playTickSound(state.timeLeft);
    updateStats(); if (state.timeLeft <= 0) finishTest();
  }, 1000);
}
els.input.addEventListener("input", () => {
  if (state.finished) return;
  if (!state.running && els.input.value.length > 0) startTimer();
  if (els.input.value.length > state.text.length) els.input.value = els.input.value.slice(0, state.text.length);
  highlight(); const s = updateStats();
  if (s.total < lastInputLen) playKeySound("delete");
  else if (s.total > 0) {
    const ch = els.input.value.slice(-1);
    playKeySound(ch === state.text[s.total - 1] ? "correct" : "error", ch);
  }
  lastInputLen = s.total;
  if (els.input.value.length === state.text.length) finishTest();
});
els.input.addEventListener("paste", (e) => e.preventDefault());
function finishTest() {
  if (state.finished) return;
  state.finished = true; clearInterval(state.timerId); els.input.disabled = true;
  const s = computeStats();
  const timeTaken = state.startTime ? Math.min(state.duration, Math.max(1, Math.round(s.elapsedSec))) : 0;
  const finalWpm = timeTaken ? Math.round((s.correct / 5) / (timeTaken / 60)) : 0;
  const isRecord = finalWpm > bestWpm && finalWpm > 0;
  if (isRecord) bestWpm = finalWpm;
  history.unshift({ level: els.difficulty.options[els.difficulty.selectedIndex].value, duration: state.duration, wpm: finalWpm, acc: s.accuracy });
  els.finalWpm.textContent = finalWpm + " WPM"; els.resAcc.textContent = s.accuracy + "%";
  els.resTotal.textContent = s.total; els.resCorrect.textContent = s.correct;
  els.resWrong.textContent = s.wrong; els.resTime.textContent = timeTaken + " seconds";
  els.resBest.textContent = bestWpm + " WPM"; els.recordMsg.classList.toggle("hidden", !isRecord);
  els.perfMsg.textContent = performanceMessage(finalWpm, s.accuracy);
  renderHistory(); showScreen("result"); playFinishSound(isRecord);
}
function performanceMessage(wpm, acc) {
  if (wpm === 0) return "Start typing to get a score!";
  if (acc < 80) return "Slow down a little – accuracy matters! 🎯";
  if (wpm >= 60) return "Outstanding! You're a typing pro! 🚀";
  if (wpm >= 40) return "Great Job! You hit the target! 🎉";
  if (wpm >= 25) return "Good effort – keep practising! 👍";
  return "Nice start – practise daily to improve! 💪";
}
function renderHistory() {
  els.historyWrap.classList.toggle("hidden", history.length === 0);
  els.historyBody.innerHTML = "";
  history.forEach((h, i) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${history.length - i}</td><td>${h.level}</td><td>${h.duration}s</td><td>${h.wpm}</td><td>${h.acc}%</td>`;
    els.historyBody.appendChild(tr);
  });
}
els.startBtn.addEventListener("click", prepareTest);
els.restartLive.addEventListener("click", prepareTest);
els.tryAgainBtn.addEventListener("click", prepareTest);
els.changeLevelBtn.addEventListener("click", () => showScreen("welcome"));
els.quitBtn.addEventListener("click", () => {
  clearInterval(state.timerId); state.running = false; showScreen("welcome");
});
els.duration.addEventListener("change", () => { els.liveTime.textContent = els.duration.value + "s"; });
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && screens.test.classList.contains("active")) prepareTest();
  if (e.key === "Enter" && screens.result.classList.contains("active")) prepareTest();
});
els.themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("dark");
  els.themeToggle.textContent = document.body.classList.contains("dark") ? "☀️" : "🌙";
});
els.soundToggle.addEventListener("click", () => {
  soundOn = !soundOn; els.soundToggle.textContent = soundOn ? "🔊" : "🔇";
});