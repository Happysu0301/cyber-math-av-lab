/**
 * 实验一：复数傅里叶谐波画圆 (Complex DFT Epicycles) + 赛博粒子尾迹
 */

/**
 * 计算二维复数序列 z[n] = x[n] + i*y[n] 的离散傅里叶变换 (DFT)
 * 返回按幅值 |c_k| 降序排列的本轮参数数组
 */
function computeComplexDFT(points) {
  const N = points.length;
  const result = [];
  const half = Math.floor(N / 2);

  for (let k = -half; k < N - half; k++) {
    let re = 0;
    let im = 0;
    for (let n = 0; n < N; n++) {
      const phi = (2 * Math.PI * k * n) / N;
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);
      // (x + i y) * (cos phi - i sin phi)
      re += points[n].x * cosPhi + points[n].y * sinPhi;
      im += points[n].y * cosPhi - points[n].x * sinPhi;
    }
    re /= N;
    im /= N;
    const amp = Math.hypot(re, im);
    const phase = Math.atan2(im, re);
    result.push({ re, im, freq: k, amp, phase });
  }

  return result.sort((a, b) => b.amp - a.amp);
}

/**
 * 线性重采样多边形顶点，使任意手绘或折线轮廓均匀采样
 */
function samplePolyline(vertices, totalSamples = 160) {
  const closed = [...vertices, vertices[0]];
  const segLengths = [];
  let perimeter = 0;
  for (let i = 0; i < closed.length - 1; i++) {
    const d = Math.hypot(closed[i + 1].x - closed[i].x, closed[i + 1].y - closed[i].y);
    segLengths.push(d);
    perimeter += d;
  }

  const samples = [];
  for (let s = 0; s < totalSamples; s++) {
    let target = (s / totalSamples) * perimeter;
    let segIdx = 0;
    while (segIdx < segLengths.length - 1 && target > segLengths[segIdx]) {
      target -= segLengths[segIdx];
      segIdx++;
    }
    const len = segLengths[segIdx] || 1;
    const t = target / len;
    const p0 = closed[segIdx];
    const p1 = closed[segIdx + 1];
    samples.push({
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t,
    });
  }
  return samples;
}

/**
 * 生成内置教学与创意预设曲线（坐标范围约 [-165, 165]）
 */
function createPresetPoints(name) {
  const N = 160;
  if (name === "heart") {
    const pts = [];
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      pts.push({ x: x * 9.5, y: y * 9.5 });
    }
    return pts;
  }

  if (name === "lissajous") {
    const pts = [];
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2;
      pts.push({
        x: 168 * Math.sin(3 * t + Math.PI / 4),
        y: 138 * Math.sin(2 * t),
      });
    }
    return pts;
  }

  if (name === "bolt") {
    const verts = [
      { x: 24, y: -170 },
      { x: -78, y: 12 },
      { x: -6, y: 12 },
      { x: -34, y: 170 },
      { x: 84, y: -18 },
      { x: 10, y: -18 },
    ];
    return samplePolyline(verts, N);
  }

  if (name === "square") {
    const verts = [
      { x: -145, y: -145 },
      { x: 145, y: -145 },
      { x: 145, y: 145 },
      { x: -145, y: 145 },
    ];
    return samplePolyline(verts, N);
  }

  // 默认：五角星
  const verts = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 168 : 68;
    verts.push({ x: r * Math.cos(angle), y: r * Math.sin(angle) });
  }
  return samplePolyline(verts, N);
}

export class FourierLab {
  constructor({ canvas, spectrumCanvas, readoutEl, summaryEl, drawStatusEl, audioEngine }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.spectrumCanvas = spectrumCanvas;
    this.sCtx = spectrumCanvas.getContext("2d");
    this.readoutEl = readoutEl;
    this.summaryEl = summaryEl;
    this.drawStatusEl = drawStatusEl;
    this.audioEngine = audioEngine;

    this.fourierTerms = [];
    this.trail = [];
    this.sparks = [];
    this.time = 0;
    this.isPlaying = true;
    this.isDrawing = false;
    this.rawDrawPoints = [];

    this.harmonicCount = 24;
    this.speed = 1.0;
    this.sparkIntensity = 0.65;
    this.showCircles = true;
    this.showGrid = true;

    this.lastTip = null;
    this.rafId = null;

    this._bindCanvasInput();
    this.resize();
    this.loadPreset("star");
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

    this._drawSpectrum();
  }

