/**
 * 两篇内置的离线示例网页。它们是纯本地的静态 HTML 字符串，插图是内联 SVG，
 * 载入时不发任何网络请求。页面里故意放了导航、广告、侧栏、Cookie 条等杂项，
 * 以及正文里残留的推广段落，方便体验净化和橡皮擦。内容均为虚构。
 */
import type { Lang } from '../i18n'

export interface Sample {
  id: string
  label: Record<Lang, string>
  url: string
  html: string
}

const svg = (markup: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`

const PLACEHOLDER_GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='

const shelfArt = svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420"><rect width="800" height="420" fill="#EAF3FF"/><rect x="90" y="300" width="620" height="14" rx="4" fill="#9DB7D6"/><g><rect x="130" y="150" width="46" height="150" rx="4" fill="#007AFF"/><rect x="182" y="120" width="38" height="180" rx="4" fill="#5AAEFF"/><rect x="226" y="170" width="54" height="130" rx="4" fill="#1D3557"/><rect x="286" y="135" width="34" height="165" rx="4" fill="#F4A261"/><rect x="326" y="160" width="48" height="140" rx="4" fill="#8EC5FF"/><rect x="402" y="190" width="150" height="110" rx="8" fill="#fff" stroke="#9DB7D6" stroke-width="3"/><path d="M422 222h110M422 244h110M422 266h70" stroke="#9DB7D6" stroke-width="6" stroke-linecap="round"/><rect x="578" y="140" width="42" height="160" rx="4" fill="#2A9D8F"/><rect x="626" y="165" width="40" height="135" rx="4" fill="#E76F51"/></g></svg>`)

const brokenLinkArt = svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 360"><rect width="800" height="360" fill="#FFF4E5"/><rect x="120" y="70" width="560" height="220" rx="14" fill="#fff" stroke="#E8C79A" stroke-width="3"/><circle cx="150" cy="96" r="7" fill="#FF5F57"/><circle cx="174" cy="96" r="7" fill="#FEBC2E"/><circle cx="198" cy="96" r="7" fill="#28C840"/><path d="M120 120h560" stroke="#E8C79A" stroke-width="3"/><text x="400" y="205" text-anchor="middle" font-family="Helvetica,Arial,sans-serif" font-size="64" font-weight="700" fill="#C8792B">404</text><path d="M300 236h200" stroke="#E8C79A" stroke-width="8" stroke-linecap="round"/></svg>`)

const windowArt = svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630"><rect width="1200" height="630" fill="#F3EEE4"/><rect x="330" y="90" width="540" height="450" rx="16" fill="#CFE3F7"/><path d="M330 400c90-60 170-70 270-30s170 30 270-30v200H330Z" fill="#9FC3E3"/><circle cx="760" cy="210" r="46" fill="#FFF4E2"/><path d="M600 90v450M330 315h540" stroke="#fff" stroke-width="18"/><rect x="330" y="90" width="540" height="450" rx="16" fill="none" stroke="#fff" stroke-width="18"/><rect x="290" y="540" width="620" height="22" rx="6" fill="#B7A98F"/></svg>`)

const marginArt = svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 400"><rect width="800" height="400" fill="#F5F5F7"/><rect x="230" y="50" width="340" height="300" rx="10" fill="#fff" stroke="#D1D1D6" stroke-width="3"/><path d="M270 100h180M270 130h260M270 160h240M270 190h260M270 220h200M270 250h260M270 280h150" stroke="#C7C7CC" stroke-width="8" stroke-linecap="round"/><path d="M270 160h240" stroke="#FFD60A" stroke-width="14" stroke-linecap="round" opacity=".55"/><path d="M590 150c40 6 60 30 66 70" fill="none" stroke="#007AFF" stroke-width="4" stroke-linecap="round"/><path d="m584 142 16 6-12 12Z" fill="#007AFF"/><text x="612" y="252" font-family="Helvetica,Arial,sans-serif" font-size="22" fill="#007AFF">why?</text></svg>`)

