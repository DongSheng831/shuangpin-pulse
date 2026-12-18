# 双拼诊所 · Shuangpin Pulse

> 面向所有人的公开双拼诊断与 AI 靶向训练 Web 应用 —— 日式极简黑白杂志美学 · 零编码幻觉 · Local-First

## 核心特性

- **5 大双拼方案通用**：自然码、小鹤双拼、微软双拼（含 `;` 27 键）、搜狗双拼（含 `;` 27 键）、智能 ABC，支持 3 秒免登录选方案与随时热切换。
- **零编码幻觉**：所有语境拼音、带声调拼音、多音字全读音与双拼 2 键映射 100% 由本地 `pinyin-pro` + `SchemeRegistry` 确定性计算，配备 400+ 全音节自动化单测。
- **7 维病根精准归因 + 声旁家族**：严格区分「语音基础问题（前后鼻音、平翘舌、n/l & f/h）」与「指法/键位问题（邻键手滑、方案盲区、抢跑倒序、全拼习惯干扰）」。
- **唯一「小学语文老师」纠音**：纯浏览器原生 `window.speechSynthesis` 零代理直连（硬过滤 Google 在线音，优先微软 Xiaoxiao/Xiaoyi Natural 神经网络女声与苹果 Tingting 等本地女声），分两遍自然停顿朗读，零网络报错、零延迟。
- **透明 3 步 AI 靶向特训**：BYOK 自带 Key → 站长免费体验代理（按账号 / IP 每日 3 次限流）→ 极简弹窗引导（填入 Key 或一键复制 7 维弱点 Prompt）。
- **Guest-First + 可选 Supabase 云同步**：游客数据全量保存在本地 `IndexedDB`，支持 JSON 备份与 3:4 日系杂志体检海报导出；登录后无感幂等合并上云。

---

## 本地开发与验证

```bash
npm install
npm run dev       # 启动开发服务器
npm run test      # 运行 Vitest 全量单元测试（400+ 音节、多音字、诊断、SRS、合并、AI 路由）
npm run typecheck # TypeScript 类型检查
npm run build     # 生产构建（含 PWA Service Worker）
```

---

## 一键部署到 Vercel（推荐）

1. 将本仓库推送至 GitHub，在 [Vercel](https://vercel.com) 导入项目（Framework Preset 自动识别为 `Vite`）。
2. （可选）开启 Supabase 6 位邮箱验证码登录与云同步：
   - 在 Supabase 创建项目后，打开 **SQL Editor**，粘贴并执行本仓库的 [`supabase/schema.sql`](supabase/schema.sql)（含严格 RLS 读写删保护与原子配额函数）。
   - **开启 6 位数字 Email OTP 模板**：进入 Supabase **Authentication → Email Templates → Magic Link**，将邮件正文改为输出 `{{ .Token }}`（6 位数字验证码）而非点击链接，确保用户在 QQ 邮箱 / 微信内置浏览器中也能直接输入验证码登录不丢态。
   - **配置自定义 SMTP（强烈推荐适配 QQ / 163 / 126 邮箱）**：Supabase 默认发信通道有频次限制且易被国内邮箱拦截，建议在 **Project Settings → Auth → SMTP Settings** 接入 Resend / 阿里云邮件推送 / 163 SMTP。
3. **绑定自定义域名（保障国内直连）**：Vercel 默认 `*.vercel.app` 域名在中国大陆部分网络环境下访问受限，建议在 Vercel **Project Settings → Domains** 绑定自己的域名并配置 CNAME 解析。
4. 在 Vercel Project Settings → **Environment Variables** 中按需填入环境变量（完整清单见 [`.env.example`](.env.example)）：

| 变量名 | 作用域 | 说明 |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | 前端 (可选) | Supabase 项目 URL |
| `VITE_SUPABASE_ANON_KEY` | 前端 (可选) | Supabase `anon` 公钥 |
| `AI_API_KEY` | 服务端 (可选) | 站长免费体验代理上游 API Key（如 DeepSeek） |
| `AI_API_BASE_URL` | 服务端 (可选) | 上游 OpenAI 兼容地址，默认 `https://api.deepseek.com/v1` |
| `AI_MODEL` | 服务端 (可选) | 模型名，默认 `deepseek-chat` |
| `AI_DAILY_LIMIT` | 服务端 (可选) | 每日免费体验次数上限，默认 `3` |
| `QUOTA_HASH_SALT` | 服务端 (推荐) | 游客 IP SHA-256 哈希盐值（任意随机字符串） |
| `SUPABASE_URL` | 服务端 (推荐) | 同 `VITE_SUPABASE_URL`，用于服务端校验 JWT 与扣减配额 |
| `SUPABASE_ANON_KEY` | 服务端 (推荐) | 同 `VITE_SUPABASE_ANON_KEY`，用于校验登录用户 JWT |
| `SUPABASE_SERVICE_ROLE_KEY` | 服务端 (推荐) | Supabase `service_role` 私钥（仅服务端调用 `consume_ai_quota` RPC，防游客刷新/无痕刷额度） |
| `AZURE_SPEECH_KEY` | 服务端 (可选) | Azure Speech 密钥，启用 `zh-CN-XiaoxiaoNeural` 温和女声 |
| `AZURE_SPEECH_REGION` | 服务端 (可选) | Azure Speech 区域（如 `eastasia`） |
| `TTS_VOICE` | 服务端 (可选) | 默认 `zh-CN-XiaoxiaoNeural` |

> 若暂不配置任何环境变量，项目仍可在 Vercel 上作为**纯本地模式 + BYOK / 复制 Prompt + 浏览器中文女声**完整运行。

---

## 开源致谢

- 真实机械键盘实录音频采样切片改编自 [Mechvibes](https://github.com/hainguyents13/mechvibes)（CC BY 4.0，Keyboard sounds from Mechvibes）。
