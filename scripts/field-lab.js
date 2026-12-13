/**
 * 实验二：复变映射流体 & 音频频谱引力粒子场
 *
 * 结合复分析向量场 f(z)（含偶极奇点、双曲鞍场、指数螺旋与复正弦干涉）
 * 与 Web Audio API AnalyserNode 实时频谱脉冲（支持内置赛博电子节拍或麦克风输入），
 * 叠加鼠标黑洞引力 / 左键超新星斥力交互。
 */

const COMPLEX_FIELDS = {
  dipole: {
    label: "f(z) = 1/(z - 0.85) - 1/(z + 0.85)",
    eval(x, y, t) {
      // 偶极奇点流场 + 轻微旋转相位调制
      const a = 0.85 + 0.08 * Math.sin(t * 0.7);
      const dx1 = x - a;
      const dy1 = y;
      const r1 = dx1 * dx1 + dy1 * dy1 + 0.045;

      const dx2 = x + a;
      const dy2 = y;
      const r2 = dx2 * dx2 + dy2 * dy2 + 0.045;

      // 1/(x + iy) = (x - iy)/(x^2 + y^2)
      const u = dx1 / r1 - dx2 / r2;
      const v = -dy1 / r1 + dy2 / r2;
      // 加入微量涡旋切向分量，让流线更具动态旋转张力
      return { vx: u - 0.18 * v, vy: v + 0.18 * u };
    },
  },
  saddle: {
    label: "f(z) = z² - 1",
    eval(x, y, t) {
      const shift = 0.95 + 0.15 * Math.cos(t * 0.6);
      const vx = x * x - y * y - shift;
      const vy = 2 * x * y;
      return { vx: vx * 0.65, vy: vy * 0.65 };
    },
  },
  spiral: {
    label: "f(z) = e^(i·z) + 0.35i·z",
    eval(x, y, t) {
      // e^{i(x+iy)} = e^{-y}(cos x + i sin x)，做软限幅避免外围发散过快
      const env = Math.exp(Math.max(-1.6, Math.min(1.6, -y * 0.75)));
      const phase = x * 1.45 + t * 0.45;
      const vx = env * Math.cos(phase) - 0.35 * y;
      const vy = env * Math.sin(phase) + 0.35 * x;
      return { vx, vy };
    },
  },
  quantum: {
    label: "f(z) = sin(2z) + 0.65i / z",
    eval(x, y, t) {
      // sin(2x + 2iy) = sin(2x)cosh(2y) + i cos(2x)sinh(2y)
      const cy = Math.max(-1.3, Math.min(1.3, y));
      const sinRe = Math.sin(2 * x + t * 0.35) * Math.cosh(1.2 * cy);
      const sinIm = Math.cos(2 * x + t * 0.35) * Math.sinh(1.2 * cy);
      const r2 = x * x + y * y + 0.08;
      // 0.65i / (x + iy) = (0.65y + 0.65i x) / r2
      const vx = sinRe * 0.65 + (0.65 * y) / r2;
      const vy = sinIm * 0.65 + (0.65 * x) / r2;
      return { vx, vy };
    },
  },
};

/**
 * 频谱音频源管理器：支持静音 / 内置赛博电子脉冲 / 实时麦克风 FFT
 */
class SpectralAudioSource {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.mode = "off"; // 'off' | 'synth' | 'mic'
    this.pulseTimer = null;
    this.step = 0;
    this.micStream = null;
    this.micSource = null;
    this.synthBus = null;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

