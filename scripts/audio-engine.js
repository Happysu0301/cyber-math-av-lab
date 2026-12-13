/**
 * Web Audio API 实时泛音合成器
 * 将复数傅里叶分解后的前 K 个主谐波 |c_k| 映射为平滑、悦耳的加法正弦泛音，
 * 让用户在观察旋转本轮的同时“听见”几何图形的频谱特征。
 */

const MAX_VOICES = 10;

export class HarmonicAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.filter = null;
    this.voices = [];
    this.isEnabled = false;
    this.baseFreq = 196; // G3
    this.volume = 0.35;
    this.latestHarmonics = [];
  }

  _initContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 1800;
    this.filter.Q.value = 1.6;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;

    this.filter.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    // 预建 10 路正弦泛音振荡器，避免频繁创建节点造成爆音
    for (let i = 0; i < MAX_VOICES; i++) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 3 === 0 ? "triangle" : "sine";
      osc.frequency.value = this.baseFreq * (i + 1);
      gain.gain.value = 0;

      osc.connect(gain);
      gain.connect(this.filter);
      osc.start();
      this.voices.push({ osc, gain });
    }
  }

  async toggle() {
    this._initContext();
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }
    this.isEnabled = !this.isEnabled;
    const now = this.ctx.currentTime;

    if (this.isEnabled) {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.volume * 0.32, now, 0.08);
      this.updateFromHarmonics(this.latestHarmonics);
    } else {
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }
    return this.isEnabled;
  }

  setBaseFreq(freq) {
    this.baseFreq = freq;
    if (this.isEnabled) {
      this.updateFromHarmonics(this.latestHarmonics);
    }
  }

  setVolume(normVolume) {
    this.volume = normVolume;
    if (this.ctx && this.isEnabled) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.32, this.ctx.currentTime, 0.05);
    }
  }

  /**
   * 根据当前活跃谐波系数同步声音泛音
   * @param {Array<{freq: number, amp: number}>} harmonics
   */
  updateFromHarmonics(harmonics) {
    this.latestHarmonics = harmonics || [];
    if (!this.ctx || !this.isEnabled) return;

    const now = this.ctx.currentTime;
    // 过滤掉直流分量 freq === 0，按幅值降序取前 MAX_VOICES 个
    const active = this.latestHarmonics
      .filter((h) => h.freq !== 0 && h.amp > 0.5)
      .slice(0, MAX_VOICES);

    const maxAmp = active.length > 0 ? active[0].amp : 1;
    // 用柔和的泛音比防止高阶频率刺耳
    const pentatonicRatios = [1, 1.125, 1.25, 1.5, 1.667, 2, 2.25, 2.5, 3, 4];

    for (let i = 0; i < MAX_VOICES; i++) {
      const voice = this.voices[i];
      const item = active[i];
      if (item) {
        const order = Math.abs(item.freq);
        const harmonicRatio =
          order <= pentatonicRatios.length
            ? pentatonicRatios[order - 1]
            : Math.min(6, 1 + (order % 12) * 0.35);
        const targetFreq = Math.min(2400, this.baseFreq * harmonicRatio);
        // 高次泛音自动衰减，听感接近温润的赛博合成器 Pad
        const weight = (item.amp / maxAmp) / (1 + i * 0.55);

        voice.osc.frequency.setTargetAtTime(targetFreq, now, 0.09);
        voice.gain.gain.setTargetAtTime(weight * 0.28, now, 0.1);
      } else {
        voice.gain.gain.setTargetAtTime(0, now, 0.08);
      }
    }
  }

  /**
   * 根据画笔尖端速度微调低通滤波截止频率，增强动态沉浸感
   */
  modulateFilter(energyNorm) {
    if (!this.ctx || !this.isEnabled) return;
    const cutoff = 700 + Math.min(1, Math.max(0, energyNorm)) * 2400;
    this.filter.frequency.setTargetAtTime(cutoff, this.ctx.currentTime, 0.08);
  }
}

export function formatNoteLabel(freq) {
  const notes = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const midi = Math.round(69 + 12 * Math.log2(freq / 440));
  const noteName = notes[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${Math.round(freq)} Hz (${noteName}${octave})`;
}
