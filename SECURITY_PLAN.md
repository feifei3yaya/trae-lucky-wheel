# TRAE 抽奖项目安全开发方案

## 1. 项目现状与风险分析

当前项目为一个基于 Flask + 纯前端 Canvas 的转盘抽奖系统，主要风险点如下：

| 风险项 | 当前状态 | 潜在危害 |
|--------|----------|----------|
| 管理员凭据硬编码 | `app.py` 中 `DEFAULT_ADMIN` 明文存储 | 源码泄露即可获取后台权限 |
| 后台页面预填密码 | `admin.html` 中密码框默认值 `trae2024` | 浏览器自动填充暴露密码 |
| 认证方式简单 | Token 仅校验前缀 `trae_admin_token_` | 极易伪造，无过期机制 |
| 抽奖结果客户端生成 | `wheel.js` 使用 `Math.random()` 决定奖品 | 用户可篡改脚本直接中奖 |
| 抽奖次数客户端控制 | 次数存在 `localStorage`，服务端无校验 | 可无限刷新/修改次数 |
| 缺少限流 | 中奖信息提交、登录均无频率限制 | 可被刷接口、撞库、短信轰炸 |
| 缺少输入校验 | 姓名、地址仅前端简单校验 | 可导致 XSS、存储污染、信息泄露 |
| CORS 全开放 | `CORS(app)` 未限制来源 | 可被恶意站点跨域调用 |
| Debug 模式开启 | `debug=True` | 暴露堆栈、PIN 码等敏感信息 |
| 缺少安全响应头 | 无 X-Frame-Options、CSP 等 | 存在点击劫持、XSS 风险 |
| 数据明文存储 | JSON 文件存储手机号、地址 | 敏感信息泄露风险 |
| 缺少审计日志 | 无登录、操作、提交日志 | 无法追溯安全事件 |

## 2. 安全目标

1. **核心逻辑上收**：抽奖结果必须由服务端生成，客户端仅负责展示动画。
2. **凭据安全**：管理员密码不得硬编码，使用哈希存储并支持环境变量注入。
3. **接口防滥用**：对公开接口实施 IP 级频率限制。
4. **输入可信**：服务端对所有入参进行校验与转义。
5. **传输与部署安全**：关闭 Debug、限制 CORS、添加安全响应头、启用 HTTPS。
6. **可审计**：关键操作写入日志，便于事后追溯。

## 3. 关键改造方案

### 3.1 服务端抽奖与次数控制

新增接口 `POST /api/spin`：

- 服务端根据概率配置生成奖品索引。
- 同一 IP 在一个活动周期内最多 100 次，服务端计数。
- 返回 `{index, remaining, isWin}`，前端据此播放动画。
- 中奖后前端再调用 `/api/win` 提交收货信息，服务端校验手机号、姓名、地址格式，并校验该次抽奖确为中奖。

### 3.2 管理员认证加固

- 使用 Werkzeug 的 `generate_password_hash / check_password_hash` 存储密码哈希。
- 默认密码仅在首次启动且未配置环境变量时生成，并通过日志提示修改。
- Token 使用 JWT 或至少带签名的随机字符串；本方案采用 Werkzeug `itsdangerous.URLSafeTimedSerializer` 生成带过期时间的签名 Token。
- `admin.html` 移除默认账号密码，登录成功后 Token 仅存内存（`sessionStorage`）。

### 3.3 限流与防护

- 自实现基于内存的 IP 限流器（避免引入额外依赖）：
  - `/api/spin`：每 IP 每 2 秒 1 次。
  - `/api/win`：每 IP 每 5 秒 1 次，每天最多 10 次中奖提交。
  - `/api/login`：每 IP 每 5 分钟最多 5 次，防暴力破解。
- 定期清理过期限流记录，防止内存无限增长。

### 3.4 输入校验与输出转义

- 手机号：严格 `^1[3-9]\d{9}$`。
- 姓名：长度 1-20，仅允许中文、英文、间隔号。
- 地址：长度 5-200，过滤危险字符。
- 所有返回给前端的字符串使用 Flask `jsonify` 自动转义；后台展示时前端使用 `textContent` 而非 `innerHTML`。

### 3.5 安全响应头与 CORS

- 关闭 `debug=True`，通过环境变量 `FLASK_DEBUG` 控制。
- CORS 限制为同源或指定域名。
- 添加响应头：
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Content-Security-Policy`
  - `Referrer-Policy: strict-origin-when-cross-origin`

### 3.6 数据与日志

- 中奖信息仍存储 JSON（本项目无数据库），但文件权限建议设为 600。
- 关键操作写入 `data/audit.log`：登录成功/失败、中奖提交、状态变更、删除。
- 生产环境建议迁移至数据库并加密敏感字段。

### 3.7 前端安全适配

- `admin.html` 移除默认账号密码，关闭自动填充；登录 Token 改用 `sessionStorage`，关闭标签页即失效。
- 后台列表渲染改用 DOM API，避免 `innerHTML` 拼接导致 XSS；所有动态文本统一转义。
- `index.html` 设置全局 `window.API_BASE`，统一 API 入口。
- `js/ui.js` 抽奖流程改为先请求服务端 `/api/spin`，再依据返回的 `index` 播放动画；中奖信息提交走 `/api/win`。
- `js/wheel.js` 移除客户端概率计算，仅接收服务端下发的奖品索引。
- `js/storage.js` 不再本地扣减抽奖次数，仅保留总次数、幸运值等本地展示统计。

## 4. 实施文件清单

| 文件 | 改造内容 | 状态 |
|------|----------|------|
| `app.py` | 认证哈希、限流、服务端抽奖、输入校验、安全响应头、审计日志 | 已完成 |
| `admin.html` | 移除默认凭据、Token 内存存储、DOM 安全渲染 | 已完成 |
| `index.html` | 引入新版脚本、更新版本号、设置 API_BASE | 已完成 |
| `js/wheel.js` | 移除客户端概率逻辑，改为接收服务端结果后动画 | 已完成 |
| `js/ui.js` | 调用 `/api/spin`、处理服务端返回、安全展示数据 | 已完成 |
| `js/storage.js` | 移除本地抽奖次数控制，保留本地记录展示 | 已完成 |
| `.env.example` | 提供环境变量模板 | 已完成 |
| `SECURITY_PLAN.md` | 本方案文档 | 已完成 |

## 5. 部署建议

1. 使用 `python-dotenv` 或系统环境变量注入 `ADMIN_PASSWORD`。
2. 使用 Gunicorn/uWSGI + Nginx 部署，Nginx 配置 HTTPS、限流、安全头。
3. 文件目录权限：`data/` 仅运行用户可读写。
4. 定期备份 `data/winners.json` 与 `data/audit.log`。
5. 上线前修改默认管理员密码并删除 `data/admin.json` 让系统重新生成哈希。
6. 生产环境务必设置 `SECRET_KEY`，否则每次重启 Token 都会失效。
