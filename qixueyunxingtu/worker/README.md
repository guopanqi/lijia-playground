# 气血运行图 · 舌诊 Cloudflare Worker 部署指南

这个 Worker 用于转发前端拍下的舌象照片到阿里云百炼（通义千问 `qwen-vl-max`），避免把 `DASHSCOPE_API_KEY` 暴露在前端网页里。

## 1. 准备阿里云百炼 API Key
1. 登录 [阿里云百炼控制台](https://bailian.console.aliyun.com/)。
2. 在「API-KEY 管理」中创建一个新的 API Key（`sk-xxxx`）。

## 2. 部署到 Cloudflare Workers（两种方式任选）

### 方式 A：网页控制台直接粘贴（无需本地装工具）
1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages** → **Create** → **Create Worker**。
2. 起名例如 `qixue-tongue-worker`，点 **Deploy**，然后点 **Edit code**。
3. 把本目录下的 `worker.js` 全选粘贴覆盖，点右上角 **Deploy**。
4. 进入该 Worker 的 **Settings → Variables and Secrets** → 点 **Add**：
   - Type 选 **Secret**
   - Variable name 填 `DASHSCOPE_API_KEY`
   - Value 填你的 `sk-xxxx`
   - 保存并重新 Deploy。
5. 复制 Worker 的访问地址（例如 `https://qixue-tongue-worker.你的子域.workers.dev`）。

### 方式 B：命令行 Wrangler 部署
```bash
cd qixueyunxingtu/worker
npx wrangler login
npx wrangler secret put DASHSCOPE_API_KEY
npx wrangler deploy
```

## 3. 绑定到《气血运行图》网页
- 打开网页点击底部 **`舌诊`** → 在弹窗里填入你的 Worker 地址（会自动保存在浏览器本地）；
- 或者直接修改 `qixueyunxingtu/index.html` 里的 `DEFAULT_WORKER_URL`，提交推送后所有人打开即可直接使用。