  loadPreset(name) {
    const points = createPresetPoints(name);
    this._applyPoints(points, `✦ 已加载预设：${name.toUpperCase()}（也可直接在画布手绘）`);
  }

  _applyPoints(points, statusText) {
    this.fourierTerms = computeComplexDFT(points);
    this.trail = [];
    this.sparks = [];
    this.time = 0;
    this.lastTip = null;
    this.drawStatusEl.textContent = statusText;
    this._syncAudioAndSummary();
    this._drawSpectrum();
  }

  setHarmonicCount(n) {
    this.harmonicCount = Math.max(1, Math.min(n, this.fourierTerms.length || 80));
    this.trail = [];
    this.time = 0;
    this._syncAudioAndSummary();
    this._drawSpectrum();
  }

  setSpeed(v) {
    this.speed = v;
  }

  setSparkIntensity(percent) {
    this.sparkIntensity = percent / 100;
  }

  setShowCircles(flag) {
    this.showCircles = flag;
  }

  setShowGrid(flag) {
    this.showGrid = flag;
  }

  togglePlay() {
    this.isPlaying = !this.isPlaying;
    return this.isPlaying;
  }

  resetTrail() {
    this.trail = [];
    this.sparks = [];
    this.time = 0;
  }

  _syncAudioAndSummary() {
    const activeCount = Math.min(this.harmonicCount, this.fourierTerms.length);
    this.summaryEl.textContent = `活跃圆环：${activeCount} / ${this.fourierTerms.length}`;
    this.audioEngine.updateFromHarmonics(this.fourierTerms.slice(0, activeCount));
  }

