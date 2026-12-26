# Playground

单网页交互实验集合，通过 GitHub Pages 发布。

## 项目列表

- [气血 · 健康账本](./health-bank/) — 语音、文字和拍照记账，按日、周、月回看气血变化。
- [气血运行图](./qixueyunxingtu/) — Three.js 粒子人体可视化：气血充盈、水少火浮、脾升胃降、任督小周天。
- [健身搭子](./jianshendazi/) — MOSS-Live 全双工语音教练与 3D 深蹲跟练与手机视觉计次。

- [树荫下的一杯茶](./tea-study/) — 选药、泡茶、窗边自习的手绘 3D 场景，支持手机横向体验。

舌象分析和账本录入共用 [Playground API](./backend/README.md)。

## 健康账本记录迁移

在原浏览器打开[原账本](https://qixue.guopanqi.dynv6.net/?legacy=1#ledger)，进入「察 → 本机账本备份 → 导出备份」。
再到[新版账本](https://guopanqi.github.io/lijia-playground/health-bank/#ledger)同一位置导入。
按记录 ID 去重，保留已有记录。两个网址独立保存，数据不会自动同步。旧域名默认跳转至新版；仅使用 `?legacy=1` 进入旧域名导出历史记录。今后以 Playground 版本为准。备份为明文，请妥善保管。
