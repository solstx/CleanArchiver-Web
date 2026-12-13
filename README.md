# CleanArchiver Web

打开即用的网页净化阅读与离线归档工具。粘贴网址或内容，去掉广告与杂项，导出可搜索 PDF、单文件离线 HTML 或 Markdown。
[CleanArchiver](https://github.com/solstx/CleanArchiver) 桌面端的轻量网页版；300 页电子书自动翻页、登录态长截图请用桌面端。

## 本地运行

```bash
npm install
npm run dev        # http://localhost:5173 ，/api/fetch 与 /api/image-proxy 由 vite.config.ts 里的 dev middleware 提供
```

验收：

```bash
npx tsc --noEmit && npm run build
```

`npm run build` 会依次检查三套类型（`src`、`vite.config.ts` + `shared`、`functions`），再构建到 `dist/`。

## 部署到 Cloudflare Pages

连接 Git 仓库后填写：

| 项目 | 值 |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `dist` |

仓库根目录的 `functions/` 会被自动识别为 Pages Functions，无需 `wrangler.toml`，也不需要任何环境变量。
用命令行部署：`npm run build && npx wrangler pages deploy dist`（在项目根目录执行，这样 `functions/` 才会一起上传）。

## 结构

```
shared/            后端逻辑，只用 Web 标准 API，Pages Functions 与本地 dev middleware 共用
  ssrf.ts          字符串级 SSRF 校验
  charset.ts       编码检测与解码（浏览器读取上传的 .html 时也用它）
  proxy.ts         /api/fetch 与 /api/image-proxy 的全部处理
functions/api/     两个 Pages Function，各一行，转调 shared/proxy.ts
src/
  lib/pipeline.ts  预处理 → Readability → DOMPurify → 补头图 → 标注 data-ca-id
  lib/exporters.ts 干净克隆 DOM、PDF 打印、离线 HTML（并发 4 内联图片）、Markdown
  lib/themes.ts    三套阅读主题的颜色（页面与导出共用）
  components/      TopNav、InputPanel、Toolbar、Reader（橡皮擦）
  samples/         两篇内置离线示例
  i18n.ts          中英文案
  config.ts        桌面版下载地址等链接
```

## 分工

后端只负责绕过 CORS 取回原始 HTML 和图片。DOM 解析、正文提取、清洗、Markdown 转换、相对路径转绝对路径、Base64 内联全部在浏览器端完成。

橡皮擦不修改渲染后的 DOM：它只维护一个 `deletedIds` 状态栈，由这个栈生成一段隐藏对应 `data-ca-id` 的 CSS。所以切换主题、字号、版心或图片开关时，已擦除的内容不会复原；导出时再按这个栈从文章 HTML 生成干净的克隆。

## 已知限制

- 抓取不执行页面脚本。内容完全靠 JavaScript 渲染的网页、需要登录或有人机验证的网页，请用「粘贴 / 上传」方式（接口会返回 `BLOCKED_BY_SITE`，界面会提示切换）。
- SSRF 校验是字符串级的，并对每一次重定向重新校验；它无法识别「公网域名被解析到内网地址」的情况，这一层在 Cloudflare 上由平台隔离兜底。
- `/api/fetch` 与 `/api/image-proxy` 是公开接口。代码里拒绝了跨站调用（`Sec-Fetch-Site: cross-site`），但脚本仍可直接请求；公开上线后建议在 Cloudflare 后台为 `/api/*` 加一条速率限制规则。
- 上传浏览器保存的网页时，请选「网页，仅 HTML」。选「网页，全部」时图片地址会被改写成本地文件夹路径，无法显示。

## 隐私

使用网址抓取时，网址会发给本站的 `/api/fetch`，由它代为请求目标网页；图片内联时图片地址会经过 `/api/image-proxy`。粘贴或上传的内容只在浏览器里处理，不会上传。项目不含任何统计脚本。

## 许可

MIT
