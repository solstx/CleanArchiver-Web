import { useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent } from 'react'
import { ClipboardPaste, FileText, Link2, LoaderCircle, Sparkles, TriangleAlert, Upload } from 'lucide-react'
import type { Lang, Messages } from '../i18n'
import type { AppErrorCode } from '../lib/api'
import { SAMPLES, type Sample } from '../samples'

export type InputMode = 'url' | 'paste'

interface Props {
  t: Messages
  lang: Lang
  mode: InputMode
  onModeChange: (mode: InputMode) => void
  busy: boolean
  error: AppErrorCode | null
  onSubmitUrl: (url: string) => void
  onSubmitContent: (content: string, sourceUrl: string) => void
  onFile: (file: File, sourceUrl: string) => void
  onSample: (sample: Sample) => void
}

const fieldClass =
  'w-full rounded-xl border border-line bg-surface px-3.5 text-[15px] text-ink placeholder:text-muted/80 transition-[border-color,box-shadow] duration-200 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15'

const primaryClass =
  'inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-[15px] font-semibold text-white transition-[background-color,transform,opacity] duration-200 hover:bg-[#0A84FF] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50'

export function InputPanel({ t, lang, mode, onModeChange, busy, error, onSubmitUrl, onSubmitContent, onFile, onSample }: Props) {
  const [url, setUrl] = useState('')
  const [content, setContent] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  const submitUrl = (e: FormEvent) => {
    e.preventDefault()
    if (url.trim() && !busy) onSubmitUrl(url)
  }
  const submitContent = (e: FormEvent) => {
    e.preventDefault()
    if (content.trim() && !busy) onSubmitContent(content, sourceUrl)
  }

  // 粘贴富文本：优先取剪贴板里的 text/html（保留标题、图片和链接），没有才用纯文本
  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const html = e.clipboardData.getData('text/html')
    if (!html) return // 交给浏览器默认行为，把 text/plain 插进输入框
    e.preventDefault()
    setContent(html)
    onSubmitContent(html, sourceUrl)
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) {
      onModeChange('paste')
      onFile(file, sourceUrl)
    }
  }

  const tabs: { id: InputMode; label: string; icon: typeof Link2 }[] = [
    { id: 'url', label: t.input.tabUrl, icon: Link2 },
    { id: 'paste', label: t.input.tabPaste, icon: ClipboardPaste },
  ]

  return (
    <section
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) {
          e.preventDefault()
          setDragging(true)
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={onDrop}
      className={`relative rounded-[22px] border bg-surface p-4 shadow-card transition-[border-color,box-shadow] duration-200 print:hidden sm:p-5 ${
        dragging ? 'border-brand ring-4 ring-brand/15' : 'border-line'
      }`}
    >
      <div role="tablist" aria-label={`${t.input.tabUrl} / ${t.input.tabPaste}`} className="inline-flex rounded-[11px] bg-track p-[3px]">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={mode === id}
            aria-controls={`panel-${id}`}
            onClick={() => onModeChange(id)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3.5 text-[13px] font-medium transition-colors duration-200 ${
              mode === id ? 'bg-thumb text-ink shadow-[0_1px_2px_rgba(0,0,0,0.12)]' : 'text-muted hover:text-ink'
            }`}
          >
            <Icon size={14} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {mode === 'url' ? (
        <div role="tabpanel" id="panel-url" aria-labelledby="tab-url" className="mt-3.5">
          <form onSubmit={submitUrl} className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="text"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="off"
              spellCheck={false}
              aria-label={t.input.urlLabel}
              placeholder={t.input.urlPlaceholder}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className={`${fieldClass} h-11`}
            />
            <button type="submit" disabled={busy || !url.trim()} className={primaryClass}>
              {busy ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
              {busy ? t.input.cleaning : t.input.clean}
            </button>
          </form>
          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-[13px] text-muted">
            <span>{t.input.samplesLead}</span>
            {SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={busy}
                onClick={() => onSample(sample)}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[13px] font-medium text-ink transition-colors duration-200 hover:border-brand/60 hover:text-brand disabled:opacity-50"
              >
                <FileText size={14} aria-hidden="true" />
                {sample.label[lang]}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div role="tabpanel" id="panel-paste" aria-labelledby="tab-paste" className="mt-3.5">
          <form onSubmit={submitContent} className="flex flex-col gap-2.5">
            <textarea
              aria-label={t.input.pasteLabel}
              placeholder={t.input.pastePlaceholder}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onPaste={onPaste}
              spellCheck={false}
              rows={5}
              className={`${fieldClass} resize-y py-3 font-mono text-[13px] leading-[1.6]`}
            />
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="text"
                inputMode="url"
                autoCapitalize="off"
                spellCheck={false}
                aria-label={t.input.sourceLabel}
                placeholder={t.input.sourcePlaceholder}
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className={`${fieldClass} h-11`}
              />
              <input
                ref={fileInput}
                type="file"
                accept=".html,.htm,text/html"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) onFile(file, sourceUrl)
                  e.target.value = ''
                }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInput.current?.click()}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-[14px] font-medium text-ink transition-colors duration-200 hover:border-brand/60 hover:text-brand disabled:opacity-50"
              >
                <Upload size={16} aria-hidden="true" />
                {t.input.chooseFile}
              </button>
              <button type="submit" disabled={busy || !content.trim()} className={primaryClass}>
                {busy ? <LoaderCircle size={17} className="animate-spin" aria-hidden="true" /> : <Sparkles size={17} aria-hidden="true" />}
                {busy ? t.input.cleaning : t.input.clean}
              </button>
            </div>
          </form>
          <p className="mt-3 text-[12.5px] leading-[1.6] text-muted">{t.input.pasteTip}</p>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-3.5 flex flex-col gap-2.5 rounded-xl border border-[#FF9F0A]/40 bg-[#FF9F0A]/10 px-3.5 py-3 text-[13.5px] leading-[1.55] text-ink sm:flex-row sm:items-center">
          <span className="flex min-w-0 flex-1 gap-2">
            <TriangleAlert size={17} className="mt-0.5 shrink-0 text-[#C77700]" aria-hidden="true" />
            <span>{t.errors[error]}</span>
          </span>
          {mode === 'url' && (error === 'BLOCKED_BY_SITE' || error === 'TIMEOUT' || error === 'UPSTREAM_ERROR' || error === 'PROXY_UNAVAILABLE' || error === 'TOO_LARGE') && (
            <button
              type="button"
              onClick={() => onModeChange('paste')}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-full bg-ink px-3.5 text-[13px] font-medium text-surface transition-opacity hover:opacity-85 sm:self-auto"
            >
              <ClipboardPaste size={14} aria-hidden="true" />
              {t.input.switchToPaste}
            </button>
          )}
        </div>
      )}

      {dragging && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-[22px] bg-surface/90 text-[15px] font-medium text-brand">
          <Upload size={18} className="mr-2" aria-hidden="true" />
          {t.input.dropHere}
        </div>
      )}
    </section>
  )
}
