import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { API_IMAGE_PROXY } from '../config'
import type { Messages } from '../i18n'
import type { Article } from '../lib/pipeline'

/**
 * 正文只在文章本身变化时渲染一次。
 * 主题、字号、版心、图片开关、橡皮擦都不会让 React 重新写入这段 HTML，
 * 所以已经擦除的内容没有任何机会「复原」。
 */
const ArticleBody = memo(function ArticleBody({ html }: { html: string }) {
  return <div className="ca-prose" dangerouslySetInnerHTML={{ __html: html }} />
})

interface HoverBox {
  id: string
  top: number
  left: number
  width: number
  height: number
}

interface Props {
  t: Messages
  article: Article
  fontSize: number
  width: number
  includeImages: boolean
  erasing: boolean
  deletedIds: string[]
  onErase: (id: string) => void
}

export interface ReaderHandle {
  element: HTMLElement | null
}

export const Reader = forwardRef<ReaderHandle, Props>(function Reader({ t, article, fontSize, width, includeImages, erasing, deletedIds, onErase }, ref) {
  const frame = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<HoverBox | null>(null)

  useImperativeHandle(ref, () => ({
    get element() {
      return frame.current
    },
  }))

  // 橡皮擦的全部效果就是这一段 CSS：由 deletedIds 状态栈推导出来，不碰文章 DOM
  const erasedCss = useMemo(
    () => (deletedIds.length ? `${deletedIds.map((id) => `.ca-prose [data-ca-id="${id}"]`).join(',')}{display:none!important}` : ''),
    [deletedIds],
  )

  // 布局变化后高亮框的位置就不准了，直接收起
  useEffect(() => setHover(null), [erasing, deletedIds, fontSize, width, includeImages, article.html])

  // 图片直连失败（防盗链、混合内容）时自动改走 /api/image-proxy；代理也失败就隐藏这张图
  useEffect(() => {
    const el = body.current
    if (!el) return
    const onError = (event: Event) => {
      const img = event.target
      if (!(img instanceof HTMLImageElement)) return
      const original = img.getAttribute('src') ?? ''
      if (img.dataset.caProxied || !/^https?:\/\//i.test(original)) {
        img.dataset.caFailed = '1'
        return
      }
      img.dataset.caProxied = '1'
      img.src = `${API_IMAGE_PROXY}?url=${encodeURIComponent(original)}`
    }
    // error 事件不冒泡，所以在捕获阶段监听
    el.addEventListener('error', onError, true)
    return () => el.removeEventListener('error', onError, true)
  }, [article.html])

  /** 鼠标命中的最小可删块 */
  const blockAt = useCallback((target: EventTarget | null): HTMLElement | null => {
    if (!(target instanceof Element)) return null
    const hit = target.closest<HTMLElement>('[data-ca-id]')
    return hit && body.current?.contains(hit) ? hit : null
  }, [])

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!erasing || e.pointerType === 'touch') return
    const block = blockAt(e.target)
    const host = body.current
    if (!block || !host) {
      if (hover) setHover(null)
      return
    }
    const id = block.dataset.caId ?? ''
    if (hover?.id === id) return
    const rect = block.getBoundingClientRect()
    const origin = host.getBoundingClientRect()
    setHover({ id, top: rect.top - origin.top, left: rect.left - origin.left, width: rect.width, height: rect.height })
  }

  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (!erasing) return
    // 橡皮擦模式下点击只用来擦除：不跟随链接，也不触发其他点击行为
    e.preventDefault()
    e.stopPropagation()
    const id = blockAt(e.target)?.dataset.caId
    if (id) onErase(id)
  }

  const meta = [article.byline, article.siteName].filter(Boolean)

  return (
    <article
      ref={frame}
      lang={article.lang ?? undefined}
      className={`ca-reader mx-auto rounded-[22px] border border-line bg-surface px-5 py-8 shadow-card transition-[max-width,background-color,border-color] duration-300 sm:px-12 sm:py-12 ${
        includeImages ? '' : 'ca-no-images'
      } ${erasing ? 'ca-erasing' : ''}`}
      style={{ maxWidth: width + 96, ['--ca-font-size' as string]: `${fontSize}px` }}
    >
      {erasedCss && <style>{erasedCss}</style>}

      <header className="mb-8 border-b border-line pb-6">
        <h1 className="text-balance text-[clamp(1.6rem,4vw,2.25rem)] font-bold leading-[1.2] tracking-[-0.025em] text-ink">{article.title}</h1>
        {(meta.length > 0 || article.sourceUrl) && (
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-muted">
            {meta.map((item) => (
              <span key={item}>{item}</span>
            ))}
            {article.sourceUrl && (
              <a href={article.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-accent underline decoration-1 underline-offset-[3px]">
                {t.reader.source}
              </a>
            )}
          </p>
        )}
      </header>

      <div ref={body} className="relative" onPointerMove={onPointerMove} onPointerLeave={() => setHover(null)} onClickCapture={onClickCapture}>
        <ArticleBody html={article.html} />
        {erasing && hover && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute z-10 rounded-lg border-2 border-dashed border-[#FF3B30] bg-[#FF3B30]/[0.14] print:hidden"
            style={{ top: hover.top - 4, left: hover.left - 4, width: hover.width + 8, height: hover.height + 8 }}
          />
        )}
      </div>
    </article>
  )
})
