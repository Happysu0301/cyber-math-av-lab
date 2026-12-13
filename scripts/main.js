import { HarmonicAudioEngine, formatNoteLabel } from "./audio-engine.js";
import { FourierLab } from "./fourier-lab.js";

const audioEngine = new HarmonicAudioEngine();

const fourierLab = new FourierLab({
  canvas: document.getElementById("fourier-canvas"),
  spectrumCanvas: document.getElementById("spectrum-canvas"),
  readoutEl: document.getElementById("fourier-readout"),
  summaryEl: document.getElementById("harmonic-summary"),
  drawStatusEl: document.getElementById("draw-status"),
  audioEngine,
});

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
    tabButtons.forEach((b) => b.classList.toggle("active", b === btn));
    Object.entries(panels).forEach(([key, el]) => {
      el.classList.toggle("active", key === target);
    });
    if (target === "fourier") {
      fourierLab.resize();
      fourierLab.start();
    } else {
      fourierLab.stop();
    }
  });
});

// 预设曲线按钮
const presetButtons = document.querySelectorAll("#preset-buttons .chip-btn");
presetButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    presetButtons.forEach((b) => b.classList.toggle("active", b === btn));
    fourierLab.loadPreset(btn.dataset.preset);
  });
});

// 播放 / 暂停 & 重置轨迹
const btnPlay = document.getElementById("btn-toggle-play");
btnPlay.addEventListener("click", () => {
  const playing = fourierLab.togglePlay();
  btnPlay.textContent = playing ? "⏸ 暂停旋转" : "▶ 继续旋转";
});

document.getElementById("btn-clear-trail").addEventListener("click", () => {
  fourierLab.resetTrail();
});

// 数学调控滑块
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

// 泛音合成器交互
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

window.addEventListener("resize", () => fourierLab.resize());
