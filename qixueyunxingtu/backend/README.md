# 舌象接口 VPS 部署

后端使用 Node.js 22 或以上，监听 `127.0.0.1:8127`。生产入口为
`https://playground-api.guopanqi.dynv6.net/api/tongue`。网页继续通过
GitHub Pages 发布。

1. 将本目录的 `*.mjs` 安装到 VPS 的 `/opt/playground-tongue/`，文件归 root 所有并允许服务用户读取。确认 `/usr/bin/node` 指向受支持的 Node.js。
2. 以 root 创建 `/etc/playground-tongue.env` 并设权限为 0600。写入 `DASHSCOPE_API_KEY`，可选填 `QWEN_MODEL=qwen3-vl-plus` 和逗号分隔的 `ALLOWED_ORIGINS`。默认允许 `https://guopanqi.github.io`。
3. 将 `deploy/playground-tongue.service` 安装到 `/etc/systemd/system/`。执行 `sudo systemctl daemon-reload` 和 `sudo systemctl enable --now playground-tongue`。检查 `curl -f http://127.0.0.1:8127/healthz`。
4. 确认 DNS 指向 VPS。现有 Nginx 的公网 443 由 `stream` 按 SNI 分流。先只包含 `deploy/nginx.conf` 中监听 80 的站点，创建 `/var/www/playground-acme` 并测试、重载 Nginx。执行 `sudo certbot certonly --webroot -w /var/www/playground-acme -d playground-api.guopanqi.dynv6.net` 签发证书。
5. 在 Nginx 的 `http` 块包含完整站点配置，在现有 `stream` 的 SNI 映射中添加 `playground-api.guopanqi.dynv6.net 127.0.0.1:18087;`。执行 `sudo nginx -t` 和 `sudo systemctl reload nginx`。
6. 通过公网 HTTPS 检查 `/healthz`、带 GitHub Pages Origin 的 `OPTIONS /api/tongue` 和一次真实图片上传。确认成功后再发布网页变更。

`/healthz` 检查后端是否已配置密钥。实际调用百炼的结果以图片上传测试为准。Node.js 同时最多处理四次上传。
