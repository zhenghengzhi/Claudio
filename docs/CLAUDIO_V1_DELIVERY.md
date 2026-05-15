# Claudio v1 — 个人 AI 电台 · 交付文档

> 2026-05-15 | v0.1.0 | 68 tests PASS

## 1. 项目概述

Claudio 是一个本地运行的 PWA 个人 AI 电台。它以 Anthropic Claude API 为大脑，网易云音乐为音源，Fish Audio 为语音合成引擎，实现 **"读懂听歌习惯 → 生成 DJ 播报 → 推荐与播放音乐"** 的完整闭环。

### 核心体验

```
用户输入 "推荐一首放松的歌"
  → Claude 分析品味 + 时段 + 上下文
  → 返回 { say: "DJ播报文字", play: "歌曲名 歌手", reason: "推荐理由" }
  → TTS 合成语音 → 缓存 → PWA 自动播报
  → NCM 搜索下载 → 缓存 → PWA 自动播放
```

### v1 目标

- 聊天输入或定时触发 → AI DJ 智能推荐
- TTS 语音播报 + 音乐播放
- 自动学习用户品味，推荐权重动态演化
- 网易云数据一键导入，红心双向同步
- PWA 安装到桌面，接近原生体验

---

## 2. 技术栈

| 层面 | 技术 | 版本 |
|------|------|------|
| 运行时 | Node.js | 18+ (开发用 24.x) |
| Web 框架 | Express | 4.x |
| 实时通信 | ws (WebSocket) | 8.x |
| AI 大脑 | Anthropic Claude API (Sonnet 4.6) | `@anthropic-ai/sdk` |
| 音乐源 | NeteaseCloudMusicApi Enhanced | 4.32.0 |
| 语音合成 | Fish Audio REST API | v1 |
| 降级 TTS | 浏览器 SpeechSynthesis | — |
| 定时调度 | node-schedule | 2.x |
| 缓存 | MD5 哈希文件系统 | — |
| E2E 测试 | Playwright + Chromium | latest |
| 单元测试 | Node.js native test runner | — |

---

## 3. 架构设计

```
claudio/
├── server.js                  # 入口：Express + WebSocket + 全模块集成
├── .env                       # API Key 配置
├── modules/
│   ├── context.js             # 5 片提示词组装（系统角色+品味+时段+输入+输出格式）
│   ├── claude.js              # Anthropic SDK 调用 + JSON 解析 + 优雅降级
│   ├── ncm.js                 # 网易云 API：搜索/URL/缓存/登录/数据导入/红心同步
│   ├── tts.js                 # Fish Audio TTS + MD5 缓存
│   ├── player.js              # 播放状态管理 + 6 种学习信号 + 红心同步队列
│   └── scheduler.js           # 定时调度：07:00 规划 / 09:00 电台 / 每小时检查
├── routes/
│   └── api.js                 # 11 个 REST 端点
├── services/
│   └── fish.js                # Fish Audio REST API 封装
├── public/                    # PWA 前端（三视图 SPA）
│   ├── index.html             # Player / Profile / Settings
│   ├── app.js                 # WebSocket 客户端 + 交互逻辑
│   └── manifest.json          # PWA manifest
├── user/                      # 用户语料
│   ├── system-prompt.md       # 角色设定（固定）
│   ├── taste.json             # 动态品味权重（自动演化）
│   ├── routines.json          # 时段偏好（自动演化）
│   └── history.jsonl          # 播放历史日志
├── cache/
│   ├── tts/                   # TTS 音频缓存（MD5 命名）
│   └── music/                 # 歌曲缓存（MD5 命名）
├── tests/
│   ├── modules/               # 单元测试（9 模块）
│   ├── services/              # Fish Audio 测试
│   ├── routes/                # API 路由测试
│   ├── server.test.js         # 服务器集成测试
│   └── e2e/                   # Playwright E2E + 截图
└── docs/
    └── superpowers/
        ├── specs/              # 设计文档
        └── plans/              # 实施计划
```

### 数据流

