<div align="center">

# 双拼诊所 · Shuangpin Pulse

**告别盲目刷词，用确定性病根归因、击键动力学与 AI 靶向训练攻克双拼卡壳**

简体中文 | [English](./README_EN.md)

[![在线测试](https://img.shields.io/badge/公网在线测试-shuangpinpulse.cc-111111?style=flat-square)](https://shuangpinpulse.cc)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-111111?style=flat-square)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React_18_+_Vite_5-111111?style=flat-square)](https://vitejs.dev/)
[![PWA](https://img.shields.io/badge/PWA-Offline_Ready-111111?style=flat-square)](https://shuangpinpulse.cc)

**无需部署，打开浏览器即可直接在线测试体验 → [https://shuangpinpulse.cc](https://shuangpinpulse.cc)**

[在线测试](#在线测试) · [核心功能](#核心功能) · [使用说明](#使用说明) · [本地开发与运行](#本地开发与运行) · [问题反馈](#问题反馈)

<br />

![双拼诊所主界面](./docs/screenshots/home.png)

</div>

---

## 在线测试

直接访问 **[https://shuangpinpulse.cc](https://shuangpinpulse.cc)** 即可开始练习：

- **免登录、无广告**：游客所有练习记录、9 维诊断画像与错字记忆均保存在当前浏览器 `IndexedDB` 中，支持 JSON 导出/导入与 3:4 体检长图导出。
- **零编码幻觉**：所有语境拼音、多音字读音与双拼两键映射均由本地 `pinyin-pro` 与方案注册表确定性计算，绝不依赖大模型生成拼音。

---

## 核心功能

### 1. V3 习惯诊断与 4 级无感 AI 路由

- **两段式 IKI 击键动力学**：分别记录每个汉字的 `startLatency`（上字完成 → 首键按下）与 `intraLatency`（第 1 键 → 第 2 键），自动归类为「反应犹豫型」「指法生疏型」或「节奏均衡型」。
- **4 大类 · 9 种错误根因 + 时间/连对衰减**：
  - **语音基础**：前后鼻音混淆（`in/ing`、`en/eng`、`an/ang`）、平翘舌混淆（`z/zh`、`c/ch`、`s/sh`）、`n/l & f/h` 混淆。
  - **映射记忆**：当前方案韵母盲区、零声母规则遗忘。
  - **习惯迁移**：全拼习惯干扰、跨方案键位干扰。
  - **物理操作**：QWERTY 物理坐标邻键误触、抢键倒序/顺拐。
  - 引入 7 天半衰期时间衰减与连对衰减，已改掉的老毛病权重自动下降。
- **上下文多音字消歧**：对高频词组（如「银行/行走」「重量/重复」「会计/会议」「出差/差别」）锁定语境主读音，同时对合法多音字读音保持宽容通融。
- **4 级无感 AI 诊断路由**：完赛后自动生成结构化诊断处方与 80–120 字靶向短文：
  1. **L1 · 自带 Key（BYOK）**：支持 Google Gemini 与 OpenAI 兼容接口（DeepSeek / 硅基流动 / Kimi / OpenAI 等），Key 仅存浏览器 `localStorage`，直连上游不经过项目服务器。
  2. **L2 · 站点体验代理（`/api/ai-diagnose`）**：未配置 Key 或额度用尽时接口优雅返回 HTTP `200` 并无感降级，不在控制台产生报错。
  3. **L3 · 纯本地加强弱点算法**：100% 离线可用，按 9 维权重与 IKI 画像动态组卷。
  4. **L4 · 免 Key 桥接**：支持一键复制结构化问诊 Prompt，并支持直接粘贴外部 AI 返回的完整 JSON 或纯中文短文智能解析回填开练。

![9 维病根深度诊断面板](./docs/screenshots/diagnosis.png)

### 2. 60 秒临床压测 & Weekly Index 周度稳健榜

- **首键触发 60 秒倒计时**：实时统计 WPM、准确率与击键间隔遥测（`mean_iki`、`std_iki`、`min_iki`、`sample_count`、`blur_count`）。
- **准确率硬门槛 ≥ 90.00%**：服务端执行 `58–75` 秒计时与 `std_iki` 节律校验。
- **游客匿名锁分 + 15 分钟认领**：未登录游客首键自动匿名锁分，达标后 15 分钟内通过邮箱验证码登录（兼容 6 位/8 位数字验证码及跨标签页直登）即可认领上榜；榜单与顶栏仅展示 2–16 字自定义代号，全站不公开邮箱。

![60 秒临床压测界面](./docs/screenshots/clinical.png)

### 3. 多双拼方案、本地真实采样音效与原生纠错朗读

- **5 大内置双拼方案**：`自然码`（26 键）、`小鹤双拼`（26 键）、`微软双拼`（含 `;` 27 键）、`搜狗双拼`（含 `;` 27 键）、`智能 ABC`（26 键）。
- **Web Audio 真实采样机械键盘音**：提供 **麻将音** / **青轴** / **茶轴** / **静音** 4 档循环切换，包含按下与回弹切片、微随机音高抖动与按键立体声像。
- **纯原生 `window.speechSynthesis` 纠错朗读**：零 `/api/tts` 网络请求，过滤 Google 在线音色，优先选择微软 `Xiaoxiao / Xiaoyi Natural` 与系统本地女声分两遍停顿朗读，并支持 iOS Safari / 微信首次交互同步解锁。
- **全端与双主题适配**：支持桌面物理键盘与手机原生 26 键（`visualViewport` 软键盘高度适配），提供「白刊 / 墨刊」浅深色切换、综合摸底文章目录抽屉与 PWA 离线缓存。

---

## 使用说明

### 1. 快捷键速查表

| 快捷键 | 功能说明 |
| --- | --- |
| `Alt + H` | 切换键位提示模式（关闭 / 仅当前字 / 全显） |
| `Alt + V` | 用普通话重读两遍当前字或上一个错字 |
| `Alt + S` | 循环切换机械键盘音效（麻将音 / 青轴 / 茶轴 / 静音） |
| `Alt + N` | 轮换下一篇不重复短文（60s 压测模式下重新生成语料） |
| `Alt + R` | 重练当前短文 |
| `Backspace` | 清除当前字已输入的第 1 键缓冲 |
| `Esc` | 关闭当前打开的弹窗、文章目录或抽屉 |

### 2. 参与 60s 周度稳健榜

1. 在顶部导航点击 **「60s 压测」** 并确认当前双拼方案。
2. 按下第一个有效按键启动 60 秒倒计时，完成压测且准确率 **≥ 90.00%**。
3. 在结算弹窗点击 **「登录认领本周第 X 名」**（或 **「登录并写入本周稳健榜」**），输入邮箱与 6 位或 8 位数字验证码，设置 2–16 字自定义代号即可入榜（可通过顶部 **「周榜」** 查看或开关「隐藏我的上榜记录」）。

### 3. 配置自带 AI API（BYOK）

1. 在顶栏点击 **「靶向特训」** 或在完赛诊断卡片点击 **「API 设置」**。
2. 选择 `Google Gemini API` 或 `OpenAI 兼容` 接口，填入 `Base URL`、`模型名称` 与 `API Key`。
3. 配置仅保存在当前浏览器 `localStorage` 中，前端直接请求对应接口，不经过项目方服务器中转或存储。

---

## 本地开发与运行

### 环境要求

- **Node.js**：`18+`（推荐 `20 LTS`）
- **Supabase**：**可选**。不配置任何环境变量也能完整运行本地打字、9 维诊断、本地 L3 靶向组卷与 `IndexedDB` 存储。

### 运行步骤

```bash
# 1. 克隆仓库
git clone https://github.com/DongSheng831/shuangpin-pulse.git
cd shuangpin-pulse

# 2. 安装依赖
npm install

# 3. 复制环境变量模板（纯本地模式可跳过填写）
cp .env.example .env.local

# 4. 启动开发服务器
npm run dev
```

### 校验与构建命令

```bash
npm test          # 运行 Vitest 单元测试（全音节、多音字、V3 诊断、AI 路由、周榜逻辑等）
npm run typecheck # 运行 TypeScript 类型检查 (tsc --noEmit)
npm run build     # 生成生产构建产物 (tsc -b && vite build -> dist/)
```

### 可选：Supabase 数据库迁移顺序

如需在自托管环境中开启邮箱验证码登录、云端档案合并与 60s 周度稳健榜，请按以下顺序在 Supabase **SQL Editor** 中执行：

1. [`supabase/schema.sql`](./supabase/schema.sql)（创建 `shuangpin_archives`、`ai_daily_quota` 与 `consume_ai_quota` RPC）。
2. 周度稳健榜基础表与 RPC（`leaderboard_profiles`、`clinical_sessions`、`v_weekly_steadiness_board`、`start_clinical_session`、`submit_clinical_session`）。
3. [`supabase/migrations/20261219_guest_clinical_claim.sql`](./supabase/migrations/20261219_guest_clinical_claim.sql)（创建游客匿名锁分表 `guest_clinical_sessions` 与认领 RPC）。

### 环境变量与部署

- 所有前端与 Serverless 函数读取的环境变量说明见 [`.env.example`](./.env.example)（前端读取 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`；服务端读取 `AI_API_KEY`、`AI_BASE_URL`、`AI_MODEL`、`AI_DAILY_LIMIT`、`QUOTA_HASH_SALT`、`SUPABASE_URL`、`SUPABASE_ANON_KEY`、`SUPABASE_SERVICE_ROLE_KEY`）。
- 支持直接导入 **Vercel**（`api/`）或 **Cloudflare Pages**（`functions/`）部署：`Build Command` 填 `npm run build`，`Output Directory` 填 `dist`。

---

## 问题反馈

- **QQ**：`3143721662`
- **邮箱**：[Risingsun831@163.com](mailto:Risingsun831@163.com)
- **Issues**：[https://github.com/DongSheng831/shuangpin-pulse/issues](https://github.com/DongSheng831/shuangpin-pulse/issues)
- **致谢**：机械键盘实录音频切片改编自 [Mechvibes](https://github.com/hainguyents13/mechvibes)（CC BY 4.0）。
