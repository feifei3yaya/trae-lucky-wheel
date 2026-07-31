/**
 * UI 交互模块（拼多多心理学增强版）
 * 核心心理学机制：
 * 1. 幸运值进度条 - 给用户"进度感"和"越抽越接近"的错觉
 * 2. 滚动中奖弹幕 - 社会认同，制造"很多人中奖"的氛围
 * 3. 随机鼓励文案 - 变间隔奖励，每次都有新鲜感
 * 4. 里程碑提示 - 给用户阶段性成就感
 * 5. "再抽一次"按钮强引导 - 降低继续抽奖的门槛
 * 6. near-miss效果 - 差一点就中奖的遗憾感，激励继续
 */

const UI = {
  els: {},
  _lastEncourageIdx: -1,
  _marqueeTimer: null,
  _milestoneShown: new Set(),

  init() {
    this.els = {
      spinBtn: document.getElementById('spin-btn'),
      spinCount: document.getElementById('spin-count'),
      spinCounterText: document.getElementById('spin-counter-text'),
      encourageText: document.getElementById('encourage-text'),
      luckyBar: document.getElementById('lucky-bar'),
      luckyValueText: document.getElementById('lucky-value-text'),
      luckyGlow: document.getElementById('lucky-glow'),
      luckyHint: document.getElementById('lucky-hint'),
      prizePool: document.getElementById('prize-pool'),
      resultModal: document.getElementById('result-modal'),
      resultIcon: document.getElementById('result-icon'),
      resultIconGlow: document.getElementById('result-icon-glow'),
      resultBadge: document.getElementById('result-badge'),
      resultBadgeDot: document.getElementById('result-badge-dot'),
      resultBadgeText: document.getElementById('result-badge-text'),
      luckyBonusIcon: document.getElementById('lucky-bonus-icon'),
      resultTitle: document.getElementById('result-title'),
      resultPrizeText: document.getElementById('result-prize-text'),
      resultDesc: document.getElementById('result-desc'),
      winForm: document.getElementById('win-form'),
      winName: document.getElementById('win-name'),
      winPhone: document.getElementById('win-phone'),
      winAddress: document.getElementById('win-address'),
      luckyBonus: document.getElementById('lucky-bonus'),
      luckyBonusText: document.getElementById('lucky-bonus-text'),
      remainingSpins: document.getElementById('remaining-spins'),
      spinAgainBtn: document.getElementById('spin-again-btn'),
      closeModal: document.getElementById('close-modal'),
      closeModalX: document.getElementById('close-modal-x'),
      recordsBtn: document.getElementById('records-btn'),
      recordsModal: document.getElementById('records-modal'),
      closeRecords: document.getElementById('close-records'),
      closeRecordsX: document.getElementById('close-records-x'),
      clearRecords: document.getElementById('clear-records'),
      recordsContent: document.getElementById('records-content'),
      confettiContainer: document.getElementById('confetti-container'),
      toast: document.getElementById('toast'),
      rulesToggle: document.getElementById('rules-toggle'),
      rulesPanel: document.getElementById('rules-panel'),
      rulesIcon: document.getElementById('rules-icon'),
      rulesToggleLabel: document.querySelector('#rules-toggle span:last-child'),
      pagesContainer: document.getElementById('pages-container'),
      pageDots: document.querySelectorAll('.page-dot'),
      scrollHint: document.getElementById('scroll-down-hint'),
      winnerMarquee: document.getElementById('winner-marquee'),
    };

    Storage.initDaily();
    this._renderPrizePool();
    this._renderRecords();
    this._updateSpinCount();
    this._updateLuckyBar();
    this._updateCounterText();
    this._bindEvents();
    this._initReveal();
    this._initPagination();
    this._startWinnerMarquee();
    this._syncSpinCountFromServer();
  },

  // 从服务端同步剩余抽奖次数（服务端为唯一可信来源）
  _syncSpinCountFromServer() {
    const API_BASE = window.API_BASE || '';
    fetch(`${API_BASE}/api/spin`, { method: 'GET' })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          Storage.setSpinCount(data.data.remaining);
          this._updateSpinCount();
          this._updateCounterText();
        }
      })
      .catch(err => console.error('同步抽奖次数失败:', err));
  },

  _renderPrizePool() {
    if (!this.els.prizePool) return;
    const html = PRIZE_POOL.map((p, i) => `
      <div class="prize-row" data-reveal style="transition-delay: ${i * 100}ms">
        <div class="prize-thumb">
          ${p.image ? `<img src="${p.image}" alt="${p.name}">` : `<span class="text-sm font-bold text-primary">PRIZE</span>`}
        </div>
        <div class="min-w-0 flex-1">
          <h3 class="font-display text-sm font-bold truncate text-white">${p.name}</h3>
          <p class="text-xs text-[#9CA3AF] mt-0.5 truncate">${p.desc}</p>
        </div>
        <span class="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary font-medium border border-primary/15">仅剩 ${p.stock} 件</span>
      </div>
    `).join('');
    this.els.prizePool.innerHTML = html;
  },

  _renderRecords() {
    if (!this.els.recordsContent) return;
    const records = Storage.getRecords();
    if (records.length === 0) {
      this.els.recordsContent.innerHTML = '<div class="text-center text-sm text-[#6B7280] py-8">暂无中奖记录<br><span class="text-xs">继续抽奖，好运即将降临！</span></div>';
      return;
    }
    const html = records.slice().reverse().map(r => {
      const iconHtml = r.type === 'none'
        ? `<div class="w-10 h-10 rounded-lg bg-[#1A1A1A] flex items-center justify-center flex-shrink-0"><span class="text-sm text-[#4A4A4A]">—</span></div>`
        : r.image
          ? `<div class="w-10 h-10 rounded-lg bg-white flex items-center justify-center flex-shrink-0 p-1 overflow-hidden"><img src="${r.image}" alt="${r.prize}" class="w-full h-full object-contain"></div>`
          : `<div class="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0"><span class="text-sm font-bold text-primary">WIN</span></div>`;
      const label = r.type === 'none' ? '差一点' : '已中奖';
      return `
      <div class="flex items-center gap-3 py-3 border-b border-[#1F1F1F] last:border-0">
        ${iconHtml}
        <div class="min-w-0 flex-1">
          <p class="text-sm font-medium truncate text-white">${r.prize}</p>
          <p class="text-xs text-[#6B7280] mt-0.5">${r.time}</p>
        </div>
        <span class="text-xs px-2 py-1 rounded ${r.type === 'none' ? 'bg-[#1A1A1A] text-[#6B7280]' : 'bg-primary/10 text-primary'}">${label}</span>
      </div>`;
    }).join('');
    this.els.recordsContent.innerHTML = html;
  },

  _updateSpinCount() {
    if (this.els.spinCount) this.els.spinCount.textContent = Storage.getSpinCount();
  },

  _updateCounterText() {
    if (!this.els.spinCounterText) return;
    const total = Storage.getTotalSpins();
    const remaining = Storage.getSpinCount();
    if (total === 0) {
      this.els.spinCounterText.textContent = '大奖等你来拿，手气最佳时刻！';
    } else if (total < 10) {
      this.els.spinCounterText.textContent = `已抽 ${total} 次，手感正热！`;
    } else if (total < 30) {
      this.els.spinCounterText.textContent = `已抽 ${total} 次，进入状态了！`;
    } else if (total < 50) {
      this.els.spinCounterText.textContent = `已抽 ${total} 次，大奖就在前方！`;
    } else if (total < 80) {
      this.els.spinCounterText.textContent = `已抽 ${total} 次，传说中的必中区间！`;
    } else {
      this.els.spinCounterText.textContent = `最后 ${remaining} 次机会，必中！`;
    }
  },

  _updateLuckyBar() {
    if (!this.els.luckyBar || !this.els.luckyValueText) return;
    const val = Storage.getLuckyValue();
    this.els.luckyBar.style.width = val + '%';
    this.els.luckyValueText.textContent = val + '%';

    // 幸运值满的时候给闪光效果
    if (val >= 95) {
      this.els.luckyGlow.style.opacity = '1';
      this.els.luckyHint.textContent = '幸运值爆满！现在抽奖必中！';
      this.els.luckyHint.classList.add('text-primary');
    } else if (val >= 80) {
      this.els.luckyGlow.style.opacity = '0.7';
      this.els.luckyHint.textContent = '幸运值极高，中奖概率大幅提升！';
      this.els.luckyHint.classList.add('text-primary');
    } else if (val >= 50) {
      this.els.luckyGlow.style.opacity = '0.3';
      this.els.luckyHint.textContent = '幸运值过半，好运正在酝酿中...';
      this.els.luckyHint.classList.remove('text-primary');
    } else {
      this.els.luckyGlow.style.opacity = '0';
      this.els.luckyHint.textContent = '每次抽奖幸运值+1~3，满值必中大奖！';
      this.els.luckyHint.classList.remove('text-primary');
    }
  },

  // 滚动中奖弹幕
  _startWinnerMarquee() {
    if (!this.els.winnerMarquee) return;

    const showNextWinner = () => {
      const winner = ENCOURAGE_MESSAGES.fakeWinners[Math.floor(Math.random() * ENCOURAGE_MESSAGES.fakeWinners.length)];
      const html = `
        <div class="winner-item flex items-center justify-center gap-2 text-xs text-[#9CA3AF]" style="animation: slideInUp 0.4s ease-out">
          <span class="inline-flex w-5 h-5 rounded-full bg-primary/15 items-center justify-center text-[10px] font-bold text-primary">WIN</span>
          <span>${winner.time} <span class="text-primary font-medium">${winner.name}</span> 抽中了 <span class="text-white">${winner.prize}</span></span>
        </div>
      `;
      this.els.winnerMarquee.innerHTML = html;

      // 随机间隔3-8秒显示下一条
      this._marqueeTimer = setTimeout(showNextWinner, 3000 + Math.random() * 5000);
    };

    showNextWinner();
  },

  _getRandomEncourage() {
    const msgs = ENCOURAGE_MESSAGES.lose;
    let idx;
    do {
      idx = Math.floor(Math.random() * msgs.length);
    } while (idx === this._lastEncourageIdx && msgs.length > 1);
    this._lastEncourageIdx = idx;
    return msgs[idx];
  },

  _getRandomLoseTitle() {
    const titles = ENCOURAGE_MESSAGES.loseTitles;
    let idx;
    do {
      idx = Math.floor(Math.random() * titles.length);
    } while (idx === this._lastLoseTitleIdx && titles.length > 1);
    this._lastLoseTitleIdx = idx;
    return titles[idx];
  },

  _checkMilestone(total) {
    const milestones = ENCOURAGE_MESSAGES.milestones;
    for (const [count, msg] of Object.entries(milestones)) {
      const c = parseInt(count);
      if (total === c && !this._milestoneShown.has(c)) {
        this._milestoneShown.add(c);
        setTimeout(() => this._showToast(msg, 3000), 800);
        break;
      }
    }
  },

  _bindEvents() {
    this.els.spinBtn.addEventListener('click', () => this._handleSpin());

    // 弹窗关闭
    const closeResult = () => this._closeModal(this.els.resultModal);
    this.els.closeModal.addEventListener('click', closeResult);
    this.els.closeModalX.addEventListener('click', closeResult);
    this.els.resultModal.addEventListener('click', e => { if (e.target === this.els.resultModal) closeResult(); });

    // "再抽一次"/确认收下 按钮
    if (this.els.spinAgainBtn) {
      this.els.spinAgainBtn.addEventListener('click', () => this._handleSpinAgain());
    }

    // 中奖记录
    if (this.els.recordsBtn) {
      this.els.recordsBtn.addEventListener('click', () => {
        this._renderRecords();
        this._openModal(this.els.recordsModal);
      });
    }
    const closeRec = () => this._closeModal(this.els.recordsModal);
    this.els.closeRecords.addEventListener('click', closeRec);
    this.els.closeRecordsX.addEventListener('click', closeRec);
    this.els.recordsModal.addEventListener('click', e => { if (e.target === this.els.recordsModal) closeRec(); });
    this.els.clearRecords.addEventListener('click', () => {
      Storage.clearRecords();
      this._renderRecords();
      this._showToast('记录已清空');
    });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        [this.els.resultModal, this.els.recordsModal].forEach(m => {
          if (m && !m.classList.contains('hidden')) this._closeModal(m);
        });
      }
      // 空格键快速再抽一次
      if (e.key === ' ' && !this.els.resultModal.classList.contains('hidden')) {
        e.preventDefault();
        this.els.spinAgainBtn.click();
      }
    });

    // 规则折叠
    if (this.els.rulesToggle && this.els.rulesPanel && this.els.rulesIcon) {
      this.els.rulesToggle.addEventListener('click', () => {
        const isHidden = this.els.rulesPanel.classList.contains('hidden');
        this.els.rulesPanel.classList.toggle('hidden', !isHidden);
        this.els.rulesIcon.classList.toggle('rotate-180', isHidden);
        if (this.els.rulesToggleLabel) {
          this.els.rulesToggleLabel.childNodes[0].textContent = isHidden ? '收起 ' : '展开 ';
        }
      });
    }

    // 分页
    this.els.pageDots.forEach(dot => {
      dot.addEventListener('click', () => {
        const page = parseInt(dot.dataset.page, 10);
        this._goToPage(page);
      });
    });
    if (this.els.scrollHint) {
      this.els.scrollHint.addEventListener('click', () => this._goToPage(1));
    }
  },

  _goToPage(pageIndex) {
    const sections = this.els.pagesContainer.querySelectorAll('section[data-page]');
    const target = sections[pageIndex];
    if (target && this.els.pagesContainer) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  },

  _setActivePage(pageIndex) {
    this.els.pageDots.forEach((dot, i) => {
      dot.classList.toggle('active', i === pageIndex);
    });
  },

  _initPagination() {
    if (!this.els.pagesContainer) return;
    const sections = this.els.pagesContainer.querySelectorAll('section[data-page]');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
          const page = parseInt(entry.target.dataset.page, 10);
          this._setActivePage(page);
          if (page === 1) {
            entry.target.querySelectorAll('[data-animate]').forEach(el => {
              setTimeout(() => el.classList.add('is-visible'), 80);
            });
            entry.target.querySelectorAll('.prize-row').forEach((el, i) => {
              setTimeout(() => el.classList.add('is-visible'), 150 + i * 80);
            });
          }
        }
      });
    }, { root: this.els.pagesContainer, threshold: [0.5] });
    sections.forEach(s => observer.observe(s));
  },

  _initReveal() {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nav = document.querySelector('[data-animate="nav"]');
    const hero = document.querySelector('[data-page="0"] [data-animate="hero"]');
    const wheel = document.querySelector('[data-page="0"] [data-animate="wheel"]');
    if (prefersReduced) {
      [nav, hero, wheel].forEach(el => el && el.classList.add('is-visible'));
      return;
    }
    if (nav) setTimeout(() => nav.classList.add('is-visible'), 50);
    if (hero) setTimeout(() => hero.classList.add('is-visible'), 150);
    if (wheel) setTimeout(() => wheel.classList.add('is-visible'), 350);
  },

  async _handleSpin() {
    if (Wheel.isSpinning) return;

    // 前端先做一次次数兜底，提升体验；真实次数以服务端为准
    if (Storage.getSpinCount() <= 0) {
      this._showToast('抽奖次数已用完');
      return;
    }

    const API_BASE = window.API_BASE || '';
    Audio.click();

    try {
      const res = await fetch(`${API_BASE}/api/spin`, { method: 'POST' });
      const data = await res.json();

      if (!data.success) {
        this._showToast(data.message || '抽奖失败，请重试');
        return;
      }

      // 使用服务端返回的剩余次数作为唯一可信来源
      Storage.setSpinCount(data.data.remaining);
      // 本地心理学统计：总次数 +1，幸运值 +1~3
      Storage.consumeSpin();

      this._updateSpinCount();
      this._updateCounterText();
      Wheel.spin(data.data.index);
    } catch (err) {
      console.error('抽奖请求失败:', err);
      this._showToast('网络异常，请稍后重试');
    }
  },

  showResult(prize, index) {
    const isWin = prize.type === 'physical';
    const totalSpins = Storage.getTotalSpins();

    if (isWin) {
      Audio.win();
    } else {
      Audio.lose();
    }

    // 图标与光晕
    if (isWin) {
      this.els.resultIconGlow.className = 'absolute inset-0 rounded-full bg-[#32F08C]/30 blur-2xl animate-pulse';
      if (prize.image) {
        this.els.resultIcon.innerHTML = `
          <div class="relative w-full h-full rounded-2xl bg-white flex items-center justify-center p-2 overflow-hidden shadow-[0_0_50px_rgba(50,240,140,0.5)]">
            <img src="${prize.image}" alt="${prize.name}" class="w-full h-full object-contain relative z-10">
            <!-- 中奖庆祝表情（右下角小徽章）- 更亮更大 -->
            <div class="absolute -bottom-2 -right-2 w-14 h-14 z-20">
              <svg viewBox="0 0 48 48" fill="none" class="w-full h-full" style="filter: drop-shadow(0 0 12px rgba(50,240,140,0.9));">
                <defs>
                  <filter id="winGlowNew" x="-80%" y="-80%" width="260%" height="260%">
                    <feGaussianBlur stdDeviation="2" result="blur"/>
                    <feMerge>
                      <feMergeNode in="blur"/>
                      <feMergeNode in="blur"/>
                      <feMergeNode in="SourceGraphic"/>
                    </feMerge>
                  </filter>
                  <radialGradient id="winBadgeGrad" cx="35%" cy="30%">
                    <stop offset="0%" stop-color="#121815"/>
                    <stop offset="100%" stop-color="#030504"/>
                  </radialGradient>
                </defs>
                <!-- 多层星星闪光 -->
                <g filter="url(#winGlowNew)">
                  <path d="M4 6 L6 0 L8 6 L14 3 L8 10 L14 17 L8 14 L6 21 L4 14 L-2 17 L4 10 L-2 3 Z" fill="#32F08C"/>
                  <path d="M44 2 L46.5 -3 L49 2 L55 0 L49 8 L55 16 L49 12 L46.5 19 L44 12 L38 16 L44 8 L38 0 Z" fill="#32F08C" opacity="0.95"/>
                  <circle cx="2" cy="24" r="2" fill="#8FFFC4" opacity="0.9"/>
                  <circle cx="46" cy="26" r="1.5" fill="#8FFFC4" opacity="0.7"/>
                </g>
                <!-- 笑脸圆（黑绿渐变底 + 亮绿粗边） -->
                <circle cx="24" cy="28" r="16" fill="#070A09"/>
                <circle cx="24" cy="28" r="16" fill="url(#winBadgeGrad)"/>
                <circle cx="24" cy="28" r="15.5" fill="none" stroke="#32F08C" stroke-width="3" filter="url(#winGlowNew)"/>
                <!-- 脸颊红晕 -->
                <ellipse cx="14" cy="32" rx="3" ry="2" fill="#32F08C" opacity="0.3"/>
                <ellipse cx="34" cy="32" rx="3" ry="2" fill="#32F08C" opacity="0.3"/>
                <!-- 笑眼（弯弯的^ ^，亮绿粗线） -->
                <path d="M15 25 Q19 19 23 25" stroke="#32F08C" stroke-width="3" stroke-linecap="round" filter="url(#winGlowNew)"/>
                <path d="M25 25 Q29 19 33 25" stroke="#32F08C" stroke-width="3" stroke-linecap="round" filter="url(#winGlowNew)"/>
                <!-- 眼睛高光 -->
                <circle cx="19" cy="22" r="1.2" fill="#FFFFFF" opacity="0.9"/>
                <circle cx="29" cy="22" r="1.2" fill="#FFFFFF" opacity="0.9"/>
                <!-- 大笑嘴 -->
                <path d="M13 31 Q24 44 35 31" stroke="#32F08C" stroke-width="3" stroke-linecap="round" fill="rgba(50,240,140,0.3)" filter="url(#winGlowNew)"/>
              </svg>
            </div>
          </div>`;
      } else {
        this.els.resultIcon.innerHTML = `
          <div class="w-full h-full rounded-full bg-[#0A0F0C] flex items-center justify-center border-[3px] border-[#32F08C]/60 relative overflow-hidden shadow-[0_0_60px_rgba(50,240,140,0.45),0_8px_32px_rgba(0,0,0,0.7)]">
            <!-- 强背景光晕 -->
            <div class="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(50,240,140,0.22),transparent_55%)]"></div>
            <div class="absolute inset-0 bg-[radial-gradient(circle_at_70%_70%,rgba(50,240,140,0.1),transparent_50%)]"></div>
            <svg viewBox="0 0 100 100" fill="none" class="w-[72px] h-[72px] relative z-10" style="filter: drop-shadow(0 0 12px rgba(50,240,140,0.5));">
              <defs>
                <filter id="winBigGlowNew" x="-80%" y="-80%" width="260%" height="260%">
                  <feGaussianBlur stdDeviation="3" result="blur"/>
                  <feMerge>
                    <feMergeNode in="blur"/>
                    <feMergeNode in="blur"/>
                    <feMergeNode in="SourceGraphic"/>
                  </feMerge>
                </filter>
                <radialGradient id="winBigFaceGradNew" cx="35%" cy="30%">
                  <stop offset="0%" stop-color="#121815"/>
                  <stop offset="60%" stop-color="#080C0A"/>
                  <stop offset="100%" stop-color="#030504"/>
                </radialGradient>
              </defs>
              <!-- 外发光环 -->
              <circle cx="50" cy="52" r="44" fill="none" stroke="#32F08C" stroke-width="1.5" opacity="0.3"/>
              <!-- 脸 -->
              <circle cx="50" cy="52" r="38" fill="#070A09"/>
              <circle cx="50" cy="52" r="38" fill="url(#winBigFaceGradNew)"/>
              <circle cx="50" cy="52" r="37" fill="none" stroke="#32F08C" stroke-width="3.5" filter="url(#winBigGlowNew)"/>
              <circle cx="50" cy="52" r="36" fill="none" stroke="#8FFFC4" stroke-width="1" opacity="0.3"/>
              <!-- 脸颊红晕 -->
              <ellipse cx="26" cy="58" rx="7" ry="4" fill="#32F08C" opacity="0.3"/>
              <ellipse cx="74" cy="58" rx="7" ry="4" fill="#32F08C" opacity="0.3"/>
              <!-- 笑眼（弯弯的，亮绿粗线） -->
              <path d="M28 44 Q34 34 40 44" stroke="#32F08C" stroke-width="4" stroke-linecap="round" filter="url(#winBigGlowNew)"/>
              <path d="M60 44 Q66 34 72 44" stroke="#32F08C" stroke-width="4" stroke-linecap="round" filter="url(#winBigGlowNew)"/>
              <!-- 眼睛高光 -->
              <circle cx="34" cy="39" r="2" fill="#FFFFFF" opacity="0.9"/>
              <circle cx="66" cy="39" r="2" fill="#FFFFFF" opacity="0.9"/>
              <!-- 大笑嘴 -->
              <path d="M26 58 Q50 80 74 58" stroke="#32F08C" stroke-width="4" stroke-linecap="round" fill="rgba(50,240,140,0.25)" filter="url(#winBigGlowNew)"/>
              <!-- 周围星星 -->
              <g filter="url(#winBigGlowNew)">
                <path d="M12 22 L16 14 L20 22 L28 18 L22 26 L28 34 L20 30 L16 38 L12 30 L4 34 L10 26 L4 18 Z" fill="#32F08C" opacity="0.9"/>
                <path d="M88 18 L91 12 L94 18 L100 15 L95 22 L100 29 L94 26 L91 33 L88 26 L82 29 L87 22 L82 15 Z" fill="#32F08C" opacity="0.8"/>
                <circle cx="8" cy="65" r="3" fill="#32F08C" opacity="0.65"/>
                <circle cx="92" cy="62" r="3.5" fill="#32F08C" opacity="0.55"/>
                <circle cx="18" cy="78" r="2.5" fill="#8FFFC4" opacity="0.6"/>
                <circle cx="82" cy="75" r="2.5" fill="#8FFFC4" opacity="0.5"/>
                <circle cx="6" cy="45" r="2" fill="#8FFFC4" opacity="0.5"/>
                <circle cx="94" cy="48" r="2" fill="#8FFFC4" opacity="0.4"/>
              </g>
            </svg>
          </div>`;
      }
    } else {
      // 未中奖："差一点"遗憾表情包 - 鲜艳黑绿荧光风格
      this.els.resultIconGlow.className = 'absolute inset-0 rounded-full bg-[#32F08C]/30 blur-2xl animate-pulse';
      this.els.resultIcon.innerHTML = `
        <div class="w-full h-full rounded-full bg-[#0A0F0C] flex items-center justify-center border-[3px] border-[#32F08C]/60 relative overflow-hidden shadow-[0_0_60px_rgba(50,240,140,0.45),0_8px_32px_rgba(0,0,0,0.7)]">
          <!-- 强背景光晕 -->
          <div class="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(50,240,140,0.2),transparent_55%)]"></div>
          <div class="absolute inset-0 bg-[radial-gradient(circle_at_70%_70%,rgba(50,240,140,0.1),transparent_50%)]"></div>
          
          <svg viewBox="0 0 100 100" fill="none" class="w-[72px] h-[72px] relative z-10" style="filter: drop-shadow(0 0 12px rgba(50,240,140,0.5));">
            <defs>
              <radialGradient id="loseFaceGradNew" cx="35%" cy="30%">
                <stop offset="0%" stop-color="#121815"/>
                <stop offset="60%" stop-color="#080C0A"/>
                <stop offset="100%" stop-color="#030504"/>
              </radialGradient>
              <filter id="glowStrong" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="3" result="blur"/>
                <feMerge>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>
            
            <!-- 外发光环 -->
            <circle cx="50" cy="52" r="44" fill="none" stroke="#32F08C" stroke-width="1.5" opacity="0.3"/>
            <circle cx="50" cy="52" r="46" fill="none" stroke="#32F08C" stroke-width="0.8" opacity="0.15"/>
            
            <!-- 脸：深黑绿底色 + 亮荧光绿粗描边 -->
            <circle cx="50" cy="52" r="38" fill="#070A09" stroke="#32F08C" stroke-width="3.5" filter="url(#glowStrong)"/>
            <circle cx="50" cy="52" r="38" fill="url(#loseFaceGradNew)"/>
            <circle cx="50" cy="52" r="37" fill="none" stroke="#8FFFC4" stroke-width="1" opacity="0.3"/>
            
            <!-- 脸颊（明显的淡绿色） -->
            <ellipse cx="26" cy="58" rx="7" ry="4" fill="#32F08C" opacity="0.3"/>
            <ellipse cx="74" cy="58" rx="7" ry="4" fill="#32F08C" opacity="0.3"/>
            
            <!-- 眼睛（大而圆，向上看，带委屈感 - 亮荧光绿） -->
            <circle cx="34" cy="46" r="8" fill="none" stroke="#32F08C" stroke-width="3" opacity="0.95"/>
            <circle cx="34" cy="42" r="4.5" fill="#32F08C" filter="url(#glowStrong)"/>
            <circle cx="32.5" cy="40" r="1.8" fill="#FFFFFF" opacity="0.9"/>
            
            <circle cx="66" cy="46" r="8" fill="none" stroke="#32F08C" stroke-width="3" opacity="0.95"/>
            <circle cx="66" cy="42" r="4.5" fill="#32F08C" filter="url(#glowStrong)"/>
            <circle cx="64.5" cy="40" r="1.8" fill="#FFFFFF" opacity="0.9"/>
            
            <!-- 眉毛（皱成八字，遗憾表情 - 粗亮线） -->
            <path d="M24 32 L41 38" stroke="#32F08C" stroke-width="3.5" stroke-linecap="round" opacity="0.9" filter="url(#glowStrong)"/>
            <path d="M76 32 L59 38" stroke="#32F08C" stroke-width="3.5" stroke-linecap="round" opacity="0.9" filter="url(#glowStrong)"/>
            
            <!-- 嘴巴（明显的下弯波浪，委屈） -->
            <path d="M38 66 Q50 59 62 66" stroke="#32F08C" stroke-width="3.5" stroke-linecap="round" fill="none" opacity="0.9" filter="url(#glowStrong)"/>
            
            <!-- 额头大汗珠（超亮发光） -->
            <g filter="url(#glowStrong)">
              <path d="M68 20 Q74 30 68 38 Q62 30 68 20" fill="#32F08C"/>
              <ellipse cx="68" cy="26" rx="2.5" ry="4" fill="#C8FFE0" opacity="0.7"/>
              <ellipse cx="67" cy="24" rx="1" ry="1.5" fill="#FFFFFF" opacity="0.8"/>
            </g>
            
            <!-- 周围星星闪光（亮！） -->
            <g filter="url(#glowStrong)">
              <path d="M12 22 L16 14 L20 22 L28 18 L22 26 L28 34 L20 30 L16 38 L12 30 L4 34 L10 26 L4 18 Z" fill="#32F08C" opacity="0.85"/>
              <path d="M88 18 L91 12 L94 18 L100 15 L95 22 L100 29 L94 26 L91 33 L88 26 L82 29 L87 22 L82 15 Z" fill="#32F08C" opacity="0.75"/>
              <!-- 小亮圆点 -->
              <circle cx="8" cy="65" r="2.5" fill="#32F08C" opacity="0.6"/>
              <circle cx="92" cy="62" r="3" fill="#32F08C" opacity="0.5"/>
              <circle cx="18" cy="78" r="2" fill="#8FFFC4" opacity="0.5"/>
              <circle cx="82" cy="75" r="2" fill="#8FFFC4" opacity="0.4"/>
              <circle cx="6" cy="45" r="1.5" fill="#8FFFC4" opacity="0.4"/>
              <circle cx="94" cy="48" r="1.5" fill="#8FFFC4" opacity="0.3"/>
            </g>
            
            <!-- 擦肩而过的虚线弧（更明显） -->
            <path d="M78 70 Q90 52 78 34" stroke="#32F08C" stroke-width="3" stroke-dasharray="3 3" opacity="0.6" stroke-linecap="round" filter="url(#glowStrong)"/>
          </svg>
        </div>`;
    }

    // 结果标签
    if (isWin) {
      this.els.resultBadge.className = 'modal-item relative z-10 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase mb-4 bg-primary/15 text-primary border border-primary/30';
      this.els.resultBadgeDot.className = 'w-1.5 h-1.5 rounded-full bg-primary animate-pulse';
      this.els.resultBadgeText.textContent = '中奖';
      this.els.luckyBonusIcon.classList.remove('hidden');
    } else {
      this.els.resultBadge.className = 'modal-item relative z-10 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase mb-4 bg-[#1C1C1C] text-[#9CA3AF] border border-[#2A2A2A]';
      this.els.resultBadgeDot.className = 'w-1.5 h-1.5 rounded-full bg-[#6B7280]';
      this.els.resultBadgeText.textContent = '未中奖';
      this.els.luckyBonusIcon.classList.add('hidden');
    }

    // 标题和文案
    if (isWin) {
      this.els.resultTitle.textContent = '恭喜中奖！';
      this.els.resultTitle.className = 'modal-item relative z-10 font-display text-2xl font-bold mb-1.5 text-primary';
      this.els.resultPrizeText.textContent = prize.name;
      this.els.resultPrizeText.className = 'modal-item relative z-10 text-xl font-bold text-white mb-2';
      this.els.resultDesc.textContent = prize.desc || '运气爆棚！这是你应得的！';
      this.els.resultDesc.className = 'modal-item relative z-10 text-sm text-[#9CA3AF] mb-5 leading-relaxed px-2';
    } else {
      this.els.resultTitle.textContent = this._getRandomLoseTitle();
      this.els.resultTitle.className = 'modal-item relative z-10 font-display text-2xl font-bold mb-1.5 text-white';
      this.els.resultPrizeText.textContent = prize.name;
      this.els.resultPrizeText.className = 'modal-item relative z-10 text-lg font-bold text-[#9CA3AF] mb-2';
      this.els.resultDesc.textContent = this._getRandomEncourage();
      this.els.resultDesc.className = 'modal-item relative z-10 text-sm text-[#9CA3AF] mb-5 leading-relaxed px-2';
    }

    // 幸运值提示
    const luckyVal = Storage.getLuckyValue();
    if (isWin) {
      this.els.luckyBonus.classList.remove('hidden');
      this.els.luckyBonus.className = 'modal-item relative z-10 mb-5 py-3 px-4 rounded-xl border border-primary/20 bg-primary/10';
      this.els.luckyBonusText.textContent = '恭喜中奖！请填写收货信息，奖品将通过顺丰到付寄出。';
      this.els.spinAgainBtn.innerHTML = '确认领取';
      this.els.spinAgainBtn.className = 'w-full py-3.5 rounded-xl bg-primary text-[#0A0A0A] font-bold text-base hover:bg-[#2BE07E] transition-all active:scale-[0.98] shadow-[0_0_24px_rgba(50,240,140,0.25)]';
      this.els.closeModal.textContent = '稍后填写';
      // 显示中奖信息收集表单
      this.els.winForm.classList.remove('hidden');
    } else if (luckyVal >= 90) {
      this.els.luckyBonus.classList.remove('hidden');
      this.els.luckyBonus.className = 'modal-item relative z-10 mb-5 py-3 px-4 rounded-xl border border-primary/30 bg-primary/10 animate-pulse';
      this.els.luckyBonusText.textContent = `幸运值 ${luckyVal}%！即将爆满，下一把必中！`;
      this.els.spinAgainBtn.innerHTML = `再抽一次（<span id="remaining-spins">${Storage.getSpinCount()}</span>次机会）`;
      this.els.spinAgainBtn.className = 'w-full py-3.5 rounded-xl bg-primary text-[#0A0A0A] font-bold text-base hover:bg-[#2BE07E] transition-all active:scale-[0.98] shadow-[0_0_28px_rgba(50,240,140,0.4)] animate-pulse';
      this.els.closeModal.textContent = '稍后再抽';
      this.els.winForm.classList.add('hidden');
    } else if (luckyVal >= 70) {
      this.els.luckyBonus.classList.remove('hidden');
      this.els.luckyBonus.className = 'modal-item relative z-10 mb-5 py-3 px-4 rounded-xl border border-primary/20 bg-primary/[0.08]';
      this.els.luckyBonusText.textContent = `幸运值 +${Math.floor(Math.random()*3)+1}！当前 ${luckyVal}%，好运来了！`;
      this.els.spinAgainBtn.innerHTML = `再抽一次（<span id="remaining-spins">${Storage.getSpinCount()}</span>次机会）`;
      this.els.spinAgainBtn.className = 'w-full py-3.5 rounded-xl bg-primary text-[#0A0A0A] font-bold text-base hover:bg-[#2BE07E] transition-all active:scale-[0.98] shadow-[0_0_24px_rgba(50,240,140,0.25)]';
      this.els.closeModal.textContent = '稍后再抽';
      this.els.winForm.classList.add('hidden');
    } else {
      this.els.luckyBonus.classList.remove('hidden');
      this.els.luckyBonus.className = 'modal-item relative z-10 mb-5 py-3 px-4 rounded-xl border border-primary/15 bg-primary/[0.06]';
      this.els.luckyBonusText.textContent = `幸运值 +${Math.floor(Math.random()*3)+1}！当前 ${luckyVal}%，继续加油！`;
      this.els.spinAgainBtn.innerHTML = `再抽一次（<span id="remaining-spins">${Storage.getSpinCount()}</span>次机会）`;
      this.els.spinAgainBtn.className = 'w-full py-3.5 rounded-xl bg-primary text-[#0A0A0A] font-bold text-base hover:bg-[#2BE07E] transition-all active:scale-[0.98] shadow-[0_0_24px_rgba(50,240,140,0.25)]';
      this.els.closeModal.textContent = '稍后再抽';
      this.els.winForm.classList.add('hidden');
    }

    // 记录当前是否中奖和奖品信息，供按钮点击判断
    this._currentResultIsWin = isWin;
    this._currentPrize = prize;

    // 记录
    Storage.addRecord({
      name: prize.name,
      emoji: prize.emoji,
      image: prize.image,
      type: prize.type
    });

    if (isWin) {
      this._createConfetti();
    }

    // 更新主界面
    this._updateLuckyBar();
    this._updateCounterText();
    if (this.els.encourageText) {
      if (isWin) {
        this.els.encourageText.textContent = '恭喜中奖！继续抽奖赢更多！';
      } else {
        this.els.encourageText.textContent = this._getRandomEncourage();
      }
    }

    // 检查里程碑
    this._checkMilestone(totalSpins);

    this._openModal(this.els.resultModal);
  },

  async _handleSpinAgain() {
    if (this._currentResultIsWin) {
      // 中奖时提交收货信息
      const name = this.els.winName.value.trim();
      const phone = this.els.winPhone.value.trim();
      const address = this.els.winAddress.value.trim();

      if (!name || !phone || !address) {
        this._showToast('请填写完整的收货信息');
        return;
      }
      if (!/^1[3-9]\d{9}$/.test(phone)) {
        this._showToast('请输入正确的11位手机号');
        return;
      }

      this.els.spinAgainBtn.disabled = true;
      this.els.spinAgainBtn.innerHTML = '提交中...';

      try {
        const API_BASE = window.API_BASE || '';
        const response = await fetch(`${API_BASE}/api/win`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prize: this._currentPrize ? this._currentPrize.name : '',
            prizeImage: this._currentPrize ? this._currentPrize.image : null,
            name,
            phone,
            address
          })
        });
        const result = await response.json();
        if (result.success) {
          this._showToast('领取成功！奖品将通过顺丰到付寄出');
          // 标记已填写，避免重复提交
          Storage.markPrizeInfoSubmitted();
          this._closeModal(this.els.resultModal);
        } else {
          this._showToast(result.message || '提交失败，请重试');
          this.els.spinAgainBtn.disabled = false;
          this.els.spinAgainBtn.innerHTML = '确认领取';
        }
      } catch (err) {
        console.error('提交中奖信息失败:', err);
        this._showToast('网络异常，请稍后重试');
        this.els.spinAgainBtn.disabled = false;
        this.els.spinAgainBtn.innerHTML = '确认领取';
      }
    } else {
      this._closeModal(this.els.resultModal);
      setTimeout(() => this._handleSpin(), 200);
    }
  },

  _openModal(modal) {
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  },

  _closeModal(modal) {
    modal.classList.add('hidden');
    document.body.style.overflow = '';
  },

  _showToast(msg, duration = 2000) {
    this.els.toast.textContent = msg;
    this.els.toast.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.els.toast.classList.add('hidden');
    }, duration);
  },

  _createConfetti() {
    const colors = ['#32F08C', '#2BE07E', '#FFFFFF', '#FFD700', '#FF6B6B', '#9CA3AF'];
    const count = 80;
    const container = this.els.confettiContainer;
    for (let i = 0; i < count; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = Math.random() * 100 + '%';
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      piece.style.animationDelay = Math.random() * 0.6 + 's';
      piece.style.animationDuration = (2 + Math.random() * 2) + 's';
      if (Math.random() > 0.4) piece.style.borderRadius = '50%';
      piece.style.width = (6 + Math.random() * 8) + 'px';
      piece.style.height = (6 + Math.random() * 8) + 'px';
      container.appendChild(piece);
      setTimeout(() => piece.remove(), 4000);
    }
  }
};

document.addEventListener('DOMContentLoaded', () => {
  UI.init();
  Wheel.init(document.getElementById('wheel-canvas'));
  Wheel.onResult = (prize, index) => UI.showResult(prize, index);
  Wheel.onStart = () => {};
});