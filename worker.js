// 五菱车控 · 官网 Cloudflare Worker
//
// 职责：把 wulingchekong.ccwu.cc 的请求分发给静态源（GitHub raw / jsDelivr），并修正上游响应头。
// 2027-01-01（官网审查 C3 修复）：
//   ① 安全响应头：补回上游剥离的防点击劫持（X-Frame-Options / frame-ancestors 'none'），
//      补 nosniff / Referrer-Policy / Permissions-Policy / HSTS。
//      HTTP 级 CSP 只写 frame-ancestors（与页面自身 meta CSP 叠加但不影响脚本/图片加载）。
//   ② NO_CACHE：只按 pathname 匹配（忽略 ?t= 查询串），覆盖 update / manifest / releases(-v2) /
//      ios-update / ios-changelog 全部清单，统一 no-store 且只走 raw 权威源。
//   ③ 内部文件拦截：worker.js / gen_og.py / README.md / *.bak / 隐藏文件直接 404。
//   ④ 不再把访客原始请求头原样透传给上游。

const CN  = "https://raw.githubusercontent.com/daiyuxiang520/wuling-site/main";
const OV  = "https://cdn.jsdelivr.net/gh/daiyuxiang520/wuling-site@main";
const OS2 = "https://raw.githubusercontent.com/daiyuxiang520/wuling-site/main";

const MIME = {
  html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8",
  css: "text/css; charset=utf-8", js: "application/javascript; charset=utf-8",
  json: "application/json; charset=utf-8", txt: "text/plain; charset=utf-8",
  xml: "application/xml; charset=utf-8",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  svg: "image/svg+xml", webp: "image/webp", ico: "image/x-icon",
  woff2: "font/woff2", webmanifest: "application/manifest+json",
};

// 按 pathname（不含查询串）匹配：任何以 ?t= 破缓存的清单请求同样命中 no-store
const NO_CACHE = [
  /^\/update[^/]*\.json$/i,
  /^\/manifest[^/]*\.json$/i,
  /^\/releases[^/]*\.json$/i,
  /^\/ios-(?:update|changelog)\.json$/i,
];

const STATIC_TTL = 2592000; // 静态资源边缘缓存 30 天
const HTML_TTL = 60;        // HTML 边缘缓存 60 秒（浏览器端 max-age=0 + must-revalidate）

const pathnameOf = (u) => (u.pathname === "/" ? "/index.html" : u.pathname);
const extOf = (p) => p.split("?")[0].split("/").pop().split(".").pop().toLowerCase();
const isNoCache = (pathname) => NO_CACHE.some((re) => re.test(pathname));
const isStatic = (p) => ["png", "jpg", "jpeg", "gif", "svg", "webp", "ico", "woff2"].includes(extOf(p));

// 不在官网公开分发的仓库内部文件（源码本在公开仓，但不应作为站点资源下发）
const PRIVATE_PATH = /^\/(?:worker\.js|gen_og\.py|README\.md|_headers)$/i;

const STRIP_HEADERS = [
  "content-security-policy",
  "content-security-policy-report-only",
  "x-frame-options",
  "cross-origin-resource-policy",
  "cross-origin-opener-policy",
  "cross-origin-embedder-policy",
  "x-cache", "x-cache-hits", "x-served-by", "x-timer", "via", "source-age",
  "age", "expires",
  "content-length", "content-encoding", "transfer-encoding",
  "content-disposition",
];

function fix(r, p) {
  const h = new Headers(r.headers);
  for (const k of STRIP_HEADERS) h.delete(k);
  const e = extOf(p);
  if (MIME[e]) h.set("content-type", MIME[e]);
  h.delete("access-control-allow-origin");

  // 安全响应头（与页面 meta CSP 叠加时互不冲突）
  h.set("x-frame-options", "DENY");
  h.set("content-security-policy", "frame-ancestors 'none'");
  h.set("x-content-type-options", "nosniff");
  h.set("strict-transport-security", "max-age=31536000");
  h.set("referrer-policy", "strict-origin-when-cross-origin");
  h.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
  return new Response(r.body, { status: r.status, headers: h });
}

function plain(status, text) {
  return new Response(text, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
    },
  });
}

export default {
  async fetch(req) {
    const u = new URL(req.url);
    const pathname = pathnameOf(u);
    const isCN = !!(req.cf && req.cf.country === "CN");

    // 内部文件 / 隐藏文件 / 备份文件一律 404
    if (
      PRIVATE_PATH.test(pathname) ||
      /\.bak$/i.test(pathname) ||
      pathname.split("/").some((seg) => seg.startsWith(".") && seg !== ".well-known" && seg !== ".nojekyll")
    ) {
      return plain(404, "Not Found\n");
    }

    // 上游请求不带访客 Cookie / Authorization 等头
    const o = { headers: { "Accept": "*/*" } };
    const pUpstream = pathname; // 不带 ?t= 破缓存参数，保证命中上游一致缓存

    // ---- ① 版本清单：权威源 + 绝不缓存 ----
    if (isNoCache(pathname)) {
      let out;
      try {
        out = fix(await fetch(CN + pUpstream, { ...o, cf: { cacheTtl: 0, cacheEverything: false } }), pathname);
        if (!out.ok) out = fix(await fetch(OS2 + pUpstream, o), pathname);
      } catch (e) {
        out = fix(await fetch(OS2 + pUpstream, o), pathname);
      }
      out.headers.set("cache-control", "no-store");
      return out;
    }

    // ---- ② 静态资源：边缘缓存 30 天（主源统一走 raw，避免 jsDelivr @main 分支长缓存导致旧文件） ----
    if (isStatic(pathname)) {
      let r;
      try {
        r = await fetch(CN + pUpstream, { ...o, cf: { cacheTtl: STATIC_TTL, cacheEverything: true } });
        if (!r.ok) r = await fetch(OS2 + pUpstream, o);
      } catch (e) {
        r = await fetch(OS2 + pUpstream, o);
      }
      const out = fix(r, pathname);
      out.headers.set("cache-control", "public, max-age=" + STATIC_TTL);
      return out;
    }

    // ---- ③ HTML / CSS / JS：边缘缓存 60 秒，主源统一回源 raw（不用 jsDelivr @main，其分支缓存 s-maxage 长达 12h） ----
    let r;
    try {
      r = await fetch(CN + pUpstream, { ...o, cf: { cacheTtl: HTML_TTL, cacheEverything: true } });
      if (!r.ok) r = await fetch(OS2 + pUpstream, { ...o, cf: { cacheTtl: HTML_TTL, cacheEverything: true } });
    } catch (e) {
      r = await fetch(OS2 + pUpstream, o);
    }
    // 源站 404（含兜底源也未找到）：返回站点自定义 404.html，状态码仍保持 404
    if (!r || r.status === 404) {
      try {
        const r404 = await fetch(CN + "/404.html", { ...o, cf: { cacheTtl: HTML_TTL, cacheEverything: true } });
        if (r404.ok) {
          const out404 = fix(r404, "/404.html");
          out404.headers.set("cache-control", "no-store");
          return new Response(out404.body, { status: 404, headers: out404.headers });
        }
      } catch (e) { /* 回退原始响应 */ }
    }
    const out = fix(r, pathname);
    out.headers.set("cache-control", "public, max-age=0, s-maxage=" + HTML_TTL + ", must-revalidate");
    return out;
  },
};