const zhSample = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>为什么值得把好文章存到自己的硬盘里 - 拾页笔记</title>
<meta property="og:site_name" content="拾页笔记">
<meta name="author" content="周行之">
<style>body{font-family:sans-serif}.ad{background:#ff0;padding:20px}</style>
<script>window.tracker = []; tracker.push('pageview')</script>
</head>
<body>
<div class="cookie-banner">本站使用 Cookie 改善体验。<button>全部接受</button></div>
<header class="site-header">
  <a class="logo" href="/">拾页笔记</a>
  <nav><a href="/">首页</a> <a href="/tech">数码</a> <a href="/life">生活</a> <a href="/deals">好物</a> <a href="/login">登录</a></nav>
</header>
<div class="ad ad-top">年终大促 全场 3 折起 <a href="/deals/sale">立即抢购</a></div>
<div class="layout">
  <aside class="sidebar">
    <h3>热门排行</h3>
    <ol><li><a href="/p/1">十个你不知道的快捷键</a></li><li><a href="/p/2">月薪三千如何存下第一桶金</a></li><li><a href="/p/3">这五种水果千万别放冰箱</a></li></ol>
    <div class="ad ad-side">下载 App，新人立领 88 元红包</div>
  </aside>
  <main>
    <article class="post">
      <h1>为什么值得把好文章存到自己的硬盘里</h1>
      <p class="byline">作者：周行之　发布于 2026 年 11 月 3 日　阅读约 5 分钟</p>
      <div class="share-bar">分享到：<a href="#">微信</a> <a href="#">微博</a> <a href="#">复制链接</a></div>
      <figure>
        <img src="${shelfArt}" alt="书架上放着几本书和一张纸">
        <figcaption>存下来的文章，像书架上的书一样随时取用。</figcaption>
      </figure>
      <p>收藏夹里的链接，有多少还打得开？我上个月整理了五年前存的两百多条书签，认真点了一遍，结果有将近一半已经失效：有的网站关了，有的文章被删了，还有的跳转到了一个完全不相干的页面。</p>
      <p>链接只是一个地址，不是内容本身。地址那头的东西随时可能改变，而你对此毫无办法。真正属于你的，只有存在自己设备上的那一份。</p>
      <h2>网页为什么会消失</h2>
      <p>原因比想象中平常。域名到期没人续费，公司改版时旧文章没有迁移，作者自己删帖，平台调整了访问权限。每一件都不算意外，但加在一起，时间一长，大部分链接都会断。</p>
      <figure>
        <img src="${PLACEHOLDER_GIF}" data-src="${brokenLinkArt}" alt="浏览器窗口里显示 404">
        <figcaption>这张图在原网页里是懒加载的，净化时会被自动修复。</figcaption>
      </figure>
      <blockquote><p>存下来的不是网页，而是你当时觉得重要的那段文字。</p></blockquote>
      <p>【推广】本文由「云端笔记 Pro」赞助，新用户输入优惠码 SAVE20 立减 20 元，点击了解详情。</p>
      <h2>存成什么格式</h2>
      <p>三种常见的格式各有用处，可以按用途挑选：</p>
      <table>
        <thead><tr><th>格式</th><th>适合</th><th>特点</th></tr></thead>
        <tbody>
          <tr><td>PDF</td><td>打印、发给别人</td><td>版式固定，文字可搜索</td></tr>
          <tr><td>单文件 HTML</td><td>长期保存</td><td>图片内联在文件里，离线完整显示</td></tr>
          <tr><td>Markdown</td><td>放进笔记软件</td><td>纯文本，方便编辑和检索</td></tr>
        </tbody>
      </table>
      <h2>一个简单的习惯</h2>
      <p>不需要复杂的流程。读到一篇以后还想再看的文章时，做三件事就够了：</p>
      <ul>
        <li>去掉广告、侧栏和弹窗，只留正文；</li>
        <li>顺手擦掉文中夹带的推广段落；</li>
        <li>导出一份放进固定的文件夹，文件名用文章标题。</li>
      </ul>
      <p>想了解更多整理方法，可以看<a href="/guides/archive-basics">归档入门</a>这篇，或者直接访问<a href="about.html">关于本站</a>。</p>
      <p>扫码关注我们的公众号，回复「归档」领取 50 套笔记模板，还有每周精选推送。</p>
      <p>几年以后，当你想起某篇文章里的一句话，打开文件夹就能找到它，而不是面对一个打不开的链接。</p>
    </article>
    <section class="related"><h3>相关推荐</h3><ul><li><a href="/p/9">震惊！这个设置让手机快一倍</a></li><li><a href="/p/8">一文看懂云存储</a></li></ul></section>
    <section class="comments"><h3>评论（128）</h3><p>登录后参与讨论</p></section>
  </main>
</div>
<footer class="site-footer"><p>© 2026 拾页笔记　<a href="/privacy">隐私政策</a>　<a href="/contact">联系我们</a></p></footer>
<div class="popup"><h4>登录后继续阅读</h4><p>开通会员，去除广告</p><button>立即开通</button></div>
</body>
</html>`

const enSample = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Notes on Reading Slowly | The Margin</title>
<meta property="og:site_name" content="The Margin">
<meta property="og:image" content="${windowArt}">
<meta name="author" content="Ada Whitlock">
<script async src="/static/analytics.js"></script>
</head>
<body>
<div id="consent">We value your privacy. <button>Accept all</button> <button>Manage options</button></div>
<header id="masthead">
  <a href="/">The Margin</a>
  <nav><a href="/essays">Essays</a><a href="/notes">Notes</a><a href="/shop">Shop</a><a href="/subscribe">Subscribe</a></nav>
</header>
<div class="banner-ad">SPONSORED: Upgrade your desk setup today. <a href="/go/desk">Shop now</a></div>
<div class="wrap">
  <article>
    <h1>Notes on Reading Slowly</h1>
    <p class="meta">By Ada Whitlock, 7 min read</p>
    <p>Most of what I read on a screen I have forgotten by the evening. Not because it was bad, but because I never gave it the chance to stay. I skimmed it between two other tabs, with a notification sliding in from the corner.</p>
    <p>Last winter I tried something small. Whenever an article seemed worth keeping, I removed everything around it, saved a plain copy, and read that copy later, on purpose, with nothing else open. This is a short account of what changed.</p>
    <h2>The page is not the article</h2>
    <p>A modern web page carries a great deal that the writer never wrote: menus, banners, recommended links, a newsletter box that appears after the third paragraph. Each one asks for a little attention, and attention spent there is not spent on the sentence in front of you.</p>
    <p>Stripping a page down to its text is not about tidiness. It changes the reading itself. Without a sidebar there is nowhere else to look, so you look at the words.</p>
    <figure>
      <img src="${marginArt}" alt="A page with one highlighted line and a note in the margin">
      <figcaption>A clean copy leaves room for a note in the margin.</figcaption>
    </figure>
    <p><strong>Enjoying this essay?</strong> Join 40,000 readers and get The Margin in your inbox every Sunday. Enter your email to subscribe.</p>
    <h2>What I keep, and how</h2>
    <p>The routine has three steps, and it takes less than a minute:</p>
    <ol>
      <li>Clean the page so only the title, the text and the useful pictures remain.</li>
      <li>Erase whatever slipped through, such as a signup prompt in the middle of the text.</li>
      <li>Save the result as a file named after the article.</li>
    </ol>
    <p>For notes I prefer plain text. A saved article in Markdown begins like this:</p>
    <pre><code># Notes on Reading Slowly

&gt; Source: https://example.org/essays/reading-slowly.html

Most of what I read on a screen I have forgotten by the evening.</code></pre>
    <blockquote><p>A saved page does not expire, and it does not rearrange itself while you are away.</p></blockquote>
    <h2>What changed</h2>
    <p>I read fewer things now, and I remember more of them. When a line comes back to me months later, I can find the file and read the paragraph around it. That alone has been worth the minute it takes.</p>
    <p>There is more in the <a href="/essays/archive.html">essay archive</a>, and a longer guide in <a href="../guides/keeping-notes.html">Keeping Notes</a>.</p>
    <p>Follow us on social media for daily reading tips, giveaways and behind-the-scenes updates from the team.</p>
  </article>
  <aside class="rail">
    <h3>Most popular</h3>
    <ul><li><a href="/p/1">You won't believe this morning routine</a></li><li><a href="/p/2">7 gadgets every reader needs</a></li></ul>
    <div class="ad-slot">Advertisement</div>
  </aside>
</div>
<footer><p>© 2026 The Margin. <a href="/terms">Terms</a> <a href="/privacy">Privacy</a></p></footer>
</body>
</html>`

export const SAMPLES: Sample[] = [
  {
    id: 'zh-archive',
    label: { zh: '为什么值得把好文章存下来', en: 'Chinese sample: why save good articles' },
    url: 'https://example.com/blog/why-save-articles/',
    html: zhSample,
  },
  {
    id: 'en-reading',
    label: { zh: '英文示例：Notes on Reading Slowly', en: 'Notes on Reading Slowly' },
    url: 'https://example.org/essays/reading-slowly.html',
    html: enSample,
  },
]
