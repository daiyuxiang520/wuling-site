# 五菱车控官网（wuling-site）

公开静态站点仓库，通过 Cloudflare Worker（`wuling-router`）分发到 https://wulingchekong.ccwu.cc/ 。

## 目录说明

- `index.html` / `ios.html`：安卓与 iOS 下载页（动态读取同源 `update.json` / `update-beta.json` / `ios-update.json`）。
- `cars.html` / `install.html` / `faq.html` / `changelog.html` / `privacy.html`：说明与隐私页面。
- `skin-api.html`：外观皮肤格式扩展说明（`noindex`，不收录于 sitemap）。
- `site-v5.css` / `site.js`：主样式与公共脚本。
- `worker.js`：Cloudflare Worker 路由源码副本（实际生效版本通过 Cloudflare API 部署）。
- `_headers`：静态托管（Pages）兜底安全响应头。

## 分发源

- 安卓 APK：`gitee.com/daiyuxiang520/geren-update` Releases 主源，GitHub `wuling-site` Release 备用源。
- iOS IPA：未签名原包，需自签安装；清单见 `ios-update.json`。

## 安全说明

- 下载链接仅允许 `https://gitee.com/daiyuxiang520/` 与 `https://github.com/daiyuxiang520/` 前缀。
- 下载页不加载第三方 51.la 统计脚本；全站经 Cloudflare 代理并配置防点击劫持响应头。