  _bindCanvasInput() {
    const toLocal = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left - this.width / 2,
        y: e.clientY - rect.top - this.height / 2,
      };
    };

    this.canvas.addEventListener("pointerdown", (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      this.isDrawing = true;
      this.rawDrawPoints = [toLocal(e)];
      this.trail = [];
      this.sparks = [];
      this.drawStatusEl.textContent = "✏️ 正在采集你的自由手绘轨迹…松开即刻分解傅里叶级数";
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.isDrawing) return;
      const pt = toLocal(e);
      const prev = this.rawDrawPoints[this.rawDrawPoints.length - 1];
      if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 4) {
        this.rawDrawPoints.push(pt);
      }
    });

    const finishDraw = () => {
      if (!this.isDrawing) return;
      this.isDrawing = false;
      if (this.rawDrawPoints.length >= 8) {
        const resampled = samplePolyline(this.rawDrawPoints, 160);
        this._applyPoints(resampled, "✨ 已将你的手绘图案分解为复数傅里叶本轮！");
      } else {
        this.drawStatusEl.textContent = "💡 绘制点数太少啦，请长按拖动画出一条完整图形";
      }
    };

    this.canvas.addEventListener("pointerup", finishDraw);
    this.canvas.addEventListener("pointercancel", finishDraw);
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
  }

  _drawGrid(cx, cy) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = "rgba(120, 155, 255, 0.08)";
    ctx.lineWidth = 1;

    // 极坐标同心圆
    for (let r = 60; r <= 240; r += 60) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 复平面实轴 & 虚轴
    ctx.strokeStyle = "rgba(0, 245, 212, 0.16)";
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(this.width, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, this.height);
    ctx.stroke();

    ctx.fillStyle = "rgba(142, 161, 200, 0.5)";
    ctx.font = "11px Consolas, monospace";
    ctx.fillText("Re(z)", this.width - 42, cy - 8);
    ctx.fillText("Im(z)", cx + 8, 20);
    ctx.restore();
  }

  _spawnSparks(x, y, speedPx) {
    if (this.sparkIntensity <= 0) return;
    const count = Math.floor(this.sparkIntensity * (1 + Math.min(3, speedPx / 4)));
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = 0.4 + Math.random() * 1.8;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v,
        life: 1.0,
        hue: (170 + this.time * 45 + Math.random() * 50) % 360,
        size: 1.2 + Math.random() * 2.2,
      });
    }
    if (this.sparks.length > 220) {
      this.sparks.splice(0, this.sparks.length - 220);
    }
  }

  _render() {
    const ctx = this.ctx;
    const cx = this.width / 2;
    const cy = this.height / 2;

    ctx.clearRect(0, 0, this.width, this.height);
    if (this.showGrid) this._drawGrid(cx, cy);

    // 手绘采集过程预览
    if (this.isDrawing) {
      ctx.save();
      ctx.strokeStyle = "#00f5d4";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#00f5d4";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      this.rawDrawPoints.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(cx + p.x, cy + p.y);
        else ctx.lineTo(cx + p.x, cy + p.y);
      });
      ctx.stroke();
      ctx.restore();
      return;
    }

    // 计算并绘制复数本轮向量链
    let x = cx;
    let y = cy;
    const activeCount = Math.min(this.harmonicCount, this.fourierTerms.length);

    for (let i = 0; i < activeCount; i++) {
      const { freq, amp, phase } = this.fourierTerms[i];
      const prevX = x;
      const prevY = y;
      const angle = freq * this.time + phase;
      x += amp * Math.cos(angle);
      y += amp * Math.sin(angle);

      if (this.showCircles && amp > 1.2) {
        ctx.strokeStyle = i === 0 ? "rgba(0, 245, 212, 0.28)" : "rgba(148, 178, 255, 0.16)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(prevX, prevY, amp, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = i < 3 ? "rgba(0, 245, 212, 0.72)" : "rgba(180, 198, 255, 0.45)";
        ctx.lineWidth = i < 3 ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
    }

    // 更新坐标 HUD
    const relX = ((x - cx) / 100).toFixed(2);
    const relY = (-(y - cy) / 100).toFixed(2);
    const sign = Number(relY) >= 0 ? "+" : "-";
    this.readoutEl.textContent = `z(t) = ${relX} ${sign} ${Math.abs(Number(relY)).toFixed(2)}i`;

    // 记录霓虹轨迹与生成粒子
    if (this.isPlaying) {
      this.trail.unshift({ x, y });
      const maxLen = Math.max(220, this.fourierTerms.length + 40);
      if (this.trail.length > maxLen) this.trail.pop();

      const tipSpeed = this.lastTip ? Math.hypot(x - this.lastTip.x, y - this.lastTip.y) : 0;
      this.lastTip = { x, y };
      this._spawnSparks(x, y, tipSpeed);
      this.audioEngine.modulateFilter(tipSpeed / 14);

      const dt = ((Math.PI * 2) / (this.fourierTerms.length || 160)) * this.speed;
      this.time += dt;
      if (this.time >= Math.PI * 2) {
        this.time -= Math.PI * 2;
      }
    }

    // 绘制霓虹渐变主轨迹
    if (this.trail.length > 1) {
      ctx.save();
      ctx.lineCap = "round";
      for (let i = 0; i < this.trail.length - 1; i++) {
        const ratio = 1 - i / this.trail.length;
        ctx.strokeStyle = `hsla(${170 + (1 - ratio) * 145}, 95%, 64%, ${ratio * 0.95})`;
        ctx.lineWidth = 1.2 + ratio * 2.4;
        ctx.beginPath();
        ctx.moveTo(this.trail[i].x, this.trail[i].y);
        ctx.lineTo(this.trail[i + 1].x, this.trail[i + 1].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 绘制赛博粒子火花
    ctx.save();
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.025;
      if (p.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      ctx.fillStyle = `hsla(${p.hue}, 100%, 70%, ${p.life})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 绘制发光笔尖核心光球
    ctx.save();
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "#00f5d4";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(x, y, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * 绘制底部前 24 阶谐波幅值频谱条
   */
  _drawSpectrum() {
    const ctx = this.sCtx;
    const w = this.sWidth;
    const h = this.sHeight;
    ctx.clearRect(0, 0, w, h);

    const bars = this.fourierTerms.slice(0, 24);
    if (bars.length === 0) return;

    const maxAmp = Math.max(...bars.map((b) => b.amp), 1);
    const gap = 5;
    const barW = Math.max(6, (w - gap * (bars.length - 1)) / bars.length);

    bars.forEach((term, idx) => {
      const isActive = idx < this.harmonicCount;
      const barH = Math.max(4, (term.amp / maxAmp) * (h - 20));
      const bx = idx * (barW + gap);
      const by = h - barH - 14;

      const grad = ctx.createLinearGradient(0, by, 0, h - 14);
      if (isActive) {
        grad.addColorStop(0, "#00f5d4");
        grad.addColorStop(1, "#9b5de5");
      } else {
        grad.addColorStop(0, "rgba(142, 161, 200, 0.28)");
        grad.addColorStop(1, "rgba(142, 161, 200, 0.08)");
      }

      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, barW, barH);

      ctx.fillStyle = isActive ? "#a7c0ee" : "rgba(142, 161, 200, 0.35)";
      ctx.font = "10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(String(term.freq), bx + barW / 2, h - 2);
    });
  }
}
