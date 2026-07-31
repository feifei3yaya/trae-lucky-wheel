// ============================================
// 奖品配置 - TRAE 限定周边（拼多多心理学模式）
// 配色：TRAE 荧光绿 #32F08C + 深黑底
// ============================================

const STORAGE_KEYS = {
  SPIN_COUNT: 'trae_wheel_spin_count',
  RECORDS: 'trae_wheel_records',
  LAST_LOGIN_DATE: 'trae_wheel_initialized',
  SHARED_TODAY: 'trae_wheel_shared',
  LUCKY_VALUE: 'trae_wheel_lucky_value',
  TOTAL_SPINS: 'trae_wheel_total_spins',
  CONSECUTIVE_WINS: 'trae_wheel_consecutive',
};

// 每人总抽奖次数：100次（大量机会让用户沉迷）
const TOTAL_SPIN_COUNT = 100;

// 转盘奖品配置
// 中奖扇区：TRAE 荧光绿底 + 黑字
// 谢谢参与扇区：深灰/近黑底 + 灰字
// 心理学设计：中奖扇区视觉上更突出，但概率极低（合计约0.1%，几乎中不到）
const PRIZES = [
  { name: 'TRAE 马克杯',    emoji: '', image: 'images/trae-mug.png', color: '#32F08C', textColor: '#0A0A0A', probability: 0.0005, type: 'physical', desc: '限量实物周边 · 1 份' },
  { name: '擦肩而过',       emoji: '',  image: null, color: '#1A1A1A', textColor: '#4A4A4A', probability: 0.3325, type: 'none',     desc: '指针从大奖旁边滑过，运气正在路上' },
  { name: 'TRAE 电脑包',    emoji: '', image: 'images/trae-bag.png', color: '#32F08C', textColor: '#0A0A0A', probability: 0.0003, type: 'physical', desc: '限量实物周边 · 1 份' },
  { name: '只差一步',       emoji: '',  image: null, color: '#222222', textColor: '#4A4A4A', probability: 0.333, type: 'none',     desc: '大奖就在眼前，就差临门一脚' },
  { name: 'TRAE 马克杯',    emoji: '', image: 'images/trae-mug.png', color: '#32F08C', textColor: '#0A0A0A', probability: 0.0002, type: 'physical', desc: '限量实物周边 · 1 份' },
  { name: '谢谢参与',       emoji: '',  image: null, color: '#1A1A1A', textColor: '#4A4A4A', probability: 0.3335, type: 'none',     desc: '运气正在积累中，继续加油' }
];

// 奖品池展示（库存故意写很少，制造稀缺感）
const PRIZE_POOL = [
  { name: 'TRAE 马克杯',      emoji: '', image: 'images/trae-mug.png', stock: 2, desc: '陶瓷材质，330ml，TRAE 限定印制' },
  { name: 'TRAE 14寸电脑包',  emoji: '', image: 'images/trae-bag.png', stock: 1, desc: '抗撕裂面料，多隔层收纳设计' }
];

// 转盘行为配置
const WHEEL_CONFIG = {
  spinDuration: 5000,
  minRotations: 6,
  maxRotations: 9,
  size: 480,
  pointerAngle: -90,
};

// 拼多多式心理学文案库
const ENCOURAGE_MESSAGES = {
  // 未中奖弹窗标题（与扇区名称、鼓励语错位，避免同一弹窗内文字重复）
  loseTitles: [
    '好可惜！',
    '运气正在路上',
    '继续加油！',
    '再接再厉！',
    '太遗憾了！',
    '好运将至',
  ],
  // 未中奖时的鼓励文案（按抽奖次数递进，越来越有希望感；避免使用"差一点"等标题常用词）
  lose: [
    '指针擦着奖品边缘滑过，下一秒就能停住！',
    '大奖就在隔壁扇区，再加把劲！',
    '幸运值正在飙升，下一把机会很大！',
    '我感觉到大奖已经在向你靠近了！',
    '手气越来越热，趁热打铁继续抽！',
    '千万别停，幸运之神正在路上！',
    '这次已经非常接近了，再来一次！',
    '你的运气条已经蓄了一大半！',
    '幸运值+1，中奖概率稳步提升中！',
    '大奖正在等你，不要放弃！',
    '节奏很好，继续保持！',
    '系统提示：下一把中奖概率显著提升！',
    '你已经超越了99%的玩家，继续坚持！',
    '大奖即将到手，再加一次！',
    '系统检测到你的手气正在升温！',
  ],
  // 抽奖次数里程碑文案（给用户成就感）
  milestones: {
    10: '连续抽奖10次！进入"手热模式"，幸运值+10！',
    20: '20连抽达成！幸运光环加持，中奖率提升！',
    30: '30次抽奖！你是真正的勇士！大奖在望！',
    50: '半程达成！据统计第50-60次是中奖高峰期！',
    70: '70连抽！传说中的"必中区间"到了！',
    90: '最后10次！系统检测到你的幸运值已满！',
    99: '最后一抽！这是天选之抽！必中！',
  },
  // 虚假"他人中奖"提示（制造社会认同和紧迫感）
  fakeWinners: [
    { name: '用***户', prize: 'TRAE 马克杯', time: '刚刚' },
    { name: '小***明', prize: 'TRAE 电脑包', time: '30秒前' },
    { name: '阿***强', prize: 'TRAE 马克杯', time: '1分钟前' },
    { name: 'L***a', prize: 'TRAE 马克杯', time: '2分钟前' },
    { name: '大***王', prize: 'TRAE 电脑包', time: '3分钟前' },
  ],
};
