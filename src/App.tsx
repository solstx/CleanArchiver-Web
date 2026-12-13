import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, Eraser, LoaderCircle, Sparkles, Undo2 } from 'lucide-react'
import { decodeHtml } from '../shared/charset.ts'
import { InputPanel, type InputMode } from './components/InputPanel'
import { Reader, type ReaderHandle } from './components/Reader'
import { Toolbar, type ExportKind } from './components/Toolbar'
import { TopNav } from './components/TopNav'
import { DESKTOP_SITE_URL, MAX_UPLOAD_BYTES, REPO_URL } from './config'
import { detectLang, MESSAGES, type Lang } from './i18n'
import { AppError, fetchPage, normalizeUrlInput, type AppErrorCode } from './lib/api'
import { buildCleanDom, buildOfflineHtml, copyText, downloadText, inlineImages, printArticle, slugify, toMarkdown } from './lib/exporters'
import { processHtml, type Article } from './lib/pipeline'
import { isBoolean, oneOf, usePersistentState } from './lib/storage'
import { applyTheme, FONT_SIZES, WIDTHS, type FontSizeId, type ThemeId, type WidthId } from './lib/themes'
import type { Sample } from './samples'

interface Toast {
  text: string
  busy?: boolean
}

function isEditable(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
}

export default function App() {
  const [lang, setLang] = usePersistentState<Lang>('ca:lang', detectLang, oneOf('zh', 'en'))
  const [theme, setTheme] = usePersistentState<ThemeId>('ca:theme', 'light', oneOf('light', 'sepia', 'dark'))
  const [fontSize, setFontSize] = usePersistentState<FontSizeId>('ca:font', 'm', oneOf('s', 'm', 'l'))
  const [width, setWidth] = usePersistentState<WidthId>('ca:width', 'medium', oneOf('narrow', 'medium', 'wide'))
  const [includeImages, setIncludeImages] = usePersistentState<boolean>('ca:images', true, isBoolean)
  const t = MESSAGES[lang]

  const [mode, setMode] = useState<InputMode>('url')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AppErrorCode | null>(null)
  const [article, setArticle] = useState<Article | null>(null)

  // 橡皮擦只有这两个状态：是否开启，以及按擦除顺序排列的 ID 栈
  const [erasing, setErasing] = useState(false)
  const [deletedIds, setDeletedIds] = useState<string[]>([])

  const [exporting, setExporting] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const reader = useRef<ReaderHandle>(null)
  const request = useRef<AbortController | null>(null)

  useEffect(() => applyTheme(theme), [theme])
  useEffect(() => {
    document.documentElement.lang = t.htmlLang
    document.title = article ? `${article.title} · CleanArchiver Web` : t.appTitle
  }, [t, article])

  useEffect(() => {
    if (!toast || toast.busy) return
    const id = window.setTimeout(() => setToast(null), 3600)
    return () => window.clearTimeout(id)
  }, [toast])

  const undo = useCallback(() => setDeletedIds((ids) => ids.slice(0, -1)), [])
  const erase = useCallback((id: string) => setDeletedIds((ids) => (ids.includes(id) ? ids : [...ids, id])), [])

  // Cmd/Ctrl+Z 撤销最近一次擦除；Esc 退出橡皮擦模式
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
        if (deletedIds.length === 0) return
        e.preventDefault()
        undo()
      } else if (e.key === 'Escape') {
        setErasing(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [deletedIds.length, undo])

  // 文件没拖到输入面板上时，阻止浏览器直接打开它而离开本页
  useEffect(() => {
    const prevent = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
    }
    window.addEventListener('dragover', prevent)
    window.addEventListener('drop', prevent)
    return () => {
      window.removeEventListener('dragover', prevent)
      window.removeEventListener('drop', prevent)
    }
  }, [])

  /** 把一段原始 HTML 变成文章并显示。换文章时橡皮擦状态归零。 */
  const show = useCallback(
    (rawHtml: string, baseUrl: string | null) => {
      const next = processHtml(rawHtml, { baseUrl, fallbackTitle: t.reader.untitled })
      setArticle(next)
      setDeletedIds([])
      setErasing(false)
      setError(null)
      window.requestAnimationFrame(() => document.getElementById('reader')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
    },
    [t],
  )

  const run = useCallback(async (job: () => Promise<void> | void) => {
    request.current?.abort()
    setBusy(true)
    setError(null)
    try {
      await job()
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof AppError ? err.code : 'UPSTREAM_ERROR')
    } finally {
      setBusy(false)
    }
  }, [])

  const submitUrl = (input: string) =>
    run(async () => {
      const url = normalizeUrlInput(input)
      if (!url) throw new AppError('INVALID_URL')
      const controller = new AbortController()
      request.current = controller
      const page = await fetchPage(url, controller.signal)
      show(page.html, page.finalUrl)
    })

  const submitContent = (content: string, sourceUrl: string) => run(() => show(content, normalizeUrlInput(sourceUrl)))

  const submitFile = (file: File, sourceUrl: string) =>
    run(async () => {
      if (file.size > MAX_UPLOAD_BYTES) throw new AppError('FILE_TOO_LARGE')
      let bytes: Uint8Array
      try {
        bytes = new Uint8Array(await file.arrayBuffer())
      } catch {
        throw new AppError('FILE_READ')
      }
      // 另存的网页可能是 GBK 等编码，和后端用同一套检测逻辑解码
      show(decodeHtml(bytes).html, normalizeUrlInput(sourceUrl))
    })

  const submitSample = (sample: Sample) => run(() => show(sample.html, sample.url))

  const onExport = async (kind: ExportKind) => {
    if (!article || exporting) return
    const state = { deletedIds, includeImages }
    const slug = slugify(article.title)

    if (kind === 'pdf') {
      setErasing(false)
      setToast({ text: t.toast.printHint })
      // 等提示条渲染出来、橡皮擦高亮收起后再打开打印窗口
      window.setTimeout(() => void printArticle(reader.current?.element ?? null, article.title), 350)
      return
    }

    // 以下三种都基于同一份干净的克隆 DOM
    const clean = buildCleanDom(article, state)

    if (kind === 'md' || kind === 'copy-md') {
      const markdown = toMarkdown(article, clean, t.mdSource)
      if (kind === 'md') {
        downloadText(`${slug}.md`, markdown, 'text/markdown')
        setToast({ text: t.toast.mdDone(`${slug}.md`) })
      } else {
        setToast({ text: (await copyText(markdown)) ? t.toast.copied : t.toast.copyFailed })
      }
      return
    }

    setExporting(true)
    try {
      const result = await inlineImages(clean, (done, total) => {
        if (total > 0) setToast({ text: t.toast.inlining(done, total), busy: true })
      })
      const html = buildOfflineHtml(article, clean, { theme, fontSize: FONT_SIZES[fontSize], width: WIDTHS[width], labels: t.exportLabels })
      downloadText(`${slug}.html`, html, 'text/html')
      setToast({ text: result.failed > 0 ? t.toast.htmlPartial(`${slug}.html`, result.failed) : t.toast.htmlDone(`${slug}.html`) })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col print:block print:min-h-0">
      <TopNav t={t} lang={lang} onLangChange={setLang} />

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-20 pt-6 sm:px-6 sm:pt-8 print:max-w-none print:p-0">
        <div className="mx-auto max-w-[816px] print:hidden">
          <h1 className="text-[clamp(1.35rem,3vw,1.75rem)] font-semibold tracking-[-0.025em] text-ink">{t.intro.title}</h1>
          <p className="mt-1.5 text-[14.5px] leading-[1.55] text-muted">{t.intro.sub}</p>
        </div>

        <div className="mx-auto mt-4 max-w-[816px]">
          <InputPanel
            t={t}
            lang={lang}
            mode={mode}
            onModeChange={(next) => {
              setMode(next)
              setError(null)
            }}
            busy={busy}
            error={error}
            onSubmitUrl={submitUrl}
            onSubmitContent={submitContent}
            onFile={submitFile}
            onSample={submitSample}
          />
        </div>

        <div id="reader" className="mt-6 scroll-mt-[68px] print:mt-0">
          {article ? (
            <>
              <Toolbar
                t={t}
                theme={theme}
                onTheme={setTheme}
                fontSize={fontSize}
                onFontSize={setFontSize}
                width={width}
                onWidth={setWidth}
                includeImages={includeImages}
                onIncludeImages={setIncludeImages}
                erasing={erasing}
                onErasing={setErasing}
                erasedCount={deletedIds.length}
                onUndo={undo}
                onRestoreAll={() => setDeletedIds([])}
                exporting={exporting}
                onExport={(kind) => void onExport(kind)}
              />
              <div aria-live="polite" className="mt-3 flex min-h-[22px] items-center justify-center gap-2 text-center text-[13px] text-muted print:hidden">
                {erasing && (
                  <>
                    <Eraser size={14} className="shrink-0 text-[#FF3B30]" aria-hidden="true" />
                    <span>{t.eraser.hint}</span>
                  </>
                )}
                {!erasing && deletedIds.length > 0 && <span>{t.eraser.erased(deletedIds.length)}</span>}
              </div>
              <div className="mt-3 print:mt-0">
                <Reader
                  ref={reader}
                  t={t}
                  article={article}
                  fontSize={FONT_SIZES[fontSize]}
                  width={WIDTHS[width]}
                  includeImages={includeImages}
                  erasing={erasing}
                  deletedIds={deletedIds}
                  onErase={erase}
                />
              </div>
            </>
          ) : (
            <div className="mx-auto flex max-w-[816px] flex-col items-center rounded-[22px] border border-dashed border-line px-6 py-14 text-center print:hidden">
              <Sparkles size={26} className="text-brand" aria-hidden="true" />
              <p className="mt-4 text-[17px] font-semibold tracking-[-0.01em] text-ink">{t.reader.emptyTitle}</p>
              <p className="mt-1.5 max-w-[440px] text-[14px] leading-[1.6] text-muted">{t.reader.emptyBody}</p>
            </div>
          )}
        </div>
      </main>

      <footer className="border-t border-line px-4 py-6 text-center text-[13px] text-muted print:hidden">
        {t.footer.desktopLead}{' '}
        <a href={DESKTOP_SITE_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-0.5 font-medium text-accent underline decoration-1 underline-offset-[3px]">
          {t.footer.desktopLink}
          <ArrowUpRight size={14} aria-hidden="true" />
        </a>
        <span className="mx-2.5 text-line" aria-hidden="true">
          |
        </span>
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="hover:text-ink">
          {t.footer.openSource}
        </a>
      </footer>

      {/* 手机上工具栏不吸顶，擦除时在屏幕底部给一个随手可点的撤销与完成 */}
      {article && erasing && (
        <div className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-4 print:hidden sm:hidden">
          <div className="glass flex items-center gap-1 rounded-full border border-line p-1 shadow-float">
            <button
              type="button"
              disabled={deletedIds.length === 0}
              onClick={undo}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13.5px] font-medium text-ink disabled:opacity-35"
            >
              <Undo2 size={16} aria-hidden="true" />
              {t.toolbar.undo}
            </button>
            <button type="button" onClick={() => setErasing(false)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-4 text-[13.5px] font-medium text-surface">
              <Check size={16} aria-hidden="true" />
              {t.eraser.done}
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className={`pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4 print:hidden ${erasing ? 'bottom-20 sm:bottom-6' : 'bottom-6'}`}>
          <div className="flex max-w-full items-center gap-2 rounded-full bg-[#1D1D1F]/90 px-4 py-2.5 text-[13.5px] font-medium text-white shadow-float backdrop-blur-xl">
            {toast.busy ? <LoaderCircle size={15} className="shrink-0 animate-spin" aria-hidden="true" /> : <Check size={15} className="shrink-0 text-[#30D158]" aria-hidden="true" />}
            <span className="tabular-nums">{toast.text}</span>
          </div>
        </div>
      )}
    </div>
  )
}
