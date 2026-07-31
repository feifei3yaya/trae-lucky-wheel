/**
 * 本地存储管理
 * 负责持久化抽奖次数、中奖记录、幸运值、总抽奖次数
 * 拼多多心理学模式：100次机会、幸运值积累、里程碑激励
 */

const Storage = {
  /**
   * 首次访问初始化
   */
  initDaily() {
    const initialized = localStorage.getItem(STORAGE_KEYS.LAST_LOGIN_DATE);
    // VERSION_KEY 用于大版本更新时重置用户数据
    const CURRENT_VERSION = '2';
    const userVersion = localStorage.getItem('trae_wheel_version');

    if (!initialized || userVersion !== CURRENT_VERSION) {
      localStorage.setItem(STORAGE_KEYS.SPIN_COUNT, String(TOTAL_SPIN_COUNT));
      localStorage.setItem(STORAGE_KEYS.LAST_LOGIN_DATE, '1');
      localStorage.setItem(STORAGE_KEYS.SHARED_TODAY, '0');
      localStorage.setItem(STORAGE_KEYS.LUCKY_VALUE, '0');
      localStorage.setItem(STORAGE_KEYS.TOTAL_SPINS, '0');
      localStorage.setItem('trae_wheel_version', CURRENT_VERSION);
    }
  },

  /**
   * 获取剩余抽奖次数
   */
  getSpinCount() {
    const v = parseInt(localStorage.getItem(STORAGE_KEYS.SPIN_COUNT), 10);
    return isNaN(v) ? TOTAL_SPIN_COUNT : v;
  },

  /**
   * 设置剩余抽奖次数
   */
  setSpinCount(n) {
    localStorage.setItem(STORAGE_KEYS.SPIN_COUNT, String(Math.max(0, n)));
  },

  /**
   * 增加本地总抽奖次数和幸运值（抽奖次数由服务端控制，此处不再修改）
   */
  consumeSpin() {
    // 增加总抽奖次数
    const total = this.getTotalSpins() + 1;
    localStorage.setItem(STORAGE_KEYS.TOTAL_SPINS, String(total));
    // 幸运值每次+1~3，给用户"越抽越容易中"的错觉
    const addLucky = 1 + Math.floor(Math.random() * 3);
    this.addLuckyValue(addLucky);
    return this.getSpinCount();
  },

  /**
   * 获取总抽奖次数
   */
  getTotalSpins() {
    const v = parseInt(localStorage.getItem(STORAGE_KEYS.TOTAL_SPINS), 10);
    return isNaN(v) ? 0 : v;
  },

  /**
   * 获取幸运值（0-100，给用户"进度感"）
   */
  getLuckyValue() {
    const v = parseInt(localStorage.getItem(STORAGE_KEYS.LUCKY_VALUE), 10);
    return isNaN(v) ? 0 : Math.min(100, v);
  },

  /**
   * 增加幸运值
   */
  addLuckyValue(n) {
    const cur = this.getLuckyValue();
    const next = Math.min(100, cur + n);
    localStorage.setItem(STORAGE_KEYS.LUCKY_VALUE, String(next));
    return next;
  },

  /**
   * 重置幸运值（中奖后重置，制造"从零开始"的循环）
   */
  resetLuckyValue() {
    localStorage.setItem(STORAGE_KEYS.LUCKY_VALUE, '0');
  },

  /**
   * 增加抽奖次数
   */
  addSpin(n = 1) {
    const cur = this.getSpinCount();
    this.setSpinCount(cur + n);
    return cur + n;
  },

  /**
   * 获取用户的中奖记录
   */
  getRecords() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.RECORDS)) || [];
    } catch (e) {
      return [];
    }
  },

  /**
   * 追加一条中奖记录
   */
  addRecord(prize) {
    const records = this.getRecords();
    records.unshift({
      prize: prize.name,
      emoji: prize.emoji,
      image: prize.image,
      type: prize.type,
      time: this._formatTime(new Date())
    });
    if (records.length > 50) records.length = 50;
    localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(records));
    // 如果真中奖了，重置幸运值（让用户觉得"幸运值用掉了"）
    if (prize.type === 'physical') {
      this.resetLuckyValue();
    }
    return records;
  },

  /**
   * 清空中奖记录
   */
  clearRecords() {
    localStorage.removeItem(STORAGE_KEYS.RECORDS);
  },

  /**
   * 是否已分享过
   */
  hasSharedToday() {
    return localStorage.getItem(STORAGE_KEYS.SHARED_TODAY) === '1';
  },

  /**
   * 标记已分享
   */
  markShared() {
    localStorage.setItem(STORAGE_KEYS.SHARED_TODAY, '1');
  },

  /**
   * 标记已提交中奖收货信息
   */
  markPrizeInfoSubmitted() {
    localStorage.setItem('trae_wheel_prize_submitted', '1');
  },

  /**
   * 是否已提交中奖收货信息
   */
  hasPrizeInfoSubmitted() {
    return localStorage.getItem('trae_wheel_prize_submitted') === '1';
  },

  /**
   * 格式化时间
   */
  _formatTime(date) {
    const now = new Date();
    const diff = (now - date) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return `${Math.floor(diff / 60)}分钟前`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}小时前`;
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    const h = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    return `${m}-${d} ${h}:${min}`;
  }
};

window.Storage = Storage;