      this.synthBus = this.ctx.createGain();
      this.synthBus.gain.value = 0.24;
      this.synthBus.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }
  }

  async setMode(nextMode) {
    this.stopAll();
    if (nextMode === "off") {
      this.mode = "off";
      return { mode: "off", message: "纯视觉复变粒子模式运行中" };
    }

    this._ensureContext();
    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }

    if (nextMode === "synth") {
      this.mode = "synth";
      this._startCyberGroove();
      return { mode: "synth", message: "🎵 赛博脉冲节拍已激活：粒子场随低音实时律动" };
    }

    if (nextMode === "mic") {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        this.mode = "off";
        return { mode: "off", message: "当前浏览器不支持麦克风采集，请使用赛博脉冲模式" };
      }
      try {
        // 麦克风只接 analyser 不接 speakers，彻底防止啸叫
        this.analyser.disconnect();
        this.micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.micSource = this.ctx.createMediaStreamSource(this.micStream);
        this.micSource.connect(this.analyser);
        this.mode = "mic";
        return { mode: "mic", message: "🎙️ 麦克风实时频谱已接通：放首音乐或说话试试！" };
      } catch {
        this.analyser.connect(this.ctx.destination);
        this.mode = "off";
        return { mode: "off", message: "麦克风权限未授权，已回退至纯视觉模式" };
      }
    }

    return { mode: "off", message: "" };
  }

  stopAll() {
    if (this.pulseTimer) {
      clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
    if (this.micSource) {
      this.micSource.disconnect();
      this.micSource = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.analyser && this.ctx) {
      try {
        this.analyser.disconnect();
        this.analyser.connect(this.ctx.destination);
      } catch {
        // 忽略重复连接
      }
    }
    this.mode = "off";
  }

  /**
   * 内置 120 BPM 赛博低音 Kick + 五声琶音合成器
   */
  _startCyberGroove() {
    const arpNotes = [130.81, 155.56, 196.0, 233.08, 261.63, 311.13, 392.0, 233.08];
    const triggerStep = () => {
      if (!this.ctx || this.mode !== "synth") return;
      const now = this.ctx.currentTime;
      const s = this.step % 16;

      // 4/4 拍电子 Kick（驱动粒子场脉冲）
      if (s % 4 === 0) {
        const kickOsc = this.ctx.createOscillator();
        const kickGain = this.ctx.createGain();
        kickOsc.type = "sine";
        kickOsc.frequency.setValueAtTime(145, now);
        kickOsc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

        kickGain.gain.setValueAtTime(0.85, now);
        kickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        kickOsc.connect(kickGain);
        kickGain.connect(this.synthBus);
        kickOsc.start(now);
        kickOsc.stop(now + 0.24);
      }

      // 赛博空间琶音 Pluck
      const freq = arpNotes[s % arpNotes.length] * (s >= 8 ? 1.5 : 1.0);
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(340, now + 0.18);

      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.synthBus);
      osc.start(now);
      osc.stop(now + 0.22);

      this.step++;
    };

    triggerStep();
    this.pulseTimer = setInterval(triggerStep, 125); // 16分音符 @ 120 BPM
  }

  sampleSpectrum() {
    if (!this.analyser || this.mode === "off") {
      return { bass: 0, mid: 0, bins: null };
    }
    this.analyser.getByteFrequencyData(this.freqData);
    let bassSum = 0;
    let midSum = 0;
    for (let i = 0; i < 8; i++) bassSum += this.freqData[i];
    for (let i = 8; i < 24; i++) midSum += this.freqData[i];

    return {
      bass: bassSum / (8 * 255),
      mid: midSum / (16 * 255),
      bins: this.freqData,
    };
  }
}

export class FieldLab {
  constructor({ canvas, spectrumCanvas, formulaEl, readoutEl, tipEl }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.spectrumCanvas = spectrumCanvas;
    this.sCtx = spectrumCanvas.getContext("2d");
    this.formulaEl = formulaEl;
    this.readoutEl = readoutEl;
    this.tipEl = tipEl;

    this.audio = new SpectralAudioSource();
    this.fieldKey = "dipole";
    this.particleCount = 1100;
    this.flowSpeed = 1.0;
    this.trailFade = 0.085;
    this.phaseColoring = true;

    this.particles = [];
    this.time = 0;
    this.rafId = null;

    this.pointer = { active: false, down: false, x: 0, y: 0, cx: 0, cy: 0 };

    this._bindPointer();
    this.resize();
    this._resetParticles();
    this.setField("dipole");
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width || 720;
    this.height = rect.height || 540;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sRect = this.spectrumCanvas.getBoundingClientRect();
    this.sWidth = sRect.width || 720;
    this.sHeight = sRect.height || 76;
    this.spectrumCanvas.width = Math.floor(this.sWidth * dpr);
    this.spectrumCanvas.height = Math.floor(this.sHeight * dpr);
    this.sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.ctx.fillStyle = "#050814";
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  _bindPointer() {
    const updatePos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = e.clientX - rect.left;
      this.pointer.y = e.clientY - rect.top;
      const scale = Math.min(this.width, this.height) * 0.22;
      this.pointer.cx = (this.pointer.x - this.width / 2) / scale;
      this.pointer.cy = -(this.pointer.y - this.height / 2) / scale;
    };

    this.canvas.addEventListener("pointerenter", (e) => {
      this.pointer.active = true;
      updatePos(e);
    });

    this.canvas.addEventListener("pointermove", (e) => {
      this.pointer.active = true;
      updatePos(e);
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      this.pointer.down = true;
      updatePos(e);
    });

    window.addEventListener("pointerup", () => {
      this.pointer.down = false;
    });

    this.canvas.addEventListener("pointerleave", () => {
      this.pointer.active = false;
      this.pointer.down = false;
    });
  }

