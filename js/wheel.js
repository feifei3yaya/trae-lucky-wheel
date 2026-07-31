/**
 * 转盘核心模块
 * 负责：Canvas 绘制、高DPI适配、旋转动画、概率抽奖
 * 风格：TRAE 黑底 + 荧光绿 #32F08C（经典优化版 - 弧形放射文字）
 */

const Wheel = {
  canvas: null,
  ctx: null,
  currentRotation: 0,
  isSpinning: false,
  onResult: null,
  onStart: null,
  images: {},
  imagesLoaded: false,

  init(canvasEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this._setupHiDPI();
    if (this._canvasSize) {
      this.draw();
    }
    this._preloadImages();
    this._bindResize();
    return this;
  },

  _bindResize() {
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        this._setupHiDPI();
        this.draw();
      }, 100);
    }, { passive: true });
  },

  _preloadImages() {
    const uniqueImages = new Set();
    PRIZES.forEach(p => {
      if (p.image) uniqueImages.add(p.image);
    });

    let loaded = 0;
    const total = uniqueImages.size;
    if (total === 0) {
      this.imagesLoaded = true;
      this.draw();
      return;
    }

    uniqueImages.forEach(src => {
      const img = new Image();
      img.onload = () => {
        this.images[src] = img;
        loaded++;
        if (loaded >= total) {
          this.imagesLoaded = true;
          this.draw();
        }
      };
      img.onerror = () => {
        loaded++;
        if (loaded >= total) {
          this.imagesLoaded = true;
          this.draw();
        }
      };
      img.src = src;
    });
  },

  _setupHiDPI() {
    const dpr = window.devicePixelRatio || 1;
    const readSize = () => {
      const rect = this.canvas.getBoundingClientRect();
      // 取宽高的最小值，强制使用正方形尺寸，确保圆形完美
      const displaySize = Math.floor(Math.min(rect.width, rect.height));
      if (displaySize < 10) return false;

      const canvasSize = displaySize;
      this.canvas.width = canvasSize * dpr;
      this.canvas.height = canvasSize * dpr;
      this.ctx.setTransform(1, 0, 0, 1, 0, 0);
      this.ctx.scale(dpr, dpr);
      this._canvasSize = canvasSize;
      return true;
    };

    if (!readSize()) {
      requestAnimationFrame(() => {
        readSize();
        this.draw();
      });
    }
  },

  draw() {
    if (!this._canvasSize) return;
    const ctx = this.ctx;
    const size = this._canvasSize;
    const centerX = size / 2;
    const centerY = size / 2;
    const wheelRadius = centerX - 1;
    const sectorAngle = (2 * Math.PI) / PRIZES.length;

    ctx.clearRect(0, 0, size, size);

    // ========== 第一层：转盘底色 ==========
    ctx.beginPath();
    ctx.arc(centerX, centerY, wheelRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#0D0D0D';
    ctx.fill();

    const innerGlow = ctx.createRadialGradient(
      centerX, centerY, wheelRadius * 0.3,
      centerX, centerY, wheelRadius
    );
    innerGlow.addColorStop(0, 'rgba(50,240,140,0.02)');
    innerGlow.addColorStop(1, 'rgba(50,240,140,0.04)');
    ctx.beginPath();
    ctx.arc(centerX, centerY, wheelRadius, 0, Math.PI * 2);
    ctx.fillStyle = innerGlow;
    ctx.fill();

    // ========== 第二层：绘制每个扇区 ==========
    for (let i = 0; i < PRIZES.length; i++) {
      const startAngle = i * sectorAngle - Math.PI / 2;
      const endAngle = startAngle + sectorAngle;
      const isWin = PRIZES[i].type === 'physical';

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, wheelRadius, startAngle, endAngle);
      ctx.closePath();

      if (isWin) {
        const grad = ctx.createRadialGradient(
          centerX, centerY, wheelRadius * 0.15,
          centerX, centerY, wheelRadius
        );
        grad.addColorStop(0, '#45FFA8');
        grad.addColorStop(0.55, '#32F08C');
        grad.addColorStop(1, '#1EC96A');
        ctx.fillStyle = grad;
      } else {
        const darkGrad = ctx.createRadialGradient(
          centerX, centerY, 0,
          centerX, centerY, wheelRadius
        );
        darkGrad.addColorStop(0, '#262626');
        darkGrad.addColorStop(1, '#141414');
        ctx.fillStyle = darkGrad;
      }
      ctx.fill();
    }

    // ========== 第三层：简洁分割线 ==========
    for (let i = 0; i < PRIZES.length; i++) {
      const angle = i * sectorAngle - Math.PI / 2;
      const x1 = centerX;
      const y1 = centerY;
      const x2 = centerX + Math.cos(angle) * wheelRadius;
      const y2 = centerY + Math.sin(angle) * wheelRadius;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // ========== 第四层：单圈简洁装饰环 ==========
    ctx.beginPath();
    ctx.arc(centerX, centerY, wheelRadius * 0.75, 0, Math.PI * 2);
    const ringGrad = ctx.createLinearGradient(0, 0, size, size);
    ringGrad.addColorStop(0, 'rgba(50,240,140,0.06)');
    ringGrad.addColorStop(0.5, 'rgba(50,240,140,0.14)');
    ringGrad.addColorStop(1, 'rgba(50,240,140,0.06)');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 1;
    ctx.stroke();

    // ========== 第五层：中心留白区域（为HTML按钮预留位置，不绘制按钮） ==========
    const btnRadius = Math.max(32, Math.min(52, wheelRadius * 0.28));

    // 中心挖空的深色圆形（作为按钮的背景底座，完美居中无偏移）
    ctx.beginPath();
    ctx.arc(centerX, centerY, btnRadius + 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(10,10,10,0.95)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, centerY, btnRadius + 2, 0, Math.PI * 2);
    const btnOuterGrad = ctx.createRadialGradient(
      centerX, centerY - 3, btnRadius * 0.3,
      centerX, centerY, btnRadius + 2
    );
    btnOuterGrad.addColorStop(0, '#1A1A1A');
    btnOuterGrad.addColorStop(1, '#0A0A0A');
    ctx.fillStyle = btnOuterGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(centerX, centerY, btnRadius + 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(50,240,140,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // ========== 第六层：扇区内容（经典整行布局：图标+文字沿扇区切线方向，随转盘自然旋转） ==========
    for (let i = 0; i < PRIZES.length; i++) {
      const startAngle = i * sectorAngle - Math.PI / 2;
      const midAngle = startAngle + sectorAngle / 2;
      const isWin = PRIZES[i].type === 'physical';
      const prize = PRIZES[i];
      const img = prize.image ? this.images[prize.image] : null;

      const badgeRadius = Math.max(18, Math.min(32, wheelRadius * 0.16));
      const winFontSize = Math.max(11, Math.min(15, wheelRadius * 0.08));
      const loseFontSize = Math.max(13, Math.min(18, wheelRadius * 0.092));
      const maxImgSize = badgeRadius * 1.6;
      const iconDist = wheelRadius * 0.7;
      const labelDist = isWin
        ? Math.max(wheelRadius * 0.46, btnRadius + winFontSize)
        : wheelRadius * 0.6;

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(midAngle + Math.PI / 2);

      if (isWin && img && this.imagesLoaded) {
        // ---- 中奖扇区：外圈白色圆形徽章 ----
        ctx.save();
        ctx.translate(0, -iconDist);

        ctx.beginPath();
        ctx.arc(1.5, 3, badgeRadius + 1.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, badgeRadius, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, badgeRadius - 1.5, 0, Math.PI * 2);
        ctx.clip();
        const imgRatio = img.width / img.height;
        let drawW, drawH;
        if (imgRatio >= 1) {
          drawW = maxImgSize;
          drawH = maxImgSize / imgRatio;
        } else {
          drawH = maxImgSize;
          drawW = maxImgSize * imgRatio;
        }
        ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(0, 0, badgeRadius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(0,0,0,0.1)';
        ctx.lineWidth = Math.max(1, badgeRadius * 0.05);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(-badgeRadius * 0.3, -badgeRadius * 0.3, badgeRadius * 0.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fill();

        ctx.restore();

        // ---- 中奖扇区：内圈白色文字 ----
        ctx.save();
        ctx.translate(0, -labelDist);
        ctx.font = `bold ${winFontSize}px "PingFang SC", "Sora", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(1.5, winFontSize * 0.22);
        ctx.strokeStyle = 'rgba(0,0,0,0.6)';
        ctx.strokeText(prize.name, 0, 0);
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = Math.max(2, winFontSize * 0.2);
        ctx.shadowOffsetY = 1;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(prize.name, 0, 0);
        ctx.restore();

      } else {
        // ---- 未中奖扇区：荧光绿文字居中 ----
        ctx.save();
        ctx.translate(0, -labelDist);
        ctx.font = `bold ${loseFontSize}px "PingFang SC", "Sora", "Microsoft YaHei", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, loseFontSize * 0.25);
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(prize.name, 0, 0);
        ctx.shadowColor = 'rgba(50,240,140,0.45)';
        ctx.shadowBlur = Math.max(4, loseFontSize * 0.4);
        ctx.fillStyle = '#32F08C';
        ctx.fillText(prize.name, 0, 0);
        ctx.restore();
      }

      ctx.restore();
    }

    // ========== 第七层：外圈荧光绿边框 ==========
    ctx.beginPath();
    ctx.arc(centerX, centerY, wheelRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#32F08C';
    ctx.lineWidth = 2;
    ctx.stroke();
  },

  selectPrize() {
    const rand = Math.random();
    let cumulative = 0;
    for (let i = 0; i < PRIZES.length; i++) {
      cumulative += PRIZES[i].probability;
      if (rand <= cumulative) return i;
    }
    return PRIZES.length - 1;
  },

  spin(prizeIndex) {
    if (this.isSpinning) return false;
    if (typeof prizeIndex !== 'number') {
      console.error('抽奖索引必须由服务端提供');
      return false;
    }
    this.isSpinning = true;
    if (typeof this.onStart === 'function') this.onStart();

    const idx = prizeIndex;
    const sectorAngle = 360 / PRIZES.length;
    const isWin = PRIZES[idx].type === 'physical';

    const extraRotations = WHEEL_CONFIG.minRotations +
      Math.floor(Math.random() * (WHEEL_CONFIG.maxRotations - WHEEL_CONFIG.minRotations + 1));

    const currentMod = ((this.currentRotation % 360) + 360) % 360;
    let finalTargetR;

    if (!isWin) {
      const boundaryR = (300 - idx * sectorAngle + 360) % 360;
      const missBy = 6 + Math.random() * 6;
      finalTargetR = (boundaryR + missBy) % 360;
    } else {
      const centerR = (330 - idx * sectorAngle + 360) % 360;
      const jitter = (Math.random() - 0.5) * (sectorAngle * 0.25);
      finalTargetR = (centerR + jitter + 360) % 360;
    }

    const baseRotation = extraRotations * 360;
    const deltaToTarget = (finalTargetR - currentMod + 360) % 360;
    const fullRotation = this.currentRotation + baseRotation + deltaToTarget;

    this._finalRotation = fullRotation;
    this._animateSpin(fullRotation, !isWin, idx, isWin);

    return true;
  },

  _animateSpin(finalRotation, isNearMiss, resultIdx, isWin) {
    const startTime = performance.now();
    const startRotation = this.currentRotation;
    const totalDelta = finalRotation - startRotation;
    const totalDuration = WHEEL_CONFIG.spinDuration;

    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      let progress = Math.min(elapsed / totalDuration, 1);

      let currentAngle;
      if (isNearMiss) {
        const eased = easeOutCubic(progress);
        currentAngle = startRotation + totalDelta * eased;
      } else {
        if (progress < 0.95) {
          const t = progress / 0.95;
          currentAngle = startRotation + totalDelta * easeOutCubic(t);
        } else {
          const t = (progress - 0.95) / 0.05;
          const bounce = Math.sin(t * Math.PI) * 0.002;
          currentAngle = startRotation + totalDelta * (1 - bounce);
        }
      }

      this.currentRotation = currentAngle;
      this.canvas.style.transform = `translate(-50%, -50%) rotate(${currentAngle}deg)`;

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        this.currentRotation = finalRotation;
        this.canvas.style.transform = `translate(-50%, -50%) rotate(${finalRotation}deg)`;
        this.isSpinning = false;
        if (typeof this.onResult === 'function') {
          this.onResult(PRIZES[resultIdx], resultIdx);
        }
      }
    };

    requestAnimationFrame(animate);
  },

  reset() {
    this.currentRotation = 0;
    this.isSpinning = false;
    this.canvas.style.transform = 'translate(-50%, -50%) rotate(0deg)';
  }
};