```
用户输入 / 定时触发
  ↓
Context 模块（5 片提示词组装）
  ↓
Claude API（JSON 输出契约）
  ↓
┌──────────────────┬──────────────────┐
│  say (播报文字)    │  play (歌曲推荐)   │
│  ↓                │  ↓                │
│  TTS 合成          │  NCM 搜索          │
│  ↓                │  ↓                │
│  MD5 缓存          │  下载 + MD5 缓存   │
│  ↓                │  ↓                │
│  WebSocket say     │  WebSocket play   │
└──────────────────┴──────────────────┘
  ↓
PWA 前端：播放语音 → 播放音乐 → 收集学习信号
  ↓
Player 模块：更新 taste.json + history.jsonl
```

### WebSocket 推送协议

| type | 触发时机 | 负载 |
|------|---------|------|
| `state` | 连接时 | `{ nowPlaying, isSpeaking, queue }` |
| `play` | 歌曲就绪 | `{ song: { name, artist, url }, reason }` |
| `say` | TTS 完成 | `{ text, audioUrl }` |
| `queue` | 队列变化 | `{ songs: [{ name, artist }] }` |

---

## 4. 功能清单

### 已完成

| 模块 | 功能 | 状态 |
|------|------|------|
| **Server** | Express + WebSocket 入口，静态文件服务 | ✅ |
| **Context** | 5 片提示词组装（角色+品味+时段+输入+输出） | ✅ |
| **Claude API** | Anthropic SDK 调用，JSON 解析，错误降级 | ✅ |
| **NCM Core** | 歌曲搜索、URL 获取、下载缓存 | ✅ |
| **NCM Auth** | 二维码登录、手机号登录、Cookie 管理 | ✅ |
| **NCM Import** | 播放记录/红心/歌单导入 → 自动填充 taste/routines | ✅ |
| **NCM Like Sync** | 红心同步 + 失败重试队列 | ✅ |
| **TTS** | Fish Audio 合成 + MD5 缓存命中和回源 | ✅ |
| **TTS 降级** | Fish Audio 不可用时自动降级浏览器 SpeechSynthesis | ✅ |
| **Player** | 播放状态管理 + 6 种学习信号 | ✅ |
| **Scheduler** | 07:00 每日规划、09:00 早间电台、每小时检查 | ✅ |
| **API Routes** | 11 个 REST 端点 | ✅ |
| **PWA 前端** | Player/Profile/Settings 三视图 + 快捷短语 + 聊天 | ✅ |
| **异步 Pipeline** | 立即返回 HTTP 响应，TTS/NCM 后台执行 | ✅ |
| **E2E 测试** | Playwright 16 个测试覆盖三视图和交互 | ✅ |

### 学习信号

| 行为 | 信号强度 | 影响 |
|------|---------|------|
| 听完整首歌 | +1 | 该歌手/风格 +1，自动同步红心 |
| 手动点 ❤️ | +5 | 当前歌强正面，同步红心 |
| 手动跳过 | -1 | 该风格临时 -1 |
| 打字 "再来一首这种" | +5 | 当前歌的歌手/风格 +5 |
| 打字 "换一首" | -2 | 当前歌的风格 -2 |
| Claude 推荐被听完 | +1 | 推荐方向关联风格 +1 |
| Claude 推荐被跳过 | -1 | 该推荐方向 -1 |

权重自动 clamp 到 [0, 100]，防止极端值。

---

## 5. API 端点

| 方法 | 路径 | 说明 |
|------|------|------|
| `GET` | `/api/noc` | 当前播放状态（Now Playing Context） |
| `GET` | `/api/taste` | 品味画像 |
| `GET` | `/api/plan/today` | 今日计划 |
| `POST` | `/api/chat` | 用户聊天（异步 Pipeline） |
| `POST` | `/api/trigger` | 手动触发 DJ（异步 Pipeline） |
| `POST` | `/api/signal` | 学习信号上报 |
| `POST` | `/api/ncm/login/qr/key` | 获取二维码登录 Key |
| `POST` | `/api/ncm/login/qr/create` | 生成二维码 |
| `POST` | `/api/ncm/login/qr/check` | 轮询扫码状态 |
| `POST` | `/api/ncm/login/cellphone` | 手机号登录 |
| `POST` | `/api/ncm/import` | 导入网易云数据 |

