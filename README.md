# Cyber Math AV Lab · 赛博数学视听实验室

> 把**复分析 / 傅里叶级数**的数学之美，与**实时 Web Audio 泛音合成 & Canvas 霓虹粒子**结合起来的纯原生交互式网页实验室。  
> 零构建工具（纯 HTML + CSS + ES Modules JS），既是可随时探索的视听玩具，也是一套学习 **现代网页结构 + Git 分支迭代 + GitHub Pages 自动上线** 的公开精品样板。

🌐 **在线体验（GitHub Pages）**：`https://happysu0301.github.io/cyber-math-av-lab/`

---

## ✨ 功能模块

### 01 · 傅里叶谐波画圆 & 泛音合成器（`v1.0` 已上线）
* **复数离散傅里叶变换（Complex DFT）**：内置五角星、心形曲线、利萨如曲线、赛博闪电与方波脉冲 5 组预设图形，将任意闭合轨迹实时分解为首尾相连旋转的复平面本轮（Epicycles）：
  $$z(t) = \sum_{k} c_k e^{i \omega_k t}$$
* **自由手绘分解**：按住鼠标在画布上随手画出任意图形，松手即刻计算离散傅里叶系数并动态重绘。
* **视听同步（Web Audio API）**：开启声音引擎后，自动取主谐波振幅 $|c_k|$ 驱动多路正弦泛音合成，配合柔和低通滤波与发光粒子尾迹，让你**“听见”几何图形的频谱**。
* **教学级实时调节**：拖动滑块动态增减谐波圆环数量 $N$、调节旋转速度、观察底部实时频谱幅值条与复平面坐标 $z(t)$。

### 02 · 复变映射与频谱引力粒子场（`v1.1` 分支迭代预告）
* 将通过标准 Git 分支工作流（`feature/spectral-complex-field`）独立开发测试后合并上线。

---

## 🗂️ 项目结构（纯原生零构建，一眼看懂网页构成）

```text
cyber-math-av-lab/
├── index.html               # 网页骨架：导航栏、画布舞台与交互控制面板
├── styles/
│   └── main.css             # 视觉皮肤：赛博暗黑毛玻璃样式与响应式布局
├── scripts/
│   ├── main.js              # 主控入口：实验模块切换与界面状态协调
│   ├── fourier-lab.js       # 实验一核心：复数 DFT 算法、Canvas 渲染与粒子特效
│   └── audio-engine.js      # 声音引擎：Web Audio API 多谐波加法合成器
├── .gitignore               # 工程防坑黑名单（隔离 .env / 日志 / 大文件）
└── README.md                # 项目说明书
```

---

## 🚀 本地运行方式

由于使用了原生 ES Modules (`type="module"`)，本地预览建议使用任意轻量静态服务器（如 Python 内置服务器）：

```powershell
# 在项目根目录运行
python -m http.server 8000
```

随后在浏览器打开 `http://localhost:8000` 即可体验。

---

## 🛠️ 版本演进记录

* **`v1.0.0` (`main`)**：搭建赛博实验室框架，上线实验一「傅里叶谐波画圆 + 实时泛音合成器」并部署至 GitHub Pages。
