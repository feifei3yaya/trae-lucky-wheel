from flask import Flask, request, jsonify, send_from_directory, after_this_request
from werkzeug.security import generate_password_hash, check_password_hash
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
from functools import wraps
from datetime import datetime
import json
import os
import random
import re
import time
import threading

app = Flask(__name__, static_folder='.', static_url_path='')

# ========== 安全配置 ==========
# 生产环境务必通过环境变量设置 SECRET_KEY，否则重启后 Token 会失效
app.secret_key = os.environ.get('SECRET_KEY')
if not app.secret_key:
    app.secret_key = os.urandom(24).hex()
    app.logger.warning('SECRET_KEY 未设置，已使用临时随机值。生产环境请务必设置 SECRET_KEY 环境变量。')

# 调试模式默认关闭
DEBUG_MODE = os.environ.get('FLASK_DEBUG', 'false').lower() in ('1', 'true', 'yes')

# 数据目录
DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data')
WINNERS_FILE = os.path.join(DATA_DIR, 'winners.json')
ADMIN_FILE = os.path.join(DATA_DIR, 'admin.json')
SPINS_FILE = os.path.join(DATA_DIR, 'spins.json')
AUDIT_LOG = os.path.join(DATA_DIR, 'audit.log')

# 环境变量凭据
ADMIN_USERNAME = os.environ.get('ADMIN_USERNAME', 'admin')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD')

# ========== 奖品配置（与前端 config.js 保持一致） ==========
MAX_SPINS = 100

PRIZES = [
    {'name': 'TRAE 马克杯', 'image': 'images/trae-mug.png', 'probability': 0.0005, 'type': 'physical'},
    {'name': '擦肩而过', 'image': None, 'probability': 0.3325, 'type': 'none'},
    {'name': 'TRAE 电脑包', 'image': 'images/trae-bag.png', 'probability': 0.0003, 'type': 'physical'},
    {'name': '只差一步', 'image': None, 'probability': 0.333, 'type': 'none'},
    {'name': 'TRAE 马克杯', 'image': 'images/trae-mug.png', 'probability': 0.0002, 'type': 'physical'},
    {'name': '谢谢参与', 'image': None, 'probability': 0.3335, 'type': 'none'},
]

# ========== 限流配置 ==========
RATE_LIMIT_CONFIG = {
    'spin': (1, 2),          # 每 IP 每 2 秒 1 次
    'win': (10, 86400),      # 每 IP 每天最多 10 次中奖提交
    'win_burst': (1, 5),     # 每 IP 每 5 秒 1 次中奖提交
    'login': (5, 300),       # 每 IP 每 5 分钟最多 5 次登录尝试
}


# ========== 工具函数 ==========

def ensure_data_dir():
    """确保数据目录存在"""
    if not os.path.exists(DATA_DIR):
        os.makedirs(DATA_DIR)