  _spawnParticle() {
    const x = Math.random() * this.width;
    const y = Math.random() * this.height;
    return {
      x,
      y,
      px: x,
      py: y,
      life: 40 + Math.random() * 140,
      maxLife: 180,
      hueOffset: (Math.random() - 0.5) * 26,
    };
  }

  _resetParticles() {
    this.particles = Array.from({ length: this.particleCount }, () => this._spawnParticle());
  }

  setField(key) {
    if (!COMPLEX_FIELDS[key]) return;
    this.fieldKey = key;
    this.formulaEl.textContent = COMPLEX_FIELDS[key].label;
    this.ctx.fillStyle = "#050814";
    this.ctx.fillRect(0, 0, this.width, this.height);
    this._resetParticles();
  }

  setParticleCount(n) {
    this.particleCount = n;
    while (this.particles.length < n) {
      this.particles.push(this._spawnParticle());
    }
    if (this.particles.length > n) {
      this.particles.length = n;
    }
  }

  setFlowSpeed(v) {
    this.flowSpeed = v;
  }

  setTrailLength(percent) {
    // 拖尾越长 -> 每帧覆盖透明度越低
    this.trailFade = 0.22 - (percent / 100) * 0.19;
  }

  setPhaseColoring(flag) {
    this.phaseColoring = flag;
  }

  async setAudioMode(mode) {
    const res = await this.audio.setMode(mode);
    if (res.message) {
      this.tipEl.textContent = res.message;
    }
    return res.mode;
  }

  burstSupernova() {
    const cx = this.width / 2;
    const cy = this.height / 2;
    for (const p of this.particles) {
      const ang = Math.random() * Math.PI * 2;
      const r = 10 + Math.random() * 65;
      p.x = cx + Math.cos(ang) * r;
      p.y = cy + Math.sin(ang) * r;
      p.px = p.x;
      p.py = p.y;
      p.life = 110 + Math.random() * 80;
    }
  }