### Claude 输出契约

```json
{
  "say": "DJ 要说的话（必填）",
  "play": "推荐歌曲名 + 歌手（可选）",
  "reason": "推荐理由（必填）",
  "sequence": ["歌名 歌手", "歌名 歌手"]
}
```

---

## 6. 测试报告

**总计：68 tests，0 failures**

| 模块 | 测试数 | 类型 | 覆盖要点 |
|------|--------|------|---------|
| Server | 3 | 集成 | HTTP 响应、PWA 静态文件、WebSocket |
| Fish Audio | 2 | 单元 | TTS Buffer、错误处理 |
| TTS | 4 | 单元 | 缓存命中/回源、MD5 稳定性、Fish Audio 降级 |
| NCM Core | 4 | 单元 | 搜索、URL、错误处理、MD5 |
| NCM Auth | 7 | 单元 | 二维码 Key/创建/轮询、登录、导入、红心、Cookie |
| Context | 5 | 单元 | 5 片组装、无输入模式、时段、输出格式 |
| Claude | 4 | 单元 | JSON 解析、错误降级、未配置降级、字段完整性 |
| Player | 11 | 单元 | 权重更新、历史记录、6 种信号、权重 clamp |
| Scheduler | 4 | 单元 | 任务注册、回调、元数据、重新初始化 |
| API Routes | 8 | 集成 | 所有 GET/POST 端点、参数校验、降级 |
| **E2E** | **16** | **E2E** | 三视图切换、聊天输入、快捷短语、连接状态、PWA 元标签 |

### E2E 测试详情

| # | 测试 | 结果 |
|---|------|------|
| 1 | 页面加载标题 "Claudio" | ✅ |
| 2 | 3 个 Tab 按钮 | ✅ |
| 3 | Player 视图默认激活 | ✅ |
| 4 | 切换到 Profile 视图 | ✅ |
| 5 | 切换到 Settings 视图 | ✅ |
| 6 | 切回 Player 视图 | ✅ |
| 7 | 输入框可输入文字 | ✅ |
| 8 | 快捷短语按钮存在（≥3） | ✅ |
| 9 | 发送按钮可见 | ✅ |
| 10 | 播放控件存在（≥3） | ✅ |
| 11 | 专辑封面占位正常 | ✅ |
| 12 | manifest 链接正确 | ✅ |
| 13 | theme-color meta 正确 | ✅ |
| 14 | 发送聊天触发 API 响应（<3s） | ✅ |
| 15 | 快捷短语点击发送 | ✅ |
| 16 | WebSocket 连接状态显示 | ✅ |

---

## 7. 部署方式

### 前提条件

- Node.js 18+
- NeteaseCloudMusicApi Enhanced 运行在 `localhost:3000`
- Anthropic API Key
- Fish Audio API Key（可选，无 Key 时降级为浏览器 TTS）

### 步骤

```bash
# 1. 克隆项目
git clone <repo-url> claudio
cd claudio

# 2. 安装依赖
npm install

# 3. 配置 API Key
cp .env.example .env
# 编辑 .env 填入真实 Key：
#   ANTHROPIC_API_KEY=sk-ant-...
#   FISH_AUDIO_API_KEY=...
#   NCM_API_BASE=http://localhost:3000

# 4. 启动网易云 API（另一个终端）
git clone https://github.com/NeteaseCloudMusicApiEnhanced/api-enhanced.git ncm-api
cd ncm-api && npm install && PORT=3000 node app.js

# 5. 启动 Claudio
node server.js
# 服务运行在 http://localhost:8080
```

### 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `ANTHROPIC_API_KEY` | `sk-ant-xxx` | Anthropic API Key |
| `FISH_AUDIO_API_KEY` | `xxx` | Fish Audio API Key |
| `NCM_API_BASE` | `http://localhost:3000` | 网易云 API 地址 |
| `PORT` | `8080` | Claudio 服务端口 |

---

