#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

echo "1/3 检查 Cloudflare 登录状态..."
if ! npx --yes wrangler whoami >/dev/null 2>&1; then
  echo "未检测到 Cloudflare 登录状态，正在打开登录..."
  npx --yes wrangler login
fi

echo "2/3 配置阿里云百炼 DASHSCOPE_API_KEY（如已配置可直接 Ctrl+C 或留空跳过？不，这里按需写入）..."
read -r -p "请输入你的 DASHSCOPE_API_KEY (sk-xxx，如之前已配置过请直接回车跳过): " API_KEY
if [[ -n "${API_KEY}" ]]; then
  printf "%s" "${API_KEY}" | npx --yes wrangler secret put DASHSCOPE_API_KEY
fi

echo "3/3 部署 Cloudflare Worker..."
npx --yes wrangler deploy

echo ""
echo "部署完成！把上方输出的 https://xxx.workers.dev 地址复制到网页「舌诊」弹窗里即可使用。"
