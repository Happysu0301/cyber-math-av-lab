import { HarmonicAudioEngine, formatNoteLabel } from "./audio-engine.js";
import { FourierLab } from "./fourier-lab.js";
import { FieldLab } from "./field-lab.js";

const audioEngine = new HarmonicAudioEngine();

const fourierLab = new FourierLab({
  canvas: document.getElementById("fourier-canvas"),
  spectrumCanvas: document.getElementById("spectrum-canvas"),
  readoutEl: document.getElementById("fourier-readout"),
  summaryEl: document.getElementById("harmonic-summary"),
  drawStatusEl: document.getElementById("draw-status"),
  audioEngine,
});

const fieldLab = new FieldLab({
  canvas: document.getElementById("field-canvas"),
  spectrumCanvas: document.getElementById("field-spectrum-canvas"),
  formulaEl: document.getElementById("field-formula"),
  readoutEl: document.getElementById("field-readout"),
  tipEl: document.getElementById("field-tip"),
});

let activeTab = "fourier";
fourierLab.start();

// 顶栏模块切换
const tabButtons = document.querySelectorAll(".tab-btn");
const panels = {
  fourier: document.getElementById("panel-fourier"),
  field: document.getElementById("panel-field"),
};

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.tab;
    if (target === activeTab) return;
    activeTab = target;

    tabButtons.forEach((b) => b.classList.toggle("active", b === btn));
    Object.entries(panels).forEach(([key, el]) => {
      el.classList.toggle("active", key === target);
    });

    if (target === "fourier") {
      fieldLab.stop();
      resetFieldAudioButtons("off");
      fourierLab.resize();
      fourierLab.start();
    } else {
      fourierLab.stop();
      fieldLab.resize();
      fieldLab.start();
    }
  });
});

// ================= 实验一：傅里叶谐波画圆控制 =================
const presetButtons = document.querySelectorAll("#preset-buttons .chip-btn");
presetButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    presetButtons.forEach((b) => b.classList.toggle("active", b === btn));
    fourierLab.loadPreset(btn.dataset.preset);
  });
});

const btnPlay = document.getElementById("btn-toggle-play");
btnPlay.addEventListener("click", () => {
  const playing = fourierLab.togglePlay();
  btnPlay.textContent = playing ? "⏸ 暂停旋转" : "▶ 继续旋转";
});

document.getElementById("btn-clear-trail").addEventListener("click", () => {
  fourierLab.resetTrail();
});

const sliderHarmonics = document.getElementById("slider-harmonics");
const valHarmonics = document.getElementById("val-harmonics");
sliderHarmonics.addEventListener("input", () => {
  const n = Number(sliderHarmonics.value);
  valHarmonics.textContent = String(n);
  fourierLab.setHarmonicCount(n);
});

const sliderSpeed = document.getElementById("slider-speed");
const valSpeed = document.getElementById("val-speed");
sliderSpeed.addEventListener("input", () => {
  const v = Number(sliderSpeed.value);
  valSpeed.textContent = `${v.toFixed(1)}×`;
  fourierLab.setSpeed(v);
});

const sliderSparks = document.getElementById("slider-sparks");
const valSparks = document.getElementById("val-sparks");
sliderSparks.addEventListener("input", () => {
  const p = Number(sliderSparks.value);
  valSparks.textContent = `${p}%`;
  fourierLab.setSparkIntensity(p);
});

document.getElementById("chk-circles").addEventListener("change", (e) => {
  fourierLab.setShowCircles(e.target.checked);
});

document.getElementById("chk-grid").addEventListener("change", (e) => {
  fourierLab.setShowGrid(e.target.checked);
});

const btnAudio = document.getElementById("btn-audio-toggle");
btnAudio.addEventListener("click", async () => {
  const enabled = await audioEngine.toggle();
  btnAudio.classList.toggle("active", enabled);
  btnAudio.textContent = enabled ? "🔊 声光联动运行中" : "🔇 开启声光联动";
});

const sliderBaseFreq = document.getElementById("slider-basefreq");
const valBaseFreq = document.getElementById("val-basefreq");
sliderBaseFreq.addEventListener("input", () => {
  const hz = Number(sliderBaseFreq.value);
  valBaseFreq.textContent = formatNoteLabel(hz);
  audioEngine.setBaseFreq(hz);
});

const sliderVolume = document.getElementById("slider-volume");
const valVolume = document.getElementById("val-volume");
sliderVolume.addEventListener("input", () => {
  const v = Number(sliderVolume.value);
  valVolume.textContent = `${v}%`;
  audioEngine.setVolume(v / 100);
});

// ================= 实验二：复变与频谱粒子场控制 =================
const fieldPresets = document.querySelectorAll("#field-presets .chip-btn");
fieldPresets.forEach((btn) => {
  btn.addEventListener("click", () => {
    fieldPresets.forEach((b) => b.classList.toggle("active", b === btn));
    fieldLab.setField(btn.dataset.field);
  });
});

document.getElementById("btn-supernova").addEventListener("click", () => {
  fieldLab.burstSupernova();
});

const fieldAudioLabel = document.getElementById("field-audio-label");
const fieldAudioButtons = document.querySelectorAll("#field-audio-modes .chip-btn");
const audioLabelMap = {
  off: "当前声源：静音纯视觉",
  synth: "当前声源：赛博电子脉冲 (120 BPM)",
  mic: "当前声源：实时麦克风频谱",
};

function resetFieldAudioButtons(mode) {
  fieldAudioButtons.forEach((b) => b.classList.toggle("active", b.dataset.audio === mode));
  fieldAudioLabel.textContent = audioLabelMap[mode] || audioLabelMap.off;
}

fieldAudioButtons.forEach((btn) => {
  btn.addEventListener("click", async () => {
    const actualMode = await fieldLab.setAudioMode(btn.dataset.audio);
    resetFieldAudioButtons(actualMode);
  });
});

const sliderParticles = document.getElementById("slider-particles");
const valParticles = document.getElementById("val-particles");
sliderParticles.addEventListener("input", () => {
  const n = Number(sliderParticles.value);
  valParticles.textContent = String(n);
  fieldLab.setParticleCount(n);
});

const sliderFlowSpeed = document.getElementById("slider-flowspeed");
const valFlowSpeed = document.getElementById("val-flowspeed");
sliderFlowSpeed.addEventListener("input", () => {
  const v = Number(sliderFlowSpeed.value);
  valFlowSpeed.textContent = `${v.toFixed(1)}×`;
  fieldLab.setFlowSpeed(v);
});

const sliderTrail = document.getElementById("slider-trail");
const valTrail = document.getElementById("val-trail");
sliderTrail.addEventListener("input", () => {
  const p = Number(sliderTrail.value);
  valTrail.textContent = `${p}%`;
  fieldLab.setTrailLength(p);
});

document.getElementById("chk-phase-color").addEventListener("change", (e) => {
  fieldLab.setPhaseColoring(e.target.checked);
});

window.addEventListener("resize", () => {
  if (activeTab === "fourier") fourierLab.resize();
  else fieldLab.resize();
});
