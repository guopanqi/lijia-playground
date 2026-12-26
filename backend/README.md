# Playground API

气血运行图与健康账本共用 Node.js 服务，监听 `127.0.0.1:8128`。生产 API 使用
`https://playground-api.guopanqi.dynv6.net`。Pages 从 main 根目录发布，排除 backend。
健康账本源自 qixue-health-bank 的 main（a88f863），浏览器与服务端共用 health-bank 下的录入规则。

| 路径 | 用途 |
| --- | --- |
| GET /healthz | 密钥配置检查 |
| POST /api/summary | 根据当天五维记录生成今日小结，使用独立提示词 |
| POST /api/tongue | 舌象分析 |
| GET /api/intake/status | 录入服务状态 |
| POST /api/intake 和 /api/intake/photo | 文字和照片成卡 |
| WSS /api/intake/stream | 实时转写 |

## 部署

使用 Node.js 22.9+，在 backend 运行 `npm ci && npm test`。服务读取仅 root 可读的
`/etc/playground-api.env`，其中设置 DASHSCOPE_API_KEY，可选 DASHSCOPE_WORKSPACE_ID、
DASHSCOPE_ASR_MODEL、DASHSCOPE_TEXT_MODEL、DASHSCOPE_VISION_MODEL、QWEN_MODEL。
ALLOWED_ORIGINS 默认允许 Pages 和旧账本域名。来源检查不提供身份认证。

首次安装将 deploy/playground-api.service 放入 /etc/systemd/system，执行 daemon-reload。
将 nginx.conf、routes.inc 安装到 /etc/nginx/playground-api，在 http 块定义
$connection_upgrade 后引入 nginx.conf。保留现有 TLS 证书和 SNI 映射（API 18087、旧域名 18086）。
更新配置先执行 nginx -t。首次发布成功后启用 playground-api 服务。

从仓库根目录发布已提交版本，VPS 变量为 SSH 主机别名。发布脚本在远端安装依赖、测试、
切换 current 并验证本机端口。配置文件变更需单独同步。

```sh
ssh "$VPS" 'install -m 700 /dev/stdin /opt/playground-api-release' < backend/deploy/release.sh
git archive --format=tar.gz HEAD backend health-bank | ssh "$VPS" /opt/playground-api-release
```

上线后检查 Pages 来源的 OPTIONS、文字成卡、照片、语音和舌象请求。旧域名由 Nginx 默认跳转至 Playground Pages 健康账本。仅 `?legacy=1` 继续提供同一版本静态文件，用于旧域名 localStorage 备份迁移。回退时将 /opt/playground-api/current 原子切回上一个 releases 目录，
重启 playground-api 并复查公网入口。
