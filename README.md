# TRAE 限定周边抽奖系统

> 肥肥3鸭鸭 × TRAE 联合活动 · 转动幸运，赢取 TRAE 限定周边

一套完整的转盘抽奖系统，包含前端抽奖页面、后端服务、后台管理三大模块，采用 TRAE 品牌黑底荧光绿配色风格，内置拼多多式心理学激励机制与完整安全防护。

---

## 目录

- [项目概览](#项目概览)
- [技术栈](#技术栈)
- [项目结构](#项目结构)
- [快速开始](#快速开始)
- [功能模块](#功能模块)
- [API 接口文档](#api-接口文档)
- [安全设计](#安全设计)
- [部署指南](#部署指南)
- [配置说明](#配置说明)

---

## 项目概览

| 项目 | 说明 |
|------|------|
| **活动名称** | TRAE 限定周边抽奖 |
| **主办方** | 肥肥3鸭鸭 |
| **技术支持** | TRAE |
| **奖品** | TRAE 马克杯（2份）、TRAE 14寸电脑包（1份） |
| **抽奖次数** | 每位用户 100 次（基于 IP 计数） |
| **配送方式** | 顺丰到付 |

### 核心特性

- **服务端抽奖**：抽奖结果完全由服务端控制，前端不可篡改
- **IP 限流**：抽奖 2 秒/次，中奖提交每天 10 次上限
- **心理学激励**：幸运值进度条、滚动中奖弹幕、里程碑提示、near-miss 遗憾效果
- **安全防护**：密码哈希、签名 Token、输入校验、XSS 防护、CSP 安全头
- **后台管理**：中奖信息查看、状态管理、搜索筛选、备注、审计日志

---

## 技术栈

| 层级 | 技术 | 说明 |
|------|------|------|
| **前端** | HTML5 + Tailwind CSS + Canvas | 转盘绘制、响应式布局、高 DPI 适配 |
| **前端交互** | 原生 JavaScript（ES6+） | 无框架依赖，加载快 |
| **3D 背景** | Three.js 0.160.0 | WebGL 流体噪声背景特效 |
| **后端** | Python Flask 3.0.0 | 轻量级 Web 框架 |
| **认证** | Werkzeug + itsdangerous | 密码哈希 + 签名 Token |
| **数据存储** | JSON 文件 | 无需数据库，适合中小型活动 |

---

## 项目结构

```
lucky-wheel/
├── app.py                    # Flask 后端主程序（API + 静态文件服务）
├── requirements.txt          # Python 依赖
├── .env.example              # 环境变量模板
├── SECURITY_PLAN.md          # 安全开发方案文档
├── README.md                 # 本文档
│
├── index.html                # 抽奖前端页面
├── admin.html                # 后台管理页面
│
├── css/
│   └── styles.css            # 抽奖页面样式
│
├── js/
│   ├── config.js             # 奖品配置、心理学文案库
│   ├── storage.js            # 本地存储管理（次数、记录、幸运值）
│   ├── wheel.js              # 转盘核心（Canvas 绘制 + 旋转动画）
│   ├── ui.js                 # UI 交互模块（弹窗、表单、事件绑定）
│   ├── audio.js              # 音效模块
│   └── bg-dots.js            # Three.js 背景特效
│
├── images/
│   ├── trae-mug.png          # TRAE 马克杯图片
│   ├── trae-bag.png          # TRAE 电脑包图片
│   ├── traelogo.png          # TRAE Logo
│   └── traelogo_original.png # TRAE Logo 原图
│
└── data/                     # 运行时数据目录（自动创建）
    ├── winners.json          # 中奖记录
    ├── spins.json            # 各 IP 抽奖次数记录
    ├── admin.json            # 管理员密码哈希
    └── audit.log             # 审计日志
```

---

## 快速开始

### 环境要求

- Python 3.8+
- 现代浏览器（Chrome / Firefox / Edge / Safari）

### 安装与启动

```bash
# 1. 进入项目目录
cd lucky-wheel

# 2. 安装依赖
pip install -r requirements.txt

# 3. 启动服务
python app.py

# 4. 访问页面
# 抽奖页面：http://127.0.0.1:5000/
# 后台管理：http://127.0.0.1:5000/admin
```

### 默认管理员账号

| 字段 | 值 |
|------|----|
| 账号 | `admin` |
| 密码 | `trae2024` |

> **安全提示**：默认密码仅用于开发测试。生产环境请务必通过环境变量 `ADMIN_PASSWORD` 修改密码，并删除 `data/admin.json` 让系统重新生成哈希。

---

## 功能模块

### 1. 抽奖前端（index.html）

**转盘核心**
- 6 扇区布局：3 个中奖扇区（TRAE 马克杯 ×2、电脑包 ×1）+ 3 个未中奖扇区
- Canvas 绘制：高 DPI 适配、径向渐变、荧光绿边框、图标徽章 + 文字分离布局
- 旋转动画：easeOutCubic 缓动曲线，5 秒旋转，6-9 圈随机

**心理学机制**
- 幸运值进度条（0-100%）：每次 +1~3，满值提示"必中大奖"
- 滚动中奖弹幕：随机显示虚假中奖信息，制造社会认同
- 里程碑提示：第 10/20/30/50/70/90/99 次触发鼓励文案
- near-miss 效果：未中奖时指针停在大奖旁边，制造"差一点"遗憾感
- 分层鼓励文案：根据抽奖次数递进，越抽越有希望感

**中奖信息收集**
- 弹窗内嵌表单：收货姓名、手机号、详细地址
- 前端校验：手机号格式、必填项检查
- 邮费到付声明：顺丰到付，填写即视为同意

### 2. 后台管理（admin.html）

- 登录鉴权：账号密码登录，Token 存 sessionStorage（关闭标签页失效）
- 统计面板：中奖总数、待发货、已发货、已取消
- 中奖列表：奖品、收货人、手机号、地址、状态、时间
- 操作功能：状态更新（待发货/已发货/已取消）、备注、删除
- 搜索筛选：支持姓名、手机号、奖品关键词搜索 + 状态筛选
- 分页：每页 10 条
- 安全渲染：DOM API 构建，防 XSS

### 3. 后端服务（app.py）

- 静态文件服务：自动托管 index.html、admin.html 及所有静态资源
- 服务端抽奖：`/api/spin` 根据概率配置返回奖品索引
- 中奖记录：`/api/win` 校验并存储中奖信息
- 管理员认证：`/api/login` 密码哈希验证 + 签名 Token
- 数据管理：`/api/winners`、`/api/stats` 增删改查
- 安全防护：限流、输入校验、安全响应头、审计日志

---

## API 接口文档

### 用户接口

#### `GET /api/spin` — 获取剩余抽奖次数

```json
// 响应
{
  "success": true,
  "data": { "remaining": 100 }
}
```

#### `POST /api/spin` — 执行抽奖

```json
// 响应（成功）
{
  "success": true,
  "data": {
    "index": 3,        // 奖品索引（0-5）
    "remaining": 99,   // 剩余次数
    "isWin": false     // 是否中奖
  }
}

// 响应（次数用完）
{
  "success": false,
  "message": "抽奖次数已用完"
}
```

| 限流 | 规则 |
|------|------|
| 频率 | 每 IP 每 2 秒 1 次 |

#### `POST /api/win` — 提交中奖信息

```json
// 请求
{
  "name": "张三",
  "phone": "13800138000",
  "address": "北京市朝阳区xxx街道1号",
  "prize": "TRAE 马克杯",
  "prizeImage": "images/trae-mug.png"
}

// 响应（成功）
{
  "success": true,
  "data": { "id": "W20260731...", "status": "pending", ... }
}
```

| 限流 | 规则 |
|------|------|
| 突发 | 每 IP 每 5 秒 1 次 |
| 日总量 | 每 IP 每天 10 次 |

**服务端校验**
- 必须存在未领取的最近一次中奖抽奖记录
- 提交的奖品名称必须与抽奖结果一致
- 抽奖记录 5 分钟内有效，超时需重新抽奖
- 姓名：1-20 字符，仅中文/英文/间隔号
- 手机号：`1[3-9]\d{9}` 格式
- 地址：5-200 字符

---

### 管理员接口

所有管理员接口需在 Header 中携带 `Authorization: Bearer <token>`。

#### `POST /api/login` — 管理员登录

```json
// 请求
{ "username": "admin", "password": "trae2024" }

// 响应（成功）
{ "success": true, "token": "eyJ...", "message": "登录成功" }

// 响应（失败）
{ "success": false, "message": "账号或密码错误" }
```

| 限流 | 规则 |
|------|------|
| 频率 | 每 IP 每 5 分钟 5 次 |

#### `GET /api/winners` — 获取中奖列表

| 参数 | 说明 |
|------|------|
| `status` | 可选：`pending` / `shipped` / `cancelled` |
| `keyword` | 可选：搜索姓名、手机号、奖品 |

#### `PUT /api/winners/<id>` — 更新中奖记录

```json
// 请求（状态更新）
{ "status": "shipped" }

// 请求（备注更新）
{ "remark": "已通过顺丰寄出，单号SF123456" }
```

#### `DELETE /api/winners/<id>` — 删除中奖记录

#### `GET /api/stats` — 获取统计数据

```json
{
  "success": true,
  "data": {
    "total": 10,
    "pending": 5,
    "shipped": 3,
    "cancelled": 2
  }
}
```

---

## 安全设计

### 安全架构总览

| 安全层 | 措施 | 实现位置 |
|--------|------|----------|
| **认证** | 密码哈希存储（Werkzeug PBKDF2） | `app.py` `get_admin_config()` |
| **鉴权** | 签名 Token（itsdangerous，24h 过期） | `app.py` `create_token()` / `verify_token()` |
| **限流** | IP 级令牌桶限流器 | `app.py` `RateLimiter` |
| **抽奖安全** | 服务端概率计算，前端仅播放动画 | `app.py` `select_prize()` |
| **输入校验** | 正则校验姓名/手机号/地址 | `app.py` `validate_winner_inputs()` |
| **防重放** | 中奖提交与抽奖记录绑定，5 分钟有效 | `app.py` `record_win()` |
| **XSS 防护** | 后台列表 DOM API 渲染 + 文本转义 | `admin.html` `escapeHtml()` |
| **CSP** | Content-Security-Policy 响应头 | `app.py` `add_security_headers()` |
| **点击劫持** | X-Frame-Options: DENY | `app.py` `add_security_headers()` |
| **审计日志** | 登录/抽奖/中奖/状态变更全记录 | `app.py` `audit_log()` → `data/audit.log` |

### 奖品概率配置

| 索引 | 奖品 | 概率 | 类型 |
|------|------|------|------|
| 0 | TRAE 马克杯 | 0.05% | 实物 |
| 1 | 擦肩而过 | 33.25% | 未中奖 |
| 2 | TRAE 电脑包 | 0.03% | 实物 |
| 3 | 只差一步 | 33.30% | 未中奖 |
| 4 | TRAE 马克杯 | 0.02% | 实物 |
| 5 | 谢谢参与 | 33.35% | 未中奖 |

**中奖率**：合计约 0.1%（几乎中不到，但视觉上大奖就在旁边）

> 概率配置在 `app.py` 的 `PRIZES` 和 `js/config.js` 的 `PRIZES` 两处保持一致。修改时需同步更新。

### 限流规则

| 接口 | 限制 | 说明 |
|------|------|------|
| `POST /api/spin` | 2 秒/次 | 防止快速连抽 |
| `POST /api/win` | 5 秒/次 + 10 次/天 | 防止中奖信息滥用 |
| `POST /api/login` | 5 次/5 分钟 | 防止暴力破解 |

---

## 部署指南

### 开发环境

```bash
cd lucky-wheel
pip install -r requirements.txt
python app.py
# 访问 http://127.0.0.1:5000
```

### 生产环境（推荐 Nginx + Gunicorn）

```bash
# 1. 安装 Gunicorn
pip install gunicorn

# 2. 启动应用（4 worker）
gunicorn -w 4 -b 127.0.0.1:5000 app:app

# 3. Nginx 配置示例
```

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # 安全头
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";

    # 静态文件
    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }

    # 限流
    limit_req_zone $binary_remote_addr zone=api:10m rate=2r/s;

    location /api/ {
        limit_req zone=api burst=5;
        proxy_pass http://127.0.0.1:5000;
    }
}
```

### HTTPS 配置

```bash
# 使用 Let's Encrypt 免费证书
certbot --nginx -d your-domain.com
```

---

## 配置说明

### 环境变量

复制 `.env.example` 为 `.env` 并填写：

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `SECRET_KEY` | Flask 会话与 Token 签名密钥 | 随机生成（每次重启变化） |
| `ADMIN_USERNAME` | 管理员账号 | `admin` |
| `ADMIN_PASSWORD` | 管理员密码 | `trae2024` |
| `FLASK_DEBUG` | 调试模式 | `false` |
| `PORT` | 服务端口 | `5000` |
| `TRUSTED_PROXY` | 是否信任反向代理 X-Forwarded-For | 未设置 |

> **重要**：生产环境务必设置 `SECRET_KEY`，否则每次重启后所有登录 Token 失效。

### 修改管理员密码

```bash
# 方式一：环境变量
export ADMIN_PASSWORD="your-new-password"
# 删除旧哈希文件让系统重新生成
rm data/admin.json
python app.py

# 方式二：直接删除 data/admin.json，系统会用默认密码或环境变量重新生成
```

### 修改奖品配置

同时修改以下两处（必须保持一致）：

1. **`app.py`** 第 39-46 行 `PRIZES` 列表
2. **`js/config.js`** 第 23-30 行 `PRIZES` 列表

```javascript
// config.js 示例
const PRIZES = [
  { name: '新奖品', image: 'images/new.png', probability: 0.001, type: 'physical', desc: '描述' },
  { name: '谢谢参与', image: null, color: '#1A1A1A', probability: 0.999, type: 'none', desc: '描述' }
];
```

> `probability` 所有值之和必须等于 1.0

---

## 数据文件说明

### `data/winners.json`

```json
[
  {
    "id": "W202607311430520000",
    "prize": "TRAE 马克杯",
    "prizeImage": "images/trae-mug.png",
    "name": "张三",
    "phone": "13800138000",
    "address": "北京市朝阳区xxx街道1号",
    "remark": "",
    "status": "pending",
    "ip": "127.0.0.1",
    "userAgent": "Mozilla/5.0...",
    "createdAt": "2026-07-31 14:30:52",
    "updatedAt": "2026-07-31 14:30:52"
  }
]
```

### `data/spins.json`

```json
{
  "127.0.0.1": {
    "remaining": 98,
    "last_spin": {
      "index": 3,
      "prize": "只差一步",
      "is_win": false,
      "time": "2026-07-31 14:30:00",
      "claimed": false
    },
    "updatedAt": "2026-07-31 14:30:00"
  }
}
```

### `data/audit.log`

```
[2026-07-31 14:30:00] [spin] ip=127.0.0.1 details={"index": 3, "prize": "只差一步", "remaining": 98}
[2026-07-31 14:30:52] [win_submit] ip=127.0.0.1 details={"winner_id": "W20260731...", "prize": "TRAE 马克杯", "name": "张三"}
[2026-07-31 15:00:00] [login_success] ip=127.0.0.1 details={"username": "admin"}
```

---

## 常见问题

### Q: 抽奖次数如何重置？

删除 `data/spins.json` 文件并重启服务，所有 IP 的次数将恢复为 100。

### Q: 忘记管理员密码怎么办？

删除 `data/admin.json`，设置 `ADMIN_PASSWORD` 环境变量，重启服务即可。

### Q: 如何修改抽奖次数上限？

修改 `app.py` 第 37 行 `MAX_SPINS = 100` 和 `js/config.js` 第 17 行 `TOTAL_SPIN_COUNT = 100`。

### Q: 转盘显示为椭圆？

确保 Canvas 使用 `top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2` 绝对居中定位，且 `_setupHiDPI()` 中使用 `Math.min(rect.width, rect.height)` 取正方形尺寸。

### Q: 如何关闭背景特效？

在 `index.html` 中删除或注释 `<canvas id="bg-dots">` 和对应的 `<script type="module" src="js/bg-dots.js">` 即可。

---

## 版本信息

| 项目 | 版本 |
|------|------|
| 系统 | v2.0 |
| Flask | 3.0.0 |
| Three.js | 0.160.0 |
| 安全加固 | 2026-07-31 |

---

## 版权信息

© 2026 肥肥3鸭鸭 · 技术支持：TRAE

本活动最终解释权归主办方所有。
