/**
 * 音效模块
 * 使用 Web Audio API 合成音效，无需外部音频资源
 * 包含：点击、转动、中奖、未中奖音效
 */

const Audio = {
  ctx: null,
  enabled: true,

  /**
   * 初始化 AudioContext（需在用户交互后调用，避免浏览器自动播放限制）
   */
  _ensureCtx() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch (e) {
        this.enabled = false;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  },

  /**
   * 播放一个简单的合成音
   * @param {number} freq 频率
   * @param {number} duration 持续时间（秒）
   * @param {string} type 波形类型：sine/square/sawtooth/triangle
   * @param {number} gain 音量 0-1
   */
  _tone(freq, duration, type = 'sine', gain = 0.15) {
    if (!this.enabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  },

  /** 点击按钮音效 */
  click() {
    this._tone(660, 0.08, 'square', 0.08);
  },

  /** 转盘转动音效（连续短音） */
  spin() {
    if (!this.enabled) return;
    const ctx = this._ensureCtx();
    if (!ctx) return;
    // 模拟"哒哒哒"的转动声
    for (let i = 0; i < 20; i++) {
      setTimeout(() => this._tone(800 + Math.random() * 200, 0.05, 'square', 0.04), i * 200);
    }
  },

  /** 中奖音效（上升音阶） */
  win() {
    if (!this.enabled) return;
    const notes = [523, 659, 784, 1047]; // C E G C
    notes.forEach((f, i) => {
      setTimeout(() => this._tone(f, 0.18, 'sine', 0.18), i * 120);
    });
  },

  /** 未中奖音效（下降音） */
  lose() {
    if (!this.enabled) return;
    this._tone(300, 0.2, 'sawtooth', 0.12);
    setTimeout(() => this._tone(200, 0.3, 'sawtooth', 0.1), 150);
  },

  /** 切换静音状态 */
  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }
};

window.Audio = Audio;