## 8. 提示词结构（5 片）

每次调用 Claude API 前，Context 模块自动组装：

| 片段 | 内容 | 来源 |
|------|------|------|
| ① 角色设定 | "你是 Claudio，懂我品味的 DJ..." | `user/system-prompt.md`（固定） |
| ② 用户品味 | 歌手权重 Top 10 + 风格偏好 Top 5 | `taste.json`（自动演化） |
| ③ 时段上下文 | 星期几、早/午/晚/深夜、时段偏好 | `routines.json`（自动演化） |
| ④ 用户输入 | 打字内容（定时触发时为空） | 请求参数 |
| ⑤ 输出指令 | JSON 格式要求 + 示例 | 硬编码 |

---

## 9. 前端 PWA

一个 SPA 页面，底部 3 个 Tab：

- **Player**（默认）：专辑封面 + 进度条 + 播报文字 + 播放控制 + ❤️ + 快捷短语 + 聊天输入
- **Profile**：品味标签云（歌手/风格权重）+ 最近播放
- **Settings**：API Key 配置 + 定时开关 + 网易云数据导入（二维码登录）

支持 `display: standalone`，可添加到手机/桌面主屏幕。

---

## 10. 已知限制

| 限制 | 说明 | 计划 |
|------|------|------|
| 无天气/日历 | Context 缺少环境信息 | v2 补全 |
| 无 UPnP | 无法推送到音响 | v2 补全 |
| 单用户 | taste.json 全局共享 | v2 支持多 Profile |
| 无 Prompt Caching | 每次 Claude 调用全量发送 | 后续优化 |
| Fish Audio 余额分离 | 网页积分 ≠ API 余额，需单独充值 | 文档提示 |
| 网易云 API 需单独部署 | 依赖 NCM API Enhanced 服务 | Docker Compose 一键部署待做 |
| node-schedule 保持进程 | 测试完成后进程不自动退出 | 已知，不影响生产 |

---

## 11. 性能优化

| 指标 | 优化前 | 优化后 |
|------|--------|--------|
| `/api/chat` 响应时间 | 15-30 秒（串行） | 3-5 秒（异步） |
| TTS 缓存命中 | 0ms（回源 3-5s） | <1ms |
| 歌曲缓存命中 | 0ms（下载 5-15s） | <1ms |
| 重复文本不合成 | 每次合成 | MD5 命中直接返回 |

异步 Pipeline 实现：HTTP 立即返回 Claude 结果 → TTS/NCM 后台执行 → WebSocket 推送结果。

---

## 12. 运行测试

```bash
# 全部单元测试
node --test tests/modules/*.test.js tests/services/*.test.js tests/routes/*.test.js

# 服务器集成测试
node --test tests/server.test.js

# E2E 测试（需要服务器运行）
TEST_URL=http://localhost:8080 node --test tests/e2e/pwa.test.js

# E2E 截图
node tests/e2e/screenshot.js
```

---

## 附录 A：Git 提交历史

```
756988b test: E2E Playwright tests — 16 tests
b47e004 perf: async pipeline — return immediately
5b43474 feat: PWA frontend — Player/Profile/Settings
3b05063 feat: integrate all modules into server.js
f30027e feat: cron scheduler (07:00/09:00/hourly)
faab5db feat: API routes — chat, import, login, signals
0d29f27 feat: playback state + learning signals
2c596f8 feat: Claude API via Anthropic SDK
4ab4b98 feat: 5-piece prompt assembly
4d892da feat: NCM login, data import, like sync
ec6d70f feat: NCM API wrapper (search + URL + cache)
1e7daad fix: TTS input validation, async mkdir
9458e47 feat: TTS synthesis with MD5 cache
c48c900 feat: Fish Audio REST API wrapper
afba1e4 feat: Express + WebSocket entry point
712bd55 feat: project skeleton
```

## 附录 B：设计文档索引

- 设计文档：`docs/superpowers/specs/2026-05-14-claudio-v1-design.md`
- 实施计划：`docs/superpowers/plans/2026-05-14-claudio-v1-plan.md`
- 会话状态：`.session-status.md`