  start() {
    if (this.rafId) return;
    const loop = () => {
      this._render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.audio.stopAll();
  }

  _render() {
    const ctx = this.ctx;
    const field = COMPLEX_FIELDS[this.fieldKey];
    const spec = this.audio.sampleSpectrum();
    const audioBoost = 1 + spec.bass * 2.4;

    this.time += 0.016 * this.flowSpeed;

    // 柔光残影衰减背景
    ctx.fillStyle = `rgba(5, 8, 20, ${this.trailFade})`;
    ctx.fillRect(0, 0, this.width, this.height);

    // 音频低音爆发脉冲光环
    if (spec.bass > 0.25) {
      const pulseR = 45 + spec.bass * Math.min(this.width, this.height) * 0.38;
      ctx.save();
      ctx.strokeStyle = `rgba(0, 245, 212, ${spec.bass * 0.26})`;
      ctx.lineWidth = 1.5 + spec.bass * 3;
      ctx.beginPath();
      ctx.arc(this.width / 2, this.height / 2, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const scale = Math.min(this.width, this.height) * 0.22;
    const halfW = this.width / 2;
    const halfH = this.height / 2;

    ctx.save();
    ctx.lineCap = "round";

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.px = p.x;
      p.py = p.y;

      // 像素坐标 -> 复平面坐标 z = x + iy
      const zx = (p.x - halfW) / scale;
      const zy = -(p.y - halfH) / scale;

      const vec = field.eval(zx, zy, this.time);
      let vx = vec.vx;
      let vy = -vec.vy; // 屏幕 y 轴向下

      // 鼠标黑洞引力 / 按下切换为超新星排斥波
      if (this.pointer.active) {
        const dx = this.pointer.x - p.x;
        const dy = this.pointer.y - p.y;
        const dist2 = dx * dx + dy * dy + 900;
        const force = (this.pointer.down ? -3600 : 1850) / dist2;
        vx += dx * force * 0.14;
        vy += dy * force * 0.14;
      }

      // 限幅速度，保持流丝平滑丝滑
      const mag = Math.hypot(vx, vy) || 1e-4;
      const stepLen = Math.min(5.8, Math.log1p(mag) * 2.4) * this.flowSpeed * audioBoost;
      p.x += (vx / mag) * stepLen;
      p.y += (vy / mag) * stepLen;
      p.life--;

      const outOfBounds =
        p.x < -12 || p.x > this.width + 12 || p.y < -12 || p.y > this.height + 12;

      if (outOfBounds || p.life <= 0) {
        const fresh = this._spawnParticle();
        p.x = fresh.x;
        p.y = fresh.y;
        p.px = fresh.px;
        p.py = fresh.py;
        p.life = fresh.life;
        continue;
      }

      // 复数相位角着色 arg(f(z)) 或赛博青紫渐变
      let hue;
      if (this.phaseColoring) {
        const angle = Math.atan2(-vy, vx); // [-PI, PI]
        hue = ((angle / Math.PI) * 180 + 360 + spec.mid * 90) % 360;
      } else {
        hue = (176 + Math.min(125, mag * 38) + p.hueOffset + spec.bass * 70) % 360;
      }

      const light = Math.min(78, 52 + spec.bass * 26 + Math.min(14, mag * 4));
      const alpha = Math.min(0.92, 0.35 + (p.life / p.maxLife) * 0.55);

      ctx.strokeStyle = `hsla(${hue}, 96%, ${light}%, ${alpha})`;
      ctx.lineWidth = 1.15 + spec.bass * 1.4;
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }

    // 绘制鼠标引力奇点光标环
    if (this.pointer.active) {
      ctx.strokeStyle = this.pointer.down
        ? "rgba(241, 91, 181, 0.85)"
        : "rgba(0, 245, 212, 0.72)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(this.pointer.x, this.pointer.y, this.pointer.down ? 24 : 15, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 更新左上角 HUD 实时读数
    const zSign = this.pointer.cy >= 0 ? "+" : "-";
    const coordStr = this.pointer.active
      ? `z₀ = ${this.pointer.cx.toFixed(2)} ${zSign} ${Math.abs(this.pointer.cy).toFixed(2)}i`
      : "移动鼠标制造引力奇点 · 按住左键超新星斥力";
    const bassPct = Math.round(spec.bass * 100);
    this.readoutEl.textContent = `${coordStr}  |  Bass: ${bassPct}%`;

    this._renderSpectrumBar(spec.bins);
  }

  _renderSpectrumBar(bins) {
    const ctx = this.sCtx;
    const w = this.sWidth;
    const h = this.sHeight;
    ctx.clearRect(0, 0, w, h);

    const barCount = 40;
    const gap = 4;
    const barW = Math.max(4, (w - gap * (barCount - 1)) / barCount);

    for (let i = 0; i < barCount; i++) {
      let norm;
      if (bins) {
        norm = bins[i] / 255;
      } else {
        // 静音时展示柔和待机数学余弦波，提示频谱槽就绪
        norm = 0.14 + 0.1 * Math.sin(this.time * 2.4 + i * 0.32);
      }
      const barH = Math.max(4, norm * (h - 10));
      const x = i * (barW + gap);
      const y = h - barH - 4;

      const grad = ctx.createLinearGradient(0, y, 0, h);
      grad.addColorStop(0, bins ? "#f15bb5" : "rgba(0, 245, 212, 0.45)");
      grad.addColorStop(0.5, bins ? "#9b5de5" : "rgba(155, 93, 229, 0.35)");
      grad.addColorStop(1, bins ? "#00f5d4" : "rgba(0, 245, 212, 0.12)");
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, barW, barH);
    }
  }
}