def load_json(file_path, default=None):
    """加载 JSON 文件"""
    if default is None:
        default = []
    if not os.path.exists(file_path):
        return default
    try:
        with open(file_path, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return default


def save_json(file_path, data):
    """保存 JSON 文件"""
    ensure_data_dir()
    with open(file_path, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)


def get_client_ip():
    """获取客户端真实 IP（仅在信任反向代理时读取 X-Forwarded-For）"""
    if os.environ.get('TRUSTED_PROXY'):
        forwarded = request.headers.get('X-Forwarded-For')
        if forwarded:
            return forwarded.split(',')[0].strip()
    return request.remote_addr or 'unknown'


def audit_log(action, ip, details=None):
    """审计日志"""
    ensure_data_dir()
    details = details or {}
    line = '[{}] [{}] ip={} details={}\n'.format(
        datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        action,
        ip,
        json.dumps(details, ensure_ascii=False)
    )
    try:
        with open(AUDIT_LOG, 'a', encoding='utf-8') as f:
            f.write(line)
    except Exception as e:
        app.logger.error('写入审计日志失败: %s', e)


# ========== 限流器（基于内存，适合中小型部署） ==========

class RateLimiter:
    """简单令牌桶风格的 IP 限流器"""

    def __init__(self):
        self.buckets = {}
        self.lock = threading.Lock()
        self.clean_counter = 0

    def is_allowed(self, key, max_requests, window_seconds):
        now = time.time()
        with self.lock:
            # 每 100 次调用清理一次过期桶，防止内存无限增长
            self.clean_counter += 1
            if self.clean_counter >= 100:
                self.clean_counter = 0
                self._cleanup(now)

            bucket = self.buckets.get(key)
            if not bucket or now > bucket['reset']:
                self.buckets[key] = {'count': 1, 'reset': now + window_seconds}
                return True
            if bucket['count'] < max_requests:
                bucket['count'] += 1
                return True
            return False

    def _cleanup(self, now):
        expired = [k for k, v in self.buckets.items() if now > v['reset']]
        for k in expired:
            del self.buckets[k]


limiter = RateLimiter()


def check_rate_limit(action):
    """检查限流，若被限制返回错误响应"""
    ip = get_client_ip()
    max_requests, window = RATE_LIMIT_CONFIG[action]
    if not limiter.is_allowed(f'{action}:{ip}', max_requests, window):
        return jsonify({'success': False, 'message': '操作过于频繁，请稍后再试'}), 429
    return None


# ========== 管理员认证 ==========

def get_admin_config():
    """获取管理员配置，首次启动时初始化哈希密码"""
    config = load_json(ADMIN_FILE, {})
    if not config.get('password_hash'):
        password = ADMIN_PASSWORD
        if not password:
            password = 'trae2024'
            app.logger.warning('ADMIN_PASSWORD 未设置，已使用默认密码 trae2024，请尽快通过环境变量修改并删除 data/admin.json 重新生成。')
        config = {
            'username': ADMIN_USERNAME,
            'password_hash': generate_password_hash(password)
        }
        save_json(ADMIN_FILE, config)
    return config


def get_serializer():
    """获取 Token 签名器"""
    return URLSafeTimedSerializer(app.secret_key, salt='trae-admin-auth-v1')


def create_token(username):
    """创建带签名的登录 Token（默认 24 小时有效）"""
    return get_serializer().dumps({'username': username})


def verify_token(token):
    """校验 Token，返回用户名或 None"""
    try:
        data = get_serializer().loads(token, max_age=86400)
        return data.get('username')
    except (BadSignature, SignatureExpired):
        return None


def require_admin(f):
    """管理员接口鉴权装饰器"""
    @wraps(f)
    def decorated(*args, **kwargs):
        auth_header = request.headers.get('Authorization', '')
        if not auth_header.startswith('Bearer '):
            return jsonify({'success': False, 'message': '缺少认证信息'}), 401
        token = auth_header[7:]
        username = verify_token(token)
        if not username:
            return jsonify({'success': False, 'message': '认证已过期或无效'}), 401
        return f(*args, **kwargs)
    return decorated


# ========== 抽奖逻辑 ==========

def select_prize():
    """服务端抽奖：根据概率返回奖品索引"""
    rand = random.random()
    cumulative = 0.0
    for i, prize in enumerate(PRIZES):
        cumulative += prize['probability']
        if rand <= cumulative:
            return i
    return len(PRIZES) - 1


def load_spins():
    """加载各 IP 抽奖次数记录"""
    return load_json(SPINS_FILE, {})


def save_spins(spins):
    """保存各 IP 抽奖次数记录"""
    save_json(SPINS_FILE, spins)


def get_spin_record(ip):
    """获取或初始化某 IP 的抽奖记录"""
    spins = load_spins()
    if ip not in spins:
        spins[ip] = {
            'remaining': MAX_SPINS,
            'last_spin': None,
            'updatedAt': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        }
        save_spins(spins)
    return spins, spins[ip]


# ========== 输入校验 ==========

NAME_RE = re.compile(r'^[\u4e00-\u9fa5a-zA-Z·\s]{1,20}$')
PHONE_RE = re.compile(r'^1[3-9]\d{9}$')
ADDRESS_RE = re.compile(r'^[\u4e00-\u9fa5a-zA-Z0-9\s\-\\/(),.#·]+$')


def validate_winner_inputs(data):
    """校验中奖信息，返回错误信息列表，无错误返回空列表"""
    errors = []
    name = (data.get('name') or '').strip()
    phone = (data.get('phone') or '').strip()
    address = (data.get('address') or '').strip()

    if not name:
        errors.append('收货姓名不能为空')
    elif not NAME_RE.match(name):
        errors.append('收货姓名格式不正确（1-20 个字符，仅支持中文、英文、间隔号）')

    if not phone:
        errors.append('手机号不能为空')
    elif not PHONE_RE.match(phone):
        errors.append('手机号格式不正确')

    if not address:
        errors.append('收货地址不能为空')
    elif len(address) < 5 or len(address) > 200:
        errors.append('收货地址长度应在 5-200 个字符之间')
    elif not ADDRESS_RE.match(address):
        errors.append('收货地址包含非法字符')

    return errors


# ========== 安全响应头 ==========

@app.after_request
def add_security_headers(response):
    """添加基础安全响应头"""
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'DENY'
    response.headers['X-XSS-Protection'] = '1; mode=block'
    response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
    response.headers['Content-Security-Policy'] = (
        "default-src 'self'; "
        "script-src 'self' https://cdn.tailwindcss.com https://fonts.googleapis.com https://unpkg.com 'unsafe-inline'; "
        "style-src 'self' https://fonts.googleapis.com 'unsafe-inline'; "
        "font-src 'self' https://fonts.gstatic.com; "
        "img-src 'self' data:; "
        "connect-src 'self';"
    )
    return response


# ========== 页面路由 ==========

@app.route('/')
def index():
    """抽奖页面"""
    return send_from_directory('.', 'index.html')


@app.route('/admin')
def admin_page():
    """后台管理页面"""
    return send_from_directory('.', 'admin.html')


# ========== API 路由：抽奖 ==========

@app.route('/api/spin', methods=['GET'])
def spin_status():
    """获取当前 IP 剩余抽奖次数"""
    ip = get_client_ip()
    _, record = get_spin_record(ip)
    return jsonify({'success': True, 'data': {'remaining': record['remaining']}})


@app.route('/api/spin', methods=['POST'])
def spin():
    """执行一次服务端抽奖"""
    rate_error = check_rate_limit('spin')
    if rate_error:
        return rate_error

    ip = get_client_ip()
    spins_data, record = get_spin_record(ip)

    if record['remaining'] <= 0:
        return jsonify({'success': False, 'message': '抽奖次数已用完'}), 403

    idx = select_prize()
    prize = PRIZES[idx]
    is_win = prize['type'] == 'physical'

    record['remaining'] -= 1
    record['last_spin'] = {
        'index': idx,
        'prize': prize['name'],
        'is_win': is_win,
        'time': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'claimed': False
    }
    record['updatedAt'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    save_spins(spins_data)

    audit_log('spin', ip, {'index': idx, 'prize': prize['name'], 'remaining': record['remaining']})

    return jsonify({
        'success': True,
        'data': {
            'index': idx,
            'remaining': record['remaining'],
            'isWin': is_win
        }
    })


# ========== API 路由：中奖信息 ==========

@app.route('/api/win', methods=['POST'])
def record_win():
    """记录中奖信息（必须与最近一次服务端抽奖结果一致）"""
    # 同时校验日总量和突发频率
    if not limiter.is_allowed(f'win:{get_client_ip()}', *RATE_LIMIT_CONFIG['win']):
        return jsonify({'success': False, 'message': '今日中奖提交次数已达上限'}), 429
    if not limiter.is_allowed(f'win_burst:{get_client_ip()}', *RATE_LIMIT_CONFIG['win_burst']):
        return jsonify({'success': False, 'message': '操作过于频繁，请稍后再试'}), 429

    data = request.get_json(silent=True) or {}
    errors = validate_winner_inputs(data)
    if errors:
        return jsonify({'success': False, 'message': errors[0]}), 400

    ip = get_client_ip()
    spins_data, record = get_spin_record(ip)
    last = record.get('last_spin')

    if not last or last.get('claimed'):
        return jsonify({'success': False, 'message': '未检测到有效抽奖记录，请先抽奖'}), 400
    if last['prize'] != (data.get('prize') or '').strip() or not last['is_win']:
        return jsonify({'success': False, 'message': '提交奖品与抽奖结果不符'}), 400

    try:
        spin_time = datetime.strptime(last['time'], '%Y-%m-%d %H:%M:%S')
        if (datetime.now() - spin_time).total_seconds() > 300:
            return jsonify({'success': False, 'message': '抽奖结果已过期，请重新抽奖'}), 400
    except Exception:
        return jsonify({'success': False, 'message': '抽奖记录异常'}), 400

    winners = load_json(WINNERS_FILE, [])
    winner_id = 'W{}{:04d}'.format(
        datetime.now().strftime('%Y%m%d%H%M%S'),
        len(winners)
    )
    winner = {
        'id': winner_id,
        'prize': last['prize'],
        'prizeImage': data.get('prizeImage'),
        'name': data.get('name', '').strip(),
        'phone': data.get('phone', '').strip(),
        'address': data.get('address', '').strip(),
        'remark': (data.get('remark') or '').strip(),
        'status': 'pending',
        'ip': ip,
        'userAgent': request.headers.get('User-Agent', '')[:500],
        'createdAt': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
        'updatedAt': datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    }

    winners.insert(0, winner)
    save_json(WINNERS_FILE, winners)

    last['claimed'] = True
    save_spins(spins_data)

    audit_log('win_submit', ip, {'winner_id': winner_id, 'prize': winner['prize'], 'name': winner['name']})

    return jsonify({'success': True, 'data': winner})


# ========== API 路由：管理员 ==========

@app.route('/api/login', methods=['POST'])
def admin_login():
    """管理员登录"""
    rate_error = check_rate_limit('login')
    if rate_error:
        return rate_error

    data = request.get_json(silent=True) or {}
    username = (data.get('username') or '').strip()
    password = data.get('password') or ''
    ip = get_client_ip()

    config = get_admin_config()
    if username == config['username'] and check_password_hash(config['password_hash'], password):
        token = create_token(username)
        audit_log('login_success', ip, {'username': username})
        return jsonify({'success': True, 'token': token, 'message': '登录成功'})

    audit_log('login_failed', ip, {'username': username})
    return jsonify({'success': False, 'message': '账号或密码错误'}), 401


@app.route('/api/winners', methods=['GET'])
@require_admin
def list_winners():
    """获取中奖列表"""
    winners = load_json(WINNERS_FILE, [])
    status = request.args.get('status', '').strip()
    keyword = request.args.get('keyword', '').strip().lower()

    result = winners
    if status:
        result = [w for w in result if w.get('status') == status]
    if keyword:
        result = [w for w in result if
                  keyword in (w.get('name') or '').lower()
                  or keyword in (w.get('phone') or '')
                  or keyword in (w.get('prize') or '').lower()]

    return jsonify({'success': True, 'data': result, 'total': len(result)})


@app.route('/api/winners/<winner_id>', methods=['PUT'])
@require_admin
def update_winner(winner_id):
    """更新中奖记录状态或备注"""
    data = request.get_json(silent=True) or {}
    winners = load_json(WINNERS_FILE, [])

    for winner in winners:
        if winner.get('id') == winner_id:
            old_status = winner.get('status')
            if 'status' in data and data['status'] in ('pending', 'shipped', 'cancelled'):
                winner['status'] = data['status']
            if 'remark' in data and isinstance(data['remark'], str):
                winner['remark'] = data['remark'].strip()
            winner['updatedAt'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
            save_json(WINNERS_FILE, winners)
            audit_log('winner_update', get_client_ip(), {
                'winner_id': winner_id,
                'old_status': old_status,
                'new_status': winner['status'],
                'remark_changed': 'remark' in data
            })
            return jsonify({'success': True, 'data': winner})

    return jsonify({'success': False, 'message': '记录不存在'}), 404


@app.route('/api/winners/<winner_id>', methods=['DELETE'])
@require_admin
def delete_winner(winner_id):
    """删除中奖记录"""
    winners = load_json(WINNERS_FILE, [])
    winners = [w for w in winners if w.get('id') != winner_id]
    save_json(WINNERS_FILE, winners)
    audit_log('winner_delete', get_client_ip(), {'winner_id': winner_id})
    return jsonify({'success': True, 'message': '删除成功'})


@app.route('/api/stats', methods=['GET'])
@require_admin
def get_stats():
    """获取统计数据"""
    winners = load_json(WINNERS_FILE, [])
    stats = {
        'total': len(winners),
        'pending': len([w for w in winners if w.get('status') == 'pending']),
        'shipped': len([w for w in winners if w.get('status') == 'shipped']),
        'cancelled': len([w for w in winners if w.get('status') == 'cancelled'])
    }
    return jsonify({'success': True, 'data': stats})


if __name__ == '__main__':
    ensure_data_dir()
    get_admin_config()
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=DEBUG_MODE)
